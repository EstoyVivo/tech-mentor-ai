import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import clsx from 'clsx';
import { Bot, ChevronRight, Lightbulb, ListChecks, MessageSquarePlus, PanelLeft, Play, Trash2, Target, X } from 'lucide-react';
import { Composer, MessageList } from '../components/Chat';
import { LLMStatusBanner, useLLMStatus } from '../components/LLMStatusBanner';
import { ErrorBox } from '../components/ui';
import { useChat } from '../hooks/useChat';
import { supabase } from '../lib/supabase';
import type { Conversation, Mode } from '../lib/types';

const MODE_BADGE: Record<Mode, string> = { tutor: 'Tutor', diagnostic: 'Diagnóstico', interview: 'Entrevista' };

const QUICK = [
  { label: 'Continuar la explicación', prompt: 'Continúa la explicación desde donde te quedaste.', icon: <ChevronRight className="size-3.5" /> },
  { label: 'Dame otro ejemplo', prompt: 'Dame otro ejemplo de código real, distinto al anterior, y explícalo.', icon: <Lightbulb className="size-3.5" /> },
  { label: 'Iniciar ejercicio', prompt: 'Plantéame un ejercicio práctico sobre esto y créalo en el Coding Lab. No me des la solución.', icon: <Play className="size-3.5" /> },
  { label: 'Evalúame', prompt: 'Hazme una pregunta para comprobar si entendí este tema.', icon: <ListChecks className="size-3.5" /> },
];

const SUGGESTIONS = [
  '¿Qué debería estudiar hoy según mi plan?',
  'Explícame el Event Loop de JavaScript con la metodología completa',
  '¿Cuál es la diferencia real entre un chatbot y un agente de IA?',
  'Revisa el código que te adjunto y dime qué preguntaría un entrevistador',
];

interface StartState {
  prompt?: string;
  topicHint?: string;
  mode?: Mode;
}

