import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Code2, FlaskConical, Sparkles } from 'lucide-react';
import clsx from 'clsx';
import { useAsync } from '../hooks/useAsync';
import { loadCatalog } from '../lib/data';
import { supabase, unwrap } from '../lib/supabase';
import { Badge, Button, Card, EmptyState, ErrorBox, PageHeader, Spinner } from '../components/ui';
import type { Exercise } from '../lib/types';

export const LANG_LABEL: Record<string, string> = { javascript: 'JavaScript', typescript: 'TypeScript', python: 'Python', sql: 'SQL', php: 'PHP', csharp: 'C#' };

export default function Lab() {
  const [lang, setLang] = useState<string>('all');
  const { data, loading, error } = useAsync(async () => {
    const [catalog, exercises, attempts] = await Promise.all([
      loadCatalog(),
      supabase.from('exercises').select('id, slug, owner_id, technology_id, topic_id, title, difficulty, language, created_at').order('difficulty').order('title'),
      supabase.from('exercise_attempts').select('exercise_id, passed, total'),
    ]);
    const att = unwrap(attempts) as { exercise_id: string; passed: number; total: number }[];
    const solved = new Set(att.filter((a) => a.total > 0 && a.passed === a.total).map((a) => a.exercise_id));
    const tried = new Set(att.map((a) => a.exercise_id));
    return { catalog, exercises: unwrap(exercises) as Exercise[], solved, tried };
  }, []);

  const filtered = useMemo(() => (data?.exercises ?? []).filter((e) => lang === 'all' || e.language === lang), [data, lang]);
  if (loading) return <Spinner />;
  if (error || !data) return <ErrorBox message={error ?? 'Error'} />;
  const techName = (id: number | null) => data.catalog.technologies.find((t) => t.id === id)?.name;
  const mine = filtered.filter((e) => e.owner_id);
  const catalog = filtered.filter((e) => !e.owner_id);

  const list = (items: Exercise[]) => (
    <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
      {items.map((e) => (
        <Link key={e.id} to={`/lab/${e.id}`}>
          <Card className="h-full p-4 transition-shadow hover:shadow-float">
            <div className="flex items-start justify-between gap-2">
              <div className="font-medium leading-snug">{e.title}</div>
              {data.solved.has(e.id) ? <CheckCircle2 className="size-4 shrink-0 text-success" /> : data.tried.has(e.id) ? <span className="text-[11px] text-warning">Intentado</span> : null}
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <Badge tone="accent">{LANG_LABEL[e.language]}</Badge>
              {techName(e.technology_id) && <Badge>{techName(e.technology_id)}</Badge>}
              <span className="text-xs text-warning">{'★'.repeat(e.difficulty)}<span className="text-border">{'★'.repeat(5 - e.difficulty)}</span></span>
            </div>
          </Card>
        </Link>
      ))}
    </div>
  );

  return (
    <div className="animate-fade-up">
      <PageHeader title="Coding Lab" subtitle="Escribe, ejecuta y evalúa código. Se ejecuta aislado en tu navegador (Web Worker con límite de tiempo); nunca en un servidor."
        actions={<Link to="/lab/playground"><Button variant="secondary"><FlaskConical className="size-4" /> Playground libre</Button></Link>} />
      <div className="mb-5 flex flex-wrap gap-1.5">
        {['all', 'javascript', 'typescript', 'python', 'sql', 'php', 'csharp'].map((l) => (
          <button key={l} onClick={() => setLang(l)} className={clsx('rounded-full border px-3 py-1 text-xs', lang === l ? 'border-accent bg-accent-soft text-accent' : 'border-border text-muted hover:text-fg')}>
            {l === 'all' ? 'Todos' : LANG_LABEL[l]}
          </button>
        ))}
      </div>
      {mine.length > 0 && (
        <>
          <h2 className="mb-3 flex items-center gap-1.5 text-sm font-semibold"><Sparkles className="size-4 text-accent" /> Creados por tu tutor</h2>
          {list(mine)}
          <h2 className="mt-8 mb-3 text-sm font-semibold">Catálogo</h2>
        </>
      )}
      {catalog.length ? list(catalog) : <EmptyState icon={<Code2 className="size-5" />} title="Sin ejercicios para este filtro">Pide al tutor que cree uno: «Plantéame un ejercicio de {lang === 'all' ? 'SQL' : LANG_LABEL[lang]}».</EmptyState>}
    </div>
  );
}
