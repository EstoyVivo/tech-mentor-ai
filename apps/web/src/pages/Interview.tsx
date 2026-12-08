import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import clsx from 'clsx';
import { MessagesSquare, Timer, ChevronRight } from 'lucide-react';
import { useAsync } from '../hooks/useAsync';
import { supabase, unwrap } from '../lib/supabase';
import { DIFFICULTY_OPTIONS, ROLE_OPTIONS, masteryBand } from '../lib/levels';
import { Badge, Button, Card, EmptyState, ErrorBox, PageHeader, Spinner } from '../components/ui';
import type { Interview } from '../lib/types';

export const roleLabel = (v: string) => ROLE_OPTIONS.find((r) => r.value === v)?.label ?? v;
export const diffLabel = (v: string) => DIFFICULTY_OPTIONS.find((r) => r.value === v)?.label ?? v;

export default function InterviewHome() {
  const navigate = useNavigate();
  const [role, setRole] = useState('fullstack');
  const [difficulty, setDifficulty] = useState('junior');
  const [timer, setTimer] = useState<number | null>(45);
  const { data, loading, error } = useAsync(async () => unwrap(await supabase.from('interviews').select('*').order('started_at', { ascending: false }).limit(50)) as Interview[], []);

  const start = () => navigate('/interview/session/new', { state: { role_type: role, difficulty, timer_minutes: timer } });

  return (
    <div className="animate-fade-up">
      <PageHeader title="Interview Simulator" subtitle="Entrevistas técnicas realistas: una pregunta a la vez, sin pistas, con reporte final y nivel estimado." />
      <div className="grid gap-4 lg:grid-cols-5">
        <Card className="p-5 lg:col-span-3">
          <h2 className="mb-3 text-sm font-semibold">Tipo de entrevista</h2>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {ROLE_OPTIONS.map((r) => (
              <button key={r.value} onClick={() => setRole(r.value)} className={clsx('rounded-lg border px-3 py-2.5 text-left text-[13px] transition-colors', role === r.value ? 'border-accent bg-accent-soft text-accent' : 'border-border hover:bg-surface-2')}>
                {r.label}
              </button>
            ))}
          </div>
          <h2 className="mt-5 mb-3 text-sm font-semibold">Dificultad</h2>
          <div className="flex gap-2">
            {DIFFICULTY_OPTIONS.map((d) => (
              <button key={d.value} onClick={() => setDifficulty(d.value)} className={clsx('flex-1 rounded-lg border px-3 py-2 text-[13px]', difficulty === d.value ? 'border-accent bg-accent-soft text-accent' : 'border-border hover:bg-surface-2')}>
                {d.label}
              </button>
            ))}
          </div>
          <h2 className="mt-5 mb-3 flex items-center gap-1.5 text-sm font-semibold"><Timer className="size-4" /> Cronómetro (opcional)</h2>
          <div className="flex flex-wrap gap-2">
            {[null, 30, 45, 60].map((t) => (
              <button key={String(t)} onClick={() => setTimer(t)} className={clsx('rounded-lg border px-3 py-2 text-[13px]', timer === t ? 'border-accent bg-accent-soft text-accent' : 'border-border hover:bg-surface-2')}>
                {t ? `${t} min` : 'Sin límite'}
              </button>
            ))}
          </div>
          <div className="mt-6 flex items-center justify-between gap-3 border-t border-border pt-4">
            <p className="text-xs text-muted">Incluye conceptos, arquitectura, código, debugging, SQL, APIs, system design, LLM, agentes y preguntas situacionales.</p>
            <Button onClick={start}>Comenzar entrevista</Button>
          </div>
        </Card>
        <Card className="p-5 lg:col-span-2">
          <h2 className="mb-3 text-sm font-semibold">Historial</h2>
          {loading ? <Spinner /> : error ? <ErrorBox message={error} /> : !data?.length ? (
            <EmptyState icon={<MessagesSquare className="size-5" />} title="Sin entrevistas todavía">Tu primera entrevista establecerá la línea base para comparar.</EmptyState>
          ) : (
            <div className="-mx-2 space-y-0.5">
              {data.map((iv) => (
                <button key={iv.id} onClick={() => navigate(`/interview/session/${iv.conversation_id}`)} className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left hover:bg-surface-2">
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[13px] font-medium">{roleLabel(iv.role_type)} · {diffLabel(iv.difficulty)}</div>
                    <div className="text-[11px] text-subtle">{new Date(iv.started_at).toLocaleString()}</div>
                  </div>
                  {iv.status === 'completed' && iv.score !== null ? <span className={clsx('text-sm font-semibold', masteryBand(iv.score).tone)}>{iv.score}</span> : <Badge tone="warning">En curso</Badge>}
                  <ChevronRight className="size-4 text-subtle" />
                </button>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
