import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Bot, Clock, Flame, GraduationCap, Target, TrendingUp, AlertCircle, CheckCircle2, Circle, Loader } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useAsync } from '../hooks/useAsync';
import { computeStreak, loadActivePlan, loadProgress, loadStudyDays } from '../lib/data';
import { LEVEL_NAMES, localDate, masteryBand } from '../lib/levels';
import { supabase } from '../lib/supabase';
import { Badge, Button, Card, ErrorBox, ProgressBar, Spinner, Stat } from '../components/ui';
import type { Conversation, Mistake } from '../lib/types';

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches';
}

const fmtMinutes = (m: number) => (m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`);

export default function Dashboard() {
  const { profile } = useAuth();
  const navigate = useNavigate();
  const { data, loading, error, reload } = useAsync(async () => {
    const [progress, plan, days, lastConv, mistakes] = await Promise.all([
      loadProgress(),
      loadActivePlan(),
      loadStudyDays(),
      supabase.from('conversations').select('id, mode, title, updated_at, created_at').order('updated_at', { ascending: false }).limit(1).maybeSingle(),
      supabase.from('mistakes').select('id, description, occurrences, technology_id').eq('resolved', false).order('occurrences', { ascending: false }).limit(4),
    ]);
    return { progress, plan, days, lastConv: lastConv.data as Conversation | null, mistakes: (mistakes.data ?? []) as Mistake[] };
  }, []);

  if (loading) return <Spinner />;
  if (error || !data) return <ErrorBox message={error ?? 'Error'} action={<Button size="sm" variant="secondary" onClick={reload}>Reintentar</Button>} />;

  const { progress, plan, days, lastConv, mistakes } = data;
  const states = [...progress.techStates.values()];
  const evaluated = states.filter((s) => s.mastery !== null);
  const overall = evaluated.length ? Math.round(evaluated.reduce((a, s) => a + (s.mastery ?? 0), 0) / evaluated.length) : null;
  const totalTopics = states.reduce((a, s) => a + s.topicsTotal, 0);
  const doneTopics = states.reduce((a, s) => a + s.topicsCompleted, 0);
  const totalMinutes = days.reduce((a, d) => a + d.minutes, 0);
  const today = localDate();
  const todayMinutes = days.find((d) => d.day === today)?.minutes ?? 0;
  const streak = computeStreak(days, today);
  const mastered = states.filter((s) => (s.mastery ?? 0) >= 75).sort((a, b) => (b.mastery ?? 0) - (a.mastery ?? 0));
  const pending = states.filter((s) => s.mastery === null || s.mastery < 60).sort((a, b) => (a.mastery ?? -1) - (b.mastery ?? -1));
  const levels = evaluated.map((s) => s.level);
  const estLevel = levels.length ? Math.round(levels.reduce((a, b) => a + b, 0) / levels.length) : 0;
  const nextItem = plan?.plan_items.find((i) => i.status !== 'done');
  const techName = (id: number | null) => (id ? progress.techStates.get(id)?.tech.name : undefined);

  const startDiagnostic = () => navigate('/tutor', { state: { mode: 'diagnostic', prompt: 'Quiero comenzar mi evaluación diagnóstica.' } });
  const startNext = () =>
    nextItem &&
    navigate('/tutor', { state: { prompt: `Empecemos el siguiente paso de mi plan: "${nextItem.title}". Sigue la metodología completa y no avances hasta que lo demuestre.`, topicHint: nextItem.title } });

  return (
    <div className="animate-fade-up">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{greeting()}, {profile?.display_name || 'ingeniero'}</h1>
          <p className="mt-1 text-sm text-muted">{plan ? 'Tu plan está activo. Sigue donde lo dejaste.' : 'Empieza con la evaluación diagnóstica para construir tu plan personalizado.'}</p>
        </div>
        <Button onClick={() => navigate('/tutor')}><Bot className="size-4" /> Abrir AI Tutor</Button>
      </div>

      {!plan && (
        <Card className="mb-6 overflow-hidden border-accent/30 p-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <div className="flex size-10 items-center justify-center rounded-xl bg-accent-soft text-accent"><Target className="size-5" /></div>
            <div className="min-w-0 flex-1">
              <div className="font-medium">Evaluación diagnóstica</div>
              <p className="text-sm text-muted">Preguntas progresivas, una a la vez, en 13 áreas: programación, JavaScript, React, Vue, backend, SQL, bases de datos, cloud, Git, Python, IA, agentes y arquitectura. Con los resultados se genera tu plan.</p>
            </div>
            <Button onClick={startDiagnostic}>Comenzar <ArrowRight className="size-4" /></Button>
          </div>
        </Card>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Progreso general" icon={<TrendingUp className="size-4" />} value={overall === null ? '—' : `${overall}/100`}
          hint={overall === null ? 'Sin evaluaciones todavía' : <><span className={masteryBand(overall).tone}>{masteryBand(overall).label}</span> · promedio de lo evaluado</>} />
        <Stat label="Nivel técnico estimado" icon={<GraduationCap className="size-4" />} value={evaluated.length ? LEVEL_NAMES[estLevel] : '—'}
          hint={`${evaluated.length} de ${states.length} tecnologías evaluadas`} />
        <Stat label="Tiempo de estudio" icon={<Clock className="size-4" />} value={fmtMinutes(totalMinutes)} hint={`Hoy: ${fmtMinutes(todayMinutes)}`} />
        <Stat label="Racha" icon={<Flame className="size-4" />} value={`${streak} ${streak === 1 ? 'día' : 'días'}`} hint={`${doneTopics} de ${totalTopics} temas completados`} />
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <Card className="p-5 lg:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold">Próxima lección</h2>
            {plan && <span className="text-xs text-subtle">Plan del {new Date(plan.created_at).toLocaleDateString()}</span>}
          </div>
          {nextItem ? (
            <div className="flex flex-wrap items-center gap-4 rounded-lg bg-surface-2 p-4">
              <div className="min-w-0 flex-1">
                <div className="text-sm font-medium">{nextItem.position}. {nextItem.title}</div>
                <p className="mt-1 text-xs text-muted">{nextItem.rationale}</p>
              </div>
              <Button onClick={startNext}>Estudiar ahora <ArrowRight className="size-4" /></Button>
            </div>
          ) : (
            <p className="text-sm text-muted">{plan ? 'Completaste todos los pasos del plan. Pide al tutor que lo actualice.' : 'Tu próxima lección aparecerá aquí cuando el diagnóstico genere tu plan.'}</p>
          )}
          {plan && (
            <div className="mt-4 space-y-1.5">
              {plan.plan_items.slice(0, 6).map((i) => (
                <div key={i.id} className="flex items-center gap-2 text-[13px]">
                  {i.status === 'done' ? <CheckCircle2 className="size-4 text-success" /> : i.status === 'in_progress' ? <Loader className="size-4 text-accent" /> : <Circle className="size-4 text-subtle" />}
                  <span className={i.status === 'done' ? 'text-subtle line-through' : ''}>{i.title}</span>
                  {techName(i.technology_id) && <Badge>{techName(i.technology_id)}</Badge>}
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-5">
          <h2 className="mb-3 text-sm font-semibold">Recomendaciones del agente</h2>
          {plan ? (
            <div className="line-clamp-[10] whitespace-pre-line text-[13px] leading-relaxed text-muted">{plan.summary.replace(/[#*_`]/g, '')}</div>
          ) : (
            <p className="text-sm text-muted">El tutor escribirá aquí su diagnóstico y estrategia cuando termines la evaluación inicial.</p>
          )}
          {mistakes.length > 0 && (
            <div className="mt-4 border-t border-border pt-3">
              <div className="mb-2 flex items-center gap-1.5 text-xs font-medium text-muted"><AlertCircle className="size-3.5" /> Errores a corregir</div>
              {mistakes.map((m) => (
                <div key={m.id} className="truncate text-[13px]">• {m.description} {m.occurrences > 1 && <span className="text-danger">×{m.occurrences}</span>}</div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card className="p-5">
          <h2 className="mb-3 text-sm font-semibold">Tecnologías dominadas</h2>
          {mastered.length ? mastered.slice(0, 6).map((s) => (
            <div key={s.tech.id} className="mb-2.5">
              <div className="mb-1 flex justify-between text-[13px]"><span>{s.tech.name}</span><span className="text-muted">{s.mastery} · {LEVEL_NAMES[s.level]}</span></div>
              <ProgressBar value={s.mastery ?? 0} colorByScore />
            </div>
          )) : <p className="text-sm text-muted">Ninguna aún: se considera dominada a partir de 75/100 con evaluaciones reales.</p>}
        </Card>
        <Card className="p-5">
          <h2 className="mb-3 text-sm font-semibold">Tecnologías pendientes</h2>
          <div className="flex flex-wrap gap-1.5">
            {pending.slice(0, 18).map((s) => (
              <Badge key={s.tech.id} tone={s.mastery === null ? 'neutral' : 'warning'}>{s.tech.name}{s.mastery !== null && ` · ${s.mastery}`}</Badge>
            ))}
          </div>
          <Link to="/academy" className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-accent">Ver Academia <ArrowRight className="size-3" /></Link>
        </Card>
        <Card className="p-5">
          <h2 className="mb-3 text-sm font-semibold">Última sesión</h2>
          {lastConv ? (
            <button onClick={() => navigate(lastConv.mode === 'interview' ? `/interview/session/${lastConv.id}` : `/tutor/${lastConv.id}`)} className="w-full rounded-lg bg-surface-2 p-3 text-left hover:ring-1 hover:ring-border">
              <div className="truncate text-sm font-medium">{lastConv.title}</div>
              <div className="mt-1 text-xs text-muted">{new Date(lastConv.updated_at).toLocaleString()}</div>
            </button>
          ) : <p className="text-sm text-muted">Todavía no has conversado con tu mentor.</p>}
        </Card>
      </div>
    </div>
  );
}
