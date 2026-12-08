import type { ChatMessage, LLMProvider, SystemPrompt, ToolSpec } from './providers/types.ts';
import { ProviderError } from './providers/types.ts';
import { validate } from './validate.ts';

export interface ToolHandler {
  spec: ToolSpec;
  /** Devuelve un resumen legible para la interfaz y el contenido que recibe el modelo. */
  run(input: Record<string, unknown>): Promise<{ summary: string; content: unknown }>;
}

export type AgentEvent =
  | { type: 'text'; delta: string }
  | { type: 'tool_start'; id: string; name: string }
  | { type: 'tool_end'; id: string; name: string; ok: boolean; summary: string }
  | { type: 'notice'; message: string };

export interface ToolEventRecord {
  name: string;
  ok: boolean;
  summary: string;
}

export interface AgentResult {
  text: string;
  toolEvents: ToolEventRecord[];
  model: string;
  iterations: number;
}

export const MAX_ITERATIONS = 10;

/**
 * Bucle agéntico independiente del proveedor: el modelo responde en streaming, pide herramientas,
 * las ejecutamos (validando la entrada) y le devolvemos los resultados hasta que termina.
 */
export async function runAgent(opts: {
  provider: LLMProvider;
  system: SystemPrompt;
  history: ChatMessage[];
  tools: ToolHandler[];
  emit: (e: AgentEvent) => void;
  signal?: AbortSignal;
}): Promise<AgentResult> {
  const { provider, system, tools, emit } = opts;
  const messages: ChatMessage[] = [...opts.history];
  const byName = new Map(tools.map((t) => [t.spec.name, t]));
  const toolEvents: ToolEventRecord[] = [];
  let text = '';
  let model = provider.model;

  for (let i = 1; i <= MAX_ITERATIONS; i++) {
    // Separar visualmente el texto de iteraciones distintas.
    let first = true;
    const turn = await provider.streamTurn(
      { system, messages, tools: tools.map((t) => t.spec), signal: opts.signal },
      (delta) => {
        if (first && text && !text.endsWith('\n')) {
          text += '\n\n';
          emit({ type: 'text', delta: '\n\n' });
        }
        first = false;
        text += delta;
        emit({ type: 'text', delta });
      },
    );
    model = turn.model;
    messages.push({ role: 'assistant', text: turn.text, toolCalls: turn.toolCalls, raw: turn.raw, rawProvider: provider.id });

    if (turn.stop === 'refusal') {
      emit({ type: 'notice', message: 'El modelo declinó continuar con esta solicitud.' });
      return { text, toolEvents, model, iterations: i };
    }
    if (turn.toolCalls.length === 0) return { text, toolEvents, model, iterations: i };
    if (turn.stop === 'max_tokens') throw new ProviderError('La respuesta se cortó por longitud mientras preparaba una herramienta. Intenta de nuevo.', 502);

    const results: { id: string; content: string; isError?: boolean }[] = [];
    for (const call of turn.toolCalls) {
      emit({ type: 'tool_start', id: call.id, name: call.name });
      const handler = byName.get(call.name);
      let ok = false;
      let summary: string;
      let content: string;
      if (!handler) {
        summary = `Herramienta desconocida: ${call.name}`;
        content = summary;
      } else {
        const errors = validate(handler.spec.parameters, call.input);
        if (errors.length) {
          summary = `Entrada inválida para ${call.name}`;
          content = `Entrada inválida: ${errors.join('; ')}. Corrige los argumentos y vuelve a intentarlo.`;
        } else {
          try {
            const r = await handler.run(call.input as Record<string, unknown>);
            ok = true;
            summary = r.summary;
            content = typeof r.content === 'string' ? r.content : JSON.stringify(r.content);
          } catch (e) {
            summary = `Falló ${call.name}`;
            content = `Error al ejecutar ${call.name}: ${e instanceof Error ? e.message : String(e)}`;
          }
        }
      }
      toolEvents.push({ name: call.name, ok, summary });
      emit({ type: 'tool_end', id: call.id, name: call.name, ok, summary });
      results.push({ id: call.id, content, isError: !ok });
    }
    messages.push({ role: 'tool', results });
  }
  emit({ type: 'notice', message: `Se alcanzó el límite de ${MAX_ITERATIONS} pasos del agente en este turno.` });
  return { text, toolEvents, model, iterations: MAX_ITERATIONS };
}
