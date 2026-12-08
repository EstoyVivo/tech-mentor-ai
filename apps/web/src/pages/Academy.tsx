import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, BookOpen, ClipboardCheck, FolderGit2, Sparkles, Swords } from 'lucide-react';
import { useAsync } from '../hooks/useAsync';
import { loadProgress } from '../lib/data';
import { LEVEL_NAMES } from '../lib/levels';
import { supabase, unwrap } from '../lib/supabase';
import { Badge, Button, Card, ErrorBox, PageHeader, ProgressBar, Spinner } from '../components/ui';
import type { Project } from '../lib/types';

export default function Academy() {
  const navigate = useNavigate();
  const { data, loading, error } = useAsync(async () => {
    const [progress, exercises, assessments, projects] = await Promise.all([
      loadProgress(),
      supabase.from('exercises').select('technology_id'),
      supabase.from('assessments').select('technology_id'),
      supabase.from('projects').select('*').order('id'),
    ]);
    return {
      progress,
      exercises: unwrap(exercises) as { technology_id: number | null }[],
      assessments: unwrap(assessments) as { technology_id: number }[],
      projects: unwrap(projects) as Project[],
    };
  }, []);

  if (loading) return <Spinner />;
  if (error || !data) return <ErrorBox message={error ?? 'Error'} />;
  const { progress, exercises, assessments, projects } = data;

  return (
    <div className="animate-fade-up">
      <PageHeader title="Academia" subtitle="12 módulos, del fundamento a la arquitectura. Cada tema se aprueba demostrándolo, no leyéndolo." />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {progress.catalog.modules.map((m) => {
          const techs = [...progress.techStates.values()].filter((s) => s.tech.module_id === m.id);
          const total = techs.reduce((a, s) => a + s.topicsTotal, 0);
          const done = techs.reduce((a, s) => a + s.topicsCompleted, 0);
          const ids = new Set(techs.map((t) => t.tech.id));
          const evals = assessments.filter((a) => ids.has(a.technology_id)).length;
          const challenges = exercises.filter((e) => e.technology_id && ids.has(e.technology_id)).length;
          const lvl = techs.length ? Math.min(...techs.map((t) => t.level)) : 0;
          return (
            <Card key={m.id} className="group flex cursor-pointer flex-col p-5 transition-shadow hover:shadow-float" onClick={() => navigate(`/academy/${m.slug}`)}>
              <div className="mb-2 flex items-center gap-2">
                <span className="font-mono text-xs text-subtle">M{String(m.id).padStart(2, '0')}</span>
                {m.priority && <Badge tone="accent"><Sparkles className="size-3" /> Prioridad</Badge>}
              </div>
              <h3 className="font-semibold tracking-tight">{m.title}</h3>
              <p className="mt-1 line-clamp-2 flex-1 text-[13px] text-muted">{m.description}</p>
              <div className="mt-3 flex flex-wrap gap-1">{techs.map((t) => <Badge key={t.tech.id}>{t.tech.name}</Badge>)}</div>
              <div className="mt-4">
                <div className="mb-1.5 flex justify-between text-xs text-muted"><span>{done}/{total} lecciones</span><span>{total ? Math.round((done / total) * 100) : 0}%</span></div>
                <ProgressBar value={total ? (done / total) * 100 : 0} />
              </div>
              <div className="mt-3 flex items-center gap-4 text-xs text-muted">
                <span title="Nivel mínimo entre sus tecnologías">Nivel: <span className="text-fg">{LEVEL_NAMES[lvl]}</span></span>
                <span className="flex items-center gap-1"><ClipboardCheck className="size-3.5" />{evals}</span>
                <span className="flex items-center gap-1"><Swords className="size-3.5" />{challenges} retos</span>
                <ArrowRight className="ml-auto size-4 text-subtle transition-transform group-hover:translate-x-0.5" />
              </div>
            </Card>
          );
        })}
      </div>

      <h2 className="mt-10 mb-1 text-lg font-semibold tracking-tight">Proyectos prácticos</h2>
      <p className="mb-4 text-sm text-muted">Proyectos progresivos que integran tecnologías. El tutor te guía por requisitos, arquitectura, base de datos, implementación, pruebas, seguridad, despliegue y preguntas de entrevista.</p>
      <div className="grid gap-3 md:grid-cols-2">
        {projects.map((p) => (
          <Card key={p.id} className="flex flex-col p-4">
            <div className="flex items-start gap-3">
              <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-surface-2 font-mono text-xs text-muted">{p.id}</div>
              <div className="min-w-0 flex-1">
                <div className="font-medium">{p.title}</div>
                <p className="mt-0.5 text-[13px] text-muted">{p.summary}</p>
                <div className="mt-2 flex flex-wrap gap-1">{p.stack.map((s) => <Badge key={s}>{s}</Badge>)}</div>
              </div>
            </div>
            <details className="mt-3 text-[13px]">
              <summary className="cursor-pointer text-muted">Requisitos y preguntas de entrevista</summary>
              <ul className="mt-2 list-disc space-y-0.5 pl-5 text-muted">{p.requirements.map((r) => <li key={r}>{r}</li>)}</ul>
              <ul className="mt-2 list-disc space-y-0.5 pl-5 text-muted">{p.interview_questions.map((r) => <li key={r}>{r}</li>)}</ul>
            </details>
            <Button variant="secondary" size="sm" className="mt-3 self-start" onClick={() => navigate('/tutor', { state: {
              prompt: `Quiero trabajar en el Proyecto ${p.id}: ${p.title}. Guíame por fases: requisitos, arquitectura, diseño de base de datos, estructura de carpetas, implementación, pruebas, seguridad, despliegue, documentación y preguntas de entrevista relacionadas. Empieza por los requisitos y hazme pensar antes de darme respuestas.`,
              topicHint: `Proyecto ${p.id}: ${p.title}` } })}>
              <FolderGit2 className="size-4" /> Trabajar con el tutor
            </Button>
          </Card>
        ))}
      </div>
      <p className="mt-6 text-xs text-subtle"><BookOpen className="mr-1 inline size-3.5" />Los niveles se aprueban con criterios objetivos: <Link to="/analytics" className="text-accent">ver criterios en Progreso</Link>.</p>
    </div>
  );
}
