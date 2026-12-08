import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams, Link } from 'react-router-dom';
import clsx from 'clsx';
import { ArrowLeft, Flag, Timer, User, Bot, ChevronDown, Award } from 'lucide-react';
import { Composer } from '../components/Chat';
import { Markdown } from '../components/Markdown';
import { LLMStatusBanner, useLLMStatus } from '../components/LLMStatusBanner';
import { Badge, Button, Card, ErrorBox } from '../components/ui';
import { useChat } from '../hooks/useChat';
import { supabase } from '../lib/supabase';
import { masteryBand } from '../lib/levels';
import type { Interview } from '../lib/types';
import { diffLabel, roleLabel } from './Interview';

function useCountdown(startedAt: string | undefined, minutes: number | null | undefined, active: boolean) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [active]);
  if (!startedAt || !minutes) return null;
  return Math.max(0, new Date(startedAt).getTime() + minutes * 60_000 - now);
}

export default function InterviewSession() {
  const { conversationId } = useParams();
  const isNew = conversationId === 'new';
  const navigate = useNavigate();
  const location = useLocation();
  const config = location.state as { role_type: string; difficulty: string; timer_minutes: number | null } | null;
  const llm = useLLMStatus();
  const [interview, setInterview] = useState<Interview | null>(null);
  const [showTranscript, setShowTranscript] = useState(false);
  const kicked = useRef(false);

  const loadInterview = useCallback(async (convId: string) => {
    const { data } = await supabase.from('interviews').select('*').eq('conversation_id', convId).maybeSingle();
    setInterview(data as Interview | null);
  }, []);

  useEffect(() => {
    if (!isNew && conversationId) loadInterview(conversationId);
  }, [conversationId, isNew, loadInterview]);

  const chat = useChat({
    conversationId: isNew ? null : conversationId ?? null,
    mode: 'interview',
    onConversationCreated: (id) => {
      navigate(`/interview/session/${id}`, { replace: true, state: null });
      loadInterview(id);
    },
    onTurnDone: () => {
      const id = window.location.pathname.split('/').pop();
      if (id && id !== 'new') loadInterview(id);
    },
  });

  useEffect(() => {
    if (!isNew || kicked.current || !llm.status?.configured) return;
    if (!config) {
      navigate('/interview', { replace: true });
      return;
    }
    kicked.current = true;
    chat.send('Estoy listo para comenzar la entrevista.', { interview: config });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isNew, llm.status?.configured]);

  const completed = interview?.status === 'completed';
  const remaining = useCountdown(interview?.started_at, interview?.timer_minutes, !completed);
  const timeUp = remaining === 0;
  const lastAssistant = [...chat.messages].reverse().find((m) => m.role === 'assistant');
  const answered = chat.messages.filter((m) => m.role === 'user').length - 1;
  const finish = () => chat.send(timeUp ? 'Se acabó el tiempo. Termina la entrevista y genera el reporte final.' : 'Quiero terminar la entrevista ahora. Genera el reporte final.');
  const report = interview?.report;

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-12 shrink-0 items-center gap-3 border-b border-border px-4">
        <Link to="/interview" className="text-muted hover:text-fg" aria-label="Volver"><ArrowLeft className="size-4" /></Link>
        <span className="text-sm font-medium">Entrevista técnica</span>
        {(interview || config) && (
          <>
            <Badge tone="accent">{roleLabel(interview?.role_type ?? config!.role_type)}</Badge>
            <Badge>{diffLabel(interview?.difficulty ?? config!.difficulty)}</Badge>
          </>
        )}
        <div className="ml-auto flex items-center gap-3">
          {remaining !== null && !completed && (
            <span className={clsx('flex items-center gap-1 font-mono text-sm tabular-nums', remaining < 5 * 60_000 ? 'text-danger' : 'text-muted')}>
              <Timer className="size-4" /> {String(Math.floor(remaining / 60000)).padStart(2, '0')}:{String(Math.floor((remaining % 60000) / 1000)).padStart(2, '0')}
            </span>
          )}
          {!completed && !isNew && <Button size="sm" variant="secondary" onClick={finish} disabled={chat.streaming}><Flag className="size-3.5" /> Terminar</Button>}
        </div>
      </div>
      <LLMStatusBanner {...llm} />
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-3xl px-4 py-6">
          {completed && report && (
            <Card className="animate-fade-up mb-6 overflow-hidden">
              <div className="flex items-center gap-4 border-b border-border p-5">
                <div className={clsx('flex size-14 items-center justify-center rounded-2xl bg-surface-2 text-xl font-bold', masteryBand(report.score).tone)}>{report.score}</div>
                <div>
                  <div className="flex items-center gap-1.5 text-sm font-semibold"><Award className="size-4 text-accent" /> Reporte final · Nivel estimado: {report.estimated_level}</div>
                  <p className="mt-1 text-[13px] text-muted">{report.summary}</p>
                </div>
              </div>
              <div className="grid gap-px bg-border sm:grid-cols-2">
                {[
                  ['Respuestas correctas', report.correct, 'text-success'],
                  ['Respuestas incorrectas', report.incorrect, 'text-danger'],
                  ['Errores técnicos', report.technical_errors, 'text-warning'],
                  ['Recomendaciones', report.recommendations, 'text-accent'],
                ].map(([title, items, tone]) => (
                  <div key={title as string} className="bg-surface p-4">
                    <div className={clsx('mb-1.5 text-xs font-semibold', tone as string)}>{title as string}</div>
                    {(items as string[]).length ? <ul className="list-disc space-y-1 pl-4 text-[13px]">{(items as string[]).map((t, i) => <li key={i}>{t}</li>)}</ul> : <div className="text-[13px] text-subtle">—</div>}
                  </div>
                ))}
                <div className="bg-surface p-4"><div className="mb-1 text-xs font-semibold">Calidad de razonamiento</div><p className="text-[13px] text-muted">{report.reasoning_quality}</p></div>
                <div className="bg-surface p-4"><div className="mb-1 text-xs font-semibold">Comunicación técnica</div><p className="text-[13px] text-muted">{report.communication}</p></div>
              </div>
            </Card>
          )}

          {!completed && lastAssistant && (
            <div className="animate-fade-up">
              <div className="mb-2 text-xs font-medium text-muted">{answered > 0 ? `Respuestas enviadas: ${answered}` : 'Entrevistador'}</div>
              <Card className="p-5">
                <div className="mb-2 flex items-center gap-2 text-xs text-muted"><Bot className="size-4 text-accent" /> Entrevistador</div>
                {lastAssistant.content ? <Markdown content={lastAssistant.content} /> : <div className="text-sm text-muted">Preparando la pregunta…</div>}
              </Card>
              {timeUp && <div className="mt-3 rounded-lg bg-danger/10 p-3 text-sm text-danger">Se acabó el tiempo. Pulsa «Terminar» para recibir tu reporte.</div>}
            </div>
          )}

          {chat.messages.length > 1 && (
            <div className="mt-6">
              <button onClick={() => setShowTranscript(!showTranscript)} className="flex items-center gap-1 text-xs font-medium text-muted hover:text-fg">
                <ChevronDown className={clsx('size-4 transition-transform', showTranscript && 'rotate-180')} /> Transcripción completa ({chat.messages.length} mensajes)
              </button>
              {showTranscript && (
                <div className="mt-3 space-y-4 border-l-2 border-border pl-4">
                  {chat.messages.map((m) => (
                    <div key={m.id}>
                      <div className="mb-1 flex items-center gap-1.5 text-[11px] font-medium text-subtle">{m.role === 'user' ? <><User className="size-3" /> Tú</> : <><Bot className="size-3" /> Entrevistador</>}</div>
                      {m.role === 'user' ? <div className="whitespace-pre-wrap text-[13px]">{m.content}</div> : <Markdown content={m.content} />}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
      {chat.error && <div className="mx-auto w-full max-w-3xl px-4 pb-2"><ErrorBox message={chat.error} /></div>}
      {!completed && (
        <Composer onSend={(t, a) => chat.send(t, { attachments: a })} onStop={chat.stop} streaming={chat.streaming} disabled={!llm.status?.configured || isNew}
          placeholder="Tu respuesta. Explica tu razonamiento como lo harías en voz alta…" />
      )}
    </div>
  );
}
