import OpenAI from 'openai';
import type { ChatMessage, LLMProvider, ToolCall, TurnRequest, TurnResult } from './types.ts';
import { ProviderError } from './types.ts';

type InputItem = OpenAI.Responses.ResponseInputItem;

export class OpenAIProvider implements LLMProvider {
  readonly id = 'openai';
  private client: OpenAI;

  constructor(apiKey: string, readonly model: string) {
    this.client = new OpenAI({ apiKey });
  }

  private toInput(messages: ChatMessage[]): InputItem[] {
    const out: InputItem[] = [];
    for (const m of messages) {
      if (m.role === 'user') out.push({ role: 'user', content: m.text });
      else if (m.role === 'assistant') {
        if (m.rawProvider === this.id && Array.isArray(m.raw)) {
          out.push(...(m.raw as InputItem[]));
        } else {
          if (m.text) out.push({ role: 'assistant', content: m.text });
          for (const c of m.toolCalls) {
            out.push({ type: 'function_call', call_id: c.id, name: c.name, arguments: JSON.stringify(c.input) });
          }
        }
      } else {
        for (const r of m.results) out.push({ type: 'function_call_output', call_id: r.id, output: r.isError ? `ERROR: ${r.content}` : r.content });
      }
    }
    return out;
  }

  async streamTurn(req: TurnRequest, onText: (d: string) => void): Promise<TurnResult> {
    try {
      const stream = this.client.responses.stream(
        {
          model: this.model,
          instructions: `${req.system.stable}\n\n${req.system.dynamic}`,
          input: this.toInput(req.messages),
          tools: req.tools.map((t) => ({ type: 'function' as const, name: t.name, description: t.description, parameters: t.parameters as Record<string, unknown>, strict: false })),
        },
        { signal: req.signal },
      );
      for await (const event of stream) {
        if (event.type === 'response.output_text.delta') onText(event.delta);
      }
      const res = await stream.finalResponse();

      const toolCalls: ToolCall[] = [];
      for (const item of res.output) {
        if (item.type === 'function_call') {
          let input: unknown;
          try {
            input = JSON.parse(item.arguments || '{}');
          } catch {
            input = { __invalid_json: item.arguments };
          }
          toolCalls.push({ id: item.call_id, name: item.name, input });
        }
      }
      const incomplete = res.status === 'incomplete' && res.incomplete_details?.reason === 'max_output_tokens';
      return {
        text: res.output_text ?? '',
        toolCalls,
        stop: incomplete ? 'max_tokens' : toolCalls.length ? 'tool_use' : 'end',
        raw: res.output,
        model: res.model,
        usage: { input_tokens: res.usage?.input_tokens, output_tokens: res.usage?.output_tokens },
      };
    } catch (err) {
      if (err instanceof OpenAI.AuthenticationError) throw new ProviderError('OPENAI_API_KEY inválida o revocada. Revisa los secretos de la función.', 500);
      if (err instanceof OpenAI.NotFoundError) throw new ProviderError(`Modelo de OpenAI no encontrado: ${this.model}. Ajusta OPENAI_MODEL.`, 500);
      if (err instanceof OpenAI.RateLimitError) throw new ProviderError('Límite de uso de OpenAI alcanzado. Intenta de nuevo en unos segundos.', 429);
      if (err instanceof OpenAI.APIError) throw new ProviderError(`Error de OpenAI (${err.status ?? 'red'}): ${err.message}`, 502);
      throw err;
    }
  }
}