export default function Tutor() {
  const { conversationId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const [mode, setMode] = useState<Mode>('tutor');
  const llm = useLLMStatus();
  const started = useRef<string | null>(null);

  const loadConversations = useCallback(async () => {
    const { data } = await supabase.from('conversations').select('id, mode, title, updated_at, created_at').neq('mode', 'interview').order('updated_at', { ascending: false }).limit(100);
    setConversations((data ?? []) as Conversation[]);
  }, []);
  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  useEffect(() => {
    const c = conversations.find((x) => x.id === conversationId);
    if (c) setMode(c.mode);
    else if (!conversationId) setMode((location.state as StartState | null)?.mode ?? 'tutor');
  }, [conversationId, conversations, location.state]);

  const onCreated = useCallback((id: string) => {
    navigate(`/tutor/${id}`, { replace: true });
  }, [navigate]);

  const chat = useChat({ conversationId: conversationId ?? null, mode, onConversationCreated: onCreated, onTurnDone: loadConversations });

  // Conversación iniciada desde otra pantalla (Academia, Dashboard): enviar el primer mensaje una sola vez.
  useEffect(() => {
    const st = location.state as StartState | null;
    if (!st?.prompt || conversationId || started.current === location.key || !llm.status?.configured) return;
    started.current = location.key;
    chat.send(st.prompt, { topicHint: st.topicHint });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.key, llm.status?.configured]);

  const remove = async (id: string) => {
    if (!window.confirm('¿Eliminar esta conversación? Tu progreso y evaluaciones se conservan.')) return;
    await supabase.from('conversations').delete().eq('id', id);
    if (id === conversationId) navigate('/tutor');
    loadConversations();
  };

  const disabled = !llm.status?.configured;

  const history = (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between p-3">
        <button onClick={() => { navigate('/tutor', { state: null }); setShowHistory(false); }}
          className="flex flex-1 items-center gap-2 rounded-lg border border-border bg-surface px-3 py-2 text-[13px] font-medium shadow-soft hover:bg-surface-2">
          <MessageSquarePlus className="size-4" /> Nueva conversación
        </button>
        <button className="ml-2 md:hidden" onClick={() => setShowHistory(false)} aria-label="Cerrar historial"><X className="size-4" /></button>
      </div>
      <div className="px-3 pb-1 text-[11px] font-medium uppercase tracking-wide text-subtle">Historial</div>
      <div className="flex-1 overflow-y-auto px-2 pb-3">
        {conversations.length === 0 && <div className="px-2 py-4 text-xs text-subtle">Aún no hay conversaciones.</div>}
        {conversations.map((c) => (
          <div key={c.id} className={clsx('group flex items-center rounded-lg', c.id === conversationId ? 'bg-surface ring-1 ring-border' : 'hover:bg-surface/70')}>
            <button onClick={() => { navigate(`/tutor/${c.id}`); setShowHistory(false); }} className="min-w-0 flex-1 px-2.5 py-2 text-left">
              <div className="truncate text-[13px]">{c.title}</div>
              <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-subtle">
                {c.mode !== 'tutor' && <span className="text-accent">{MODE_BADGE[c.mode]}</span>}
                {new Date(c.updated_at).toLocaleDateString()}
              </div>
            </button>
            <button onClick={() => remove(c.id)} className="mr-1 hidden p-1 text-subtle hover:text-danger group-hover:block" aria-label="Eliminar"><Trash2 className="size-3.5" /></button>
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <div className="flex h-full">
      <aside className="hidden w-64 shrink-0 border-r border-border bg-bg md:block">{history}</aside>
      {showHistory && (
        <div className="fixed inset-0 z-40 md:hidden">
          <div className="absolute inset-0 bg-black/30" onClick={() => setShowHistory(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 border-r border-border bg-bg">{history}</aside>
        </div>
      )}
      <section className="flex min-w-0 flex-1 flex-col">
        <div className="flex h-12 shrink-0 items-center gap-2 border-b border-border px-4">
          <button className="md:hidden" onClick={() => setShowHistory(true)} aria-label="Historial"><PanelLeft className="size-4" /></button>
          <Bot className="size-4 text-accent" />
          <span className="text-sm font-medium">TECH MENTOR</span>
          <span className="rounded-md bg-surface-2 px-1.5 py-0.5 text-[11px] text-muted">{MODE_BADGE[mode]}</span>
          {llm.status?.configured && <span className="ml-auto hidden text-[11px] text-subtle sm:block">{llm.status.provider} · {llm.status.model}</span>}
        </div>
        <LLMStatusBanner {...llm} />
        <div className="min-h-0 flex-1 overflow-y-auto">
          <MessageList
            messages={chat.messages}
            emptyState={
              chat.loading ? null : (
                <div className="mx-auto flex h-full max-w-2xl flex-col items-center justify-center px-4 py-10 text-center">
                  <div className="mb-4 flex size-12 items-center justify-center rounded-2xl bg-accent-soft text-accent"><Bot className="size-6" /></div>
                  <h2 className="text-lg font-semibold tracking-tight">¿Qué vamos a dominar hoy?</h2>
                  <p className="mt-1 max-w-md text-sm text-muted">Tu mentor recuerda tu plan, tus calificaciones y tus errores frecuentes. Explica, pregunta y no te da las respuestas antes de que lo intentes.</p>
                  <div className="mt-6 grid w-full gap-2 sm:grid-cols-2">
                    {SUGGESTIONS.map((s) => (
                      <button key={s} disabled={disabled} onClick={() => chat.send(s)}
                        className="flex items-start gap-2 rounded-xl border border-border bg-surface p-3 text-left text-[13px] text-muted shadow-soft transition-colors hover:border-accent/40 hover:text-fg disabled:opacity-50">
                        <Target className="mt-0.5 size-3.5 shrink-0 text-accent" /> {s}
                      </button>
                    ))}
                  </div>
                </div>
              )
            }
          />
        </div>
        {chat.error && <div className="mx-auto w-full max-w-3xl px-4 pb-2"><ErrorBox message={chat.error} /></div>}
        <Composer onSend={(t, a) => chat.send(t, { attachments: a })} onStop={chat.stop} streaming={chat.streaming} disabled={disabled}
          quickActions={chat.messages.length ? QUICK : undefined} />
      </section>
    </div>
  );
}
