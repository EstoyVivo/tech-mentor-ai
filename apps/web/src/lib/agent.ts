import { functionsUrl, supabase } from './supabase';
import { localDate } from './levels';
import type { Mode, ToolEvent } from './types';

export type AgentStreamEvent =
  | { type: 'meta'; conversation_id: string; interview_id: string | null; mode: Mode; provider: string; model: string }
  | { type: 'text'; delta: string }
  | { type: 'tool_start'; id: string; name: string }
  | { type: 'tool_end'; id: string; name: string; ok: boolean; summary: string }
  | { type: 'notice'; message: string }
  | { type: 'error'; message: string }
  | { type: 'done'; message_id: string | null };

export interface SendOptions {
  conversationId?: string | null;
  mode?: Mode;
  message: string;
  attachments?: { name: string; content: string }[];
  topicHint?: string;
  interview?: { role_type: string; difficulty: string; timer_minutes?: number | null };
  signal?: AbortSignal;
  onEvent: (e: AgentStreamEvent) => void;
}

async function authHeader() {
  const { data } = await supabase.auth.getSession();
  if (!data.session) throw new Error('Tu sesión expiró. Vuelve a iniciar sesión.');
  return `Bearer ${data.session.access_token}`;
}

/** Envía un turno al agente (Edge Function) y procesa el stream SSE. */
export async function sendToAgent(opts: SendOptions): Promise<void> {
  const res = await fetch(`${functionsUrl}/agent`, {
    method: 'POST',
    signal: opts.signal,
    headers: { 'Content-Type': 'application/json', Authorization: await authHeader(), apikey: import.meta.env.VITE_SUPABASE_ANON_KEY },
    body: JSON.stringify({
      conversation_id: opts.conversationId ?? undefined,
      mode: opts.mode,
      message: opts.message,
      attachments: opts.attachments,
      topic_hint: opts.topicHint,
      interview: opts.interview,
      local_date: localDate(),
    }),
  });
  if (!res.ok || !res.body) {
    let msg = `Error ${res.status}`;
    try {
      msg = (await res.json()).error ?? msg;
    } catch { /* cuerpo no JSON */ }
    throw new Error(msg);
  }
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = '';
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += value;
    let idx;
    while ((idx = buffer.indexOf('\n\n')) >= 0) {
      const chunk = buffer.slice(0, idx);
      buffer = buffer.slice(idx + 2);
      const line = chunk.split('\n').find((l) => l.startsWith('data: '));
      if (line) opts.onEvent(JSON.parse(line.slice(6)) as AgentStreamEvent);
    }
  }
}

export interface LLMStatus {
  provider: string;
  model: string;
  configured: boolean;
  missing?: string;
}

export async function getLLMStatus(): Promise<LLMStatus> {
  const res = await fetch(`${functionsUrl}/agent`, { headers: { Authorization: await authHeader(), apikey: import.meta.env.VITE_SUPABASE_ANON_KEY } });
  if (!res.ok) throw new Error(`La función del agente no responde (${res.status}). ¿Está desplegada?`);
  return res.json();
}

export const TOOL_LABELS: Record<string, string> = {
  get_curriculum: 'Consultando el temario',
  get_learner_state: 'Revisando tu progreso',
  record_assessment: 'Registrando evaluación',
  update_topic_status: 'Actualizando tema',
  record_mistake: 'Registrando error',
  resolve_mistake: 'Marcando error superado',
  save_note: 'Guardando en Knowledge Base',
  update_learning_plan: 'Actualizando tu plan',
  update_plan_item: 'Actualizando plan',
  create_exercise: 'Creando ejercicio',
  update_profile: 'Actualizando perfil',
  finish_interview: 'Generando reporte',
};

export type LiveToolEvent = ToolEvent & { id: string; running: boolean };
