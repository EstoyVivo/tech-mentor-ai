// Edge Function "agent": punto único de conversación con TECH MENTOR.
// GET  -> estado de configuración del LLM (sin exponer claves).
// POST -> turno del agente con streaming SSE.
import { createClient } from '@supabase/supabase-js';
import { corsHeaders, json } from '../_shared/cors.ts';
import { buildLearnerContext } from './context.ts';
import { runAgent, type AgentEvent } from './loop.ts';
import { PERSONA } from './prompts.ts';
import { createProvider, providerStatus } from './providers/index.ts';
import type { ChatMessage } from './providers/types.ts';
import { ProviderError } from './providers/types.ts';
import { buildTools } from './tools.ts';

const HISTORY_LIMIT = 40;
const MAX_MESSAGE_CHARS = 60_000;
const MODES = ['tutor', 'diagnostic', 'interview'];
const ROLES = ['frontend', 'backend', 'fullstack', 'software_engineer', 'ai_engineer', 'agentic_ai'];
const DIFFICULTIES = ['junior', 'mid', 'senior'];

interface Body {
  conversation_id?: string;
  mode?: string;
  message?: string;
  attachments?: { name: string; content: string }[];
  topic_hint?: string;
  local_date?: string;
  interview?: { role_type: string; difficulty: string; timer_minutes?: number | null };
}

function userClient(authHeader: string) {
  const url = Deno.env.get('SUPABASE_URL')!;
  const key = Deno.env.get('SUPABASE_ANON_KEY') ?? Deno.env.get('SUPABASE_PUBLISHABLE_KEY')!;
  return createClient(url, key, { global: { headers: { Authorization: authHeader } }, auth: { persistSession: false } });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  const auth = req.headers.get('Authorization') ?? '';
  if (!auth.startsWith('Bearer ')) return json({ error: 'No autenticado' }, 401);
  const db = userClient(auth);
  const { data: userData, error: userErr } = await db.auth.getUser(auth.slice(7));
  if (userErr || !userData.user) return json({ error: 'Sesión inválida' }, 401);
  const userId = userData.user.id;

  if (req.method === 'GET') return json(providerStatus());
  if (req.method !== 'POST') return json({ error: 'Método no permitido' }, 405);

  let body: Body;
  try {
    body = await req.json();
  } catch {
    return json({ error: 'JSON inválido' }, 400);
  }
  const message = (body.message ?? '').trim();
  if (!message) return json({ error: 'Mensaje vacío' }, 400);

  let provider;
  try {
    provider = createProvider();
  } catch (e) {
    return json({ error: (e as Error).message }, e instanceof ProviderError ? e.status : 500);
  }

  // --- Conversación ---------------------------------------------------------------------------
  let conversationId = body.conversation_id;
  let mode = body.mode && MODES.includes(body.mode) ? body.mode : 'tutor';
  let interview: Record<string, unknown> | null = null;

  if (conversationId) {
    const { data: conv } = await db.from('conversations').select('id, mode').eq('id', conversationId).maybeSingle();
    if (!conv) return json({ error: 'Conversación no encontrada' }, 404);
    mode = conv.mode;
    if (mode === 'interview') {
      const { data } = await db.from('interviews').select('*').eq('conversation_id', conversationId).maybeSingle();
      interview = data;
    }
  } else {
    if (mode === 'interview') {
      const iv = body.interview;
      if (!iv || !ROLES.includes(iv.role_type) || !DIFFICULTIES.includes(iv.difficulty)) return json({ error: 'Configuración de entrevista inválida' }, 400);
    }
    const title = mode === 'diagnostic' ? 'Evaluación diagnóstica' : mode === 'interview' ? 'Entrevista técnica' : message.replace(/\s+/g, ' ').slice(0, 60);
    const { data: conv, error } = await db.from('conversations').insert({ user_id: userId, mode, title }).select('id').single();
    if (error) return json({ error: error.message }, 500);
    conversationId = conv.id;
    if (mode === 'interview') {
      const iv = body.interview!;
      const { data, error: ivErr } = await db.from('interviews').insert({
        user_id: userId, conversation_id: conversationId, role_type: iv.role_type, difficulty: iv.difficulty,
        timer_minutes: iv.timer_minutes ?? null,
      }).select('*').single();
      if (ivErr) return json({ error: ivErr.message }, 500);
      interview = data;
    }
  }

  let content = message;
  for (const a of body.attachments ?? []) {
    const ext = a.name.split('.').pop() ?? '';
    content += `\n\n**Archivo adjunto: ${a.name}**\n\`\`\`${ext}\n${a.content}\n\`\`\``;
  }
  if (content.length > MAX_MESSAGE_CHARS) return json({ error: `El mensaje con adjuntos supera ${MAX_MESSAGE_CHARS} caracteres. Adjunta menos código o divídelo.` }, 413);

  const { error: insErr } = await db.from('messages').insert({ conversation_id: conversationId, user_id: userId, role: 'user', content });
  if (insErr) return json({ error: insErr.message }, 500);

  const { data: rows } = await db.from('messages').select('role, content').eq('conversation_id', conversationId)
    .order('created_at', { ascending: false }).limit(HISTORY_LIMIT);
  const history: ChatMessage[] = (rows ?? []).reverse().map((r) =>
    r.role === 'user' ? { role: 'user', text: r.content } : { role: 'assistant', text: r.content, toolCalls: [] },
  );
  while (history.length && history[0].role !== 'user') history.shift();

  const localDate = /^\d{4}-\d{2}-\d{2}$/.test(body.local_date ?? '') ? body.local_date! : new Date().toISOString().slice(0, 10);
  const dynamic = await buildLearnerContext(db, { mode, interview, topicHint: body.topic_hint ?? null, localDate });
  const tools = buildTools({ db, userId, conversationId: conversationId!, mode, interviewId: (interview?.id as string) ?? null });

  // --- Streaming SSE --------------------------------------------------------------------------
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (e: Record<string, unknown>) => {
        try {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(e)}\n\n`));
        } catch { /* cliente desconectado */ }
      };
      send({ type: 'meta', conversation_id: conversationId, interview_id: interview?.id ?? null, mode, provider: provider.id, model: provider.model });

      let text = '';
      let toolEvents: unknown[] = [];
      let model = provider.model;
      try {
        const result = await runAgent({
          provider,
          system: { stable: PERSONA, dynamic },
          history,
          tools,
          signal: req.signal,
          emit: (e: AgentEvent) => {
            if (e.type === 'text') text += e.delta;
            send(e);
          },
        });
        text = result.text;
        toolEvents = result.toolEvents;
        model = result.model;
      } catch (e) {
        const msg = e instanceof ProviderError ? e.message : `Error inesperado del agente: ${(e as Error).message}`;
        console.error('agent error', e);
        send({ type: 'error', message: msg });
        if (text) text += '\n\n_(Respuesta interrumpida por un error.)_';
      }

      let messageId: string | null = null;
      if (text.trim()) {
        const { data } = await db.from('messages').insert({
          conversation_id: conversationId, user_id: userId, role: 'assistant', content: text, tool_events: toolEvents, model,
        }).select('id').single();
        messageId = data?.id ?? null;
      }
      await db.from('conversations').update({ updated_at: new Date().toISOString() }).eq('id', conversationId);
      send({ type: 'done', message_id: messageId });
      controller.close();
    },
  });

  return new Response(stream, {
    headers: { ...corsHeaders, 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' },
  });
});
