import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Circle, Code2, GitCompare, GraduationCap, Loader, RotateCcw } from 'lucide-react';
import clsx from 'clsx';
import { useAsync } from '../hooks/useAsync';
import { loadProgress } from '../lib/data';
import { LEVEL_NAMES, masteryBand } from '../lib/levels';
import { supabase, unwrap } from '../lib/supabase';
import { Badge, Button, Card, ErrorBox, ProgressBar, Spinner } from '../components/ui';
import type { Exercise, Level, Topic, TopicStatus } from '../lib/types';

const STATUS_ICON: Record<TopicStatus, React.ReactNode> = {
  completed: <CheckCircle2 className="size-4 text-success" />,
  in_progress: <Loader className="size-4 text-accent" />,
  needs_review: <RotateCcw className="size-4 text-warning" />,
  not_started: <Circle className="size-4 text-subtle" />,
};
const STATUS_LABEL: Record<TopicStatus, string> = { completed: 'Completado', in_progress: 'En curso', needs_review: 'Repasar', not_started: 'Pendiente' };

export default function ModuleDetail() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { data, loading, error } = useAsync(async () => {
    const [progress, levels, exercises] = await Promise.all([
      loadProgress(),
      supabase.from('levels').select('*').order('level'),
      supabase.from('exercises').select('id, title, difficulty, language, technology_id, owner_id'),
    ]);
    return { progress, levels: unwrap(levels) as Level[], exercises: unwrap(exercises) as Exercise[] };
  }, [slug]);

  if (loading) return <Spinner />;
  if (error || !data) return <ErrorBox message={error ?? 'Error'} />;
  const { progress, levels, exercises } = data;
  const mod = progress.catalog.modules.find((m) => m.slug === slug);
  if (!mod) return <ErrorBox message="Módulo no encontrado" />;
  const techs = [...progress.techStates.values()].filter((s) => s.tech.module_id === mod.id);

  const study = (techName: string, t: Topic) =>
    navigate('/tutor', {
      state: {
        prompt: `Enséñame "${t.title}" (${techName}). Sigue la metodología completa paso a paso y comprueba que lo entendí antes de avanzar.`,
        topicHint: `${techName} → ${t.title}`,
      },
    });

  return (
    <div className="animate-fade-up">
      <Link to="/academy" className="mb-4 inline-flex items-center gap-1 text-sm text-muted hover:text-fg"><ArrowLeft className="size-4" /> Academia</Link>
      <div className="mb-6">
        <div className="font-mono text-xs text-subtle">MÓDULO {mod.id}</div>
        <h1 className="text-2xl font-semibold tracking-tight">{mod.title}</h1>
        <p className="mt-1 max-w-3xl text-sm text-muted">{mod.description}</p>
        {mod.comparisons.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {mod.comparisons.map((c) => (
              <Button key={c} size="sm" variant="secondary" onClick={() => navigate('/tutor', { state: { prompt: `Compárame: ${c}. Usa una tabla, ejemplos reales y explica cuándo elegir cada opción. Después hazme una pregunta de entrevista sobre ello.`, topicHint: c } })}>
                <GitCompare className="size-4" /> {c}
              </Button>
            ))}
          </div>
        )}
      </div>

      <div className="space-y-6">
        {techs.map((s) => {
          const topics = progress.catalog.topics.filter((t) => t.technology_id === s.tech.id);
          const band = masteryBand(s.mastery);
          const next = levels.find((l) => l.level === s.level + 1);
          const nextStatus = progress.levelStatus.find((l) => l.technology_id === s.tech.id && l.level === s.level + 1);
          const techExercises = exercises.filter((e) => e.technology_id === s.tech.id);
          return (
            <Card key={s.tech.id} className="overflow-hidden">
              <div className="flex flex-wrap items-center gap-4 border-b border-border p-5">
                <div className="min-w-0 flex-1">
                  <h2 className="text-lg font-semibold tracking-tight">{s.tech.name}</h2>
                  <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-muted">
                    <span>Nivel actual: <span className="font-medium text-fg">{LEVEL_NAMES[s.level]}</span></span>
                    <span>Dominio: <span className={clsx('font-medium', band.tone)}>{s.mastery ?? '—'}{s.mastery !== null && '/100'} · {band.label}</span></span>
                    <span>{s.assessments} evaluaciones</span>
                    <span>{s.topicsCompleted}/{s.topicsTotal} temas</span>
                  </div>
                  <ProgressBar className="mt-2 max-w-md" value={s.topicsTotal ? (s.topicsCompleted / s.topicsTotal) * 100 : 0} />
                </div>
                <Button variant="secondary" onClick={() => navigate('/tutor', { state: { prompt: `Evalúame en ${s.tech.name} para ${next ? `aprobar el nivel ${next.level} (${next.name})` : 'mantener el nivel Expert'}. Una pregunta a la vez.`, topicHint: `Evaluación de ${s.tech.name}` } })}>
                  <GraduationCap className="size-4" /> Evaluarme
                </Button>
              </div>
              {next && (
                <div className="border-b border-border bg-surface-2/50 px-5 py-3 text-xs text-muted">
                  <span className="font-medium text-fg">Para aprobar {next.name}:</span> {next.min_assessments} evaluaciones de nivel {next.level} en al menos {next.min_competencies} competencias con promedio ≥ {next.min_average}.
                  {nextStatus && <> Llevas {nextStatus.n} evaluaciones, {nextStatus.competencies} competencias, promedio {nextStatus.average}.</>}
                  <span className="ml-1">Criterios: {next.criteria.join(' · ')}.</span>
                </div>
              )}
              <div className="grid gap-px bg-border sm:grid-cols-2 lg:grid-cols-3">
                {topics.map((t) => {
                  const st = progress.topicStatus.get(t.id) ?? 'not_started';
                  return (
                    <button key={t.id} onClick={() => study(s.tech.name, t)} className="group flex items-center gap-2.5 bg-surface px-4 py-3 text-left text-[13px] hover:bg-surface-2" title={STATUS_LABEL[st]}>
                      {STATUS_ICON[st]}
                      <span className="flex-1">{t.title}</span>
                      <span className="hidden text-xs text-accent group-hover:inline">Estudiar</span>
                    </button>
                  );
                })}
              </div>
              {techExercises.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 border-t border-border px-5 py-3">
                  <span className="text-xs font-medium text-muted">Retos prácticos:</span>
                  {techExercises.map((e) => (
                    <Link key={e.id} to={`/lab/${e.id}`} className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-xs hover:border-accent/40">
                      <Code2 className="size-3" /> {e.title} <Badge>{'★'.repeat(e.difficulty)}</Badge>
                    </Link>
                  ))}
                </div>
              )}
            </Card>
          );
        })}
      </div>
    </div>
  );
}
