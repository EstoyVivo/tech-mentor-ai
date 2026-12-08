// Pruebas del bucle agéntico con un proveedor de prueba (sin red). deno test supabase/functions/agent
import { runAgent, type AgentEvent, type ToolHandler } from './loop.ts';
import type { LLMProvider, TurnRequest, TurnResult } from './providers/types.ts';
import { validate } from './validate.ts';
import { currentLevel } from './context.ts';

function assertEquals(a: unknown, b: unknown, msg = '') {
  if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${msg}\n esperado: ${JSON.stringify(b)}\n obtenido: ${JSON.stringify(a)}`);
}

class ScriptedProvider implements LLMProvider {
  readonly id = 'test';
  readonly model = 'scripted';
  requests: TurnRequest[] = [];
  constructor(private turns: TurnResult[]) {}
  async streamTurn(req: TurnRequest, onText: (d: string) => void): Promise<TurnResult> {
    this.requests.push(structuredClone({ ...req, signal: undefined }));
    const t = this.turns.shift();
    if (!t) throw new Error('sin más turnos');
    for (const ch of t.text.match(/.{1,4}/g) ?? []) onText(ch);
    return t;
  }
}

const turn = (p: Partial<TurnResult>): TurnResult => ({ text: '', toolCalls: [], stop: 'end', raw: null, model: 'scripted', ...p });

const recordTool = (log: unknown[]): ToolHandler => ({
  spec: {
    name: 'record_assessment',
    description: 'test',
    parameters: { type: 'object', properties: { score: { type: 'integer', minimum: 0, maximum: 100 }, evidence: { type: 'string' } }, required: ['score', 'evidence'], additionalProperties: false },
  },
  async run(input) {
    log.push(input);
    return { summary: `nota ${input.score}`, content: 'ok' };
  },
});

Deno.test('ejecuta herramientas, devuelve resultados al modelo y termina', async () => {
  const log: unknown[] = [];
  const provider = new ScriptedProvider([
    turn({ text: 'Evaluando…', stop: 'tool_use', toolCalls: [{ id: 't1', name: 'record_assessment', input: { score: 62, evidence: 'parcial' } }] }),
    turn({ text: 'Registré 62/100.' }),
  ]);
  const events: AgentEvent[] = [];
  const res = await runAgent({ provider, system: { stable: 's', dynamic: 'd' }, history: [{ role: 'user', text: 'hola' }], tools: [recordTool(log)], emit: (e) => events.push(e) });
  assertEquals(log, [{ score: 62, evidence: 'parcial' }]);
  assertEquals(res.toolEvents, [{ name: 'record_assessment', ok: true, summary: 'nota 62' }]);
  assertEquals(res.text, 'Evaluando…\n\nRegistré 62/100.');
  assertEquals(res.iterations, 2);
  const second = provider.requests[1].messages;
  assertEquals(second[second.length - 1], { role: 'tool', results: [{ id: 't1', content: 'ok', isError: false }] });
  assertEquals(events.filter((e) => e.type === 'tool_end').length, 1);
});

Deno.test('rechaza entradas inválidas sin ejecutar la herramienta', async () => {
  const log: unknown[] = [];
  const provider = new ScriptedProvider([
    turn({ stop: 'tool_use', toolCalls: [{ id: 't1', name: 'record_assessment', input: { score: 140 } }] }),
    turn({ text: 'Corregido.' }),
  ]);
  const res = await runAgent({ provider, system: { stable: 's', dynamic: 'd' }, history: [{ role: 'user', text: 'x' }], tools: [recordTool(log)], emit: () => {} });
  assertEquals(log, []);
  assertEquals(res.toolEvents[0].ok, false);
  const toolMsg = provider.requests[1].messages.at(-1) as { role: 'tool'; results: { content: string; isError: boolean }[] };
  if (!toolMsg.results[0].isError || !toolMsg.results[0].content.includes('máximo 100') || !toolMsg.results[0].content.includes('evidence')) {
    throw new Error('el error de validación no llegó al modelo: ' + toolMsg.results[0].content);
  }
});

Deno.test('herramienta desconocida y errores de ejecución se reportan al modelo', async () => {
  const failing: ToolHandler = { spec: { name: 'boom', description: '', parameters: { type: 'object', properties: {} } }, run: () => Promise.reject(new Error('db caída')) };
  const provider = new ScriptedProvider([
    turn({ stop: 'tool_use', toolCalls: [{ id: 'a', name: 'nope', input: {} }, { id: 'b', name: 'boom', input: {} }] }),
    turn({ text: 'ok' }),
  ]);
  const res = await runAgent({ provider, system: { stable: 's', dynamic: 'd' }, history: [{ role: 'user', text: 'x' }], tools: [failing], emit: () => {} });
  assertEquals(res.toolEvents.map((t) => t.ok), [false, false]);
  const results = (provider.requests[1].messages.at(-1) as { results: { content: string }[] }).results;
  if (!results[1].content.includes('db caída')) throw new Error('falta el mensaje de error');
});

Deno.test('se detiene ante un rechazo del modelo', async () => {
  const provider = new ScriptedProvider([turn({ stop: 'refusal', text: '' })]);
  const events: AgentEvent[] = [];
  const res = await runAgent({ provider, system: { stable: 's', dynamic: 'd' }, history: [{ role: 'user', text: 'x' }], tools: [], emit: (e) => events.push(e) });
  assertEquals(res.iterations, 1);
  assertEquals(events.some((e) => e.type === 'notice'), true);
});

Deno.test('validate: tipos, enum, requeridos, arrays', () => {
  const schema = { type: 'object' as const, properties: { k: { type: 'string' as const, enum: ['a', 'b'] }, n: { type: 'array' as const, items: { type: 'integer' as const } } }, required: ['k'], additionalProperties: false };
  assertEquals(validate(schema, { k: 'a', n: [1, 2] }), []);
  assertEquals(validate(schema, { k: 'c' }).length, 1);
  assertEquals(validate(schema, { n: [1.5] }).length, 2);
  assertEquals(validate(schema, { k: 'a', extra: 1 }).length, 1);
});

Deno.test('currentLevel: solo niveles consecutivos aprobados', () => {
  assertEquals(currentLevel([]), 0);
  assertEquals(currentLevel([{ level: 1, approved: true }, { level: 2, approved: true }, { level: 4, approved: true }]), 2);
  assertEquals(currentLevel([{ level: 2, approved: true }]), 0);
});
