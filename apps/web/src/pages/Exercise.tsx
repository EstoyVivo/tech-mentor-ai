import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import clsx from 'clsx';
import { ArrowLeft, Bot, CheckCircle2, Play, RotateCcw, XCircle, Loader2, Terminal } from 'lucide-react';
import { CodeEditor } from '../components/CodeEditor';
import { Markdown } from '../components/Markdown';
import { Badge, Button, ErrorBox, Spinner } from '../components/ui';
import { runCode, RUNNABLE, type RunResult } from '../lib/runner';
import { formatValue } from '../lib/runner/compare';
import { supabase } from '../lib/supabase';
import type { Exercise as Ex, Language } from '../lib/types';
import { LANG_LABEL } from './Lab';

const PLAYGROUND_STARTERS: Record<string, string> = {
  javascript: 'console.log("Hola desde el Coding Lab");\n',
  typescript: 'const saludo: string = "Hola, TypeScript";\nconsole.log(saludo);\n',
  python: 'print("Hola desde Python en el navegador")\n',
  sql: "select 'Hola desde PostgreSQL' as saludo, version();\n",
};

export default function ExercisePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const playground = id === 'playground';
  const initial = (location.state as { code?: string; language?: Language } | null) ?? {};

  const [exercise, setExercise] = useState<Ex | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [language, setLanguage] = useState<Language>(initial.language ?? 'javascript');
  const [code, setCode] = useState(initial.code ?? PLAYGROUND_STARTERS[initial.language ?? 'javascript']);
  const [result, setResult] = useState<RunResult | null>(null);
  const [running, setRunning] = useState(false);
  const [tab, setTab] = useState<'instructions' | 'results'>('instructions');
  const storageKey = `tm-code-${id}`;

  useEffect(() => {
    if (playground) return;
    supabase.from('exercises').select('*').eq('id', id!).maybeSingle().then(({ data, error }) => {
      if (error || !data) return setLoadError(error?.message ?? 'Ejercicio no encontrado');
      setExercise(data as Ex);
      setLanguage(data.language);
      setCode(localStorage.getItem(storageKey) ?? data.starter_code);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useEffect(() => {
    if (!playground && exercise) localStorage.setItem(storageKey, code);
  }, [code, exercise, playground, storageKey]);

  const run = async () => {
    setRunning(true);
    setTab('results');
    const r = await runCode(language, code, exercise?.tests);
    setResult(r);
    setRunning(false);
    if (exercise?.tests) {
      const passed = r.results.filter((c) => c.pass).length;
      await supabase.from('exercise_attempts').insert({
        exercise_id: exercise.id, language, code, passed, total: r.results.length || (exercise.tests && 'cases' in exercise.tests ? exercise.tests.cases.length : 1),
        result: { ok: r.ok, error: r.error ?? null, timedOut: r.timedOut ?? false },
      });
    }
  };

  const askReview = () => {
    const summary = result
      ? result.error
        ? `Al ejecutarlo obtuve este error: ${result.error}`
        : `Resultado: ${result.results.filter((c) => c.pass).length}/${result.results.length} casos de prueba correctos.`
      : 'Todavía no lo he ejecutado.';
    navigate('/tutor', {
      state: {
        prompt: `Revisa mi solución${exercise ? ` del ejercicio «${exercise.title}»` : ''} como lo haría un entrevistador: corrección, complejidad, legibilidad y casos límite. ${summary} No me des la solución completa si está mal; guíame.\n\n\`\`\`${language}\n${code}\n\`\`\``,
        topicHint: exercise ? `Ejercicio: ${exercise.title}` : 'Revisión de código del playground',
      },
    });
  };

  if (loadError) return <div className="p-6"><ErrorBox message={loadError} /></div>;
  if (!playground && !exercise) return <Spinner />;

  const runnable = RUNNABLE.includes(language);
  const passed = result?.results.filter((r) => r.pass).length ?? 0;
  const total = result?.results.length ?? 0;

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-12 shrink-0 items-center gap-3 border-b border-border px-4">
        <Link to="/lab" className="text-muted hover:text-fg" aria-label="Volver"><ArrowLeft className="size-4" /></Link>
        <span className="truncate text-sm font-medium">{exercise?.title ?? 'Playground'}</span>
        {exercise && <Badge tone="accent">{LANG_LABEL[exercise.language]}</Badge>}
        {exercise && <span className="hidden text-xs text-warning sm:inline">{'★'.repeat(exercise.difficulty)}</span>}
        <div className="ml-auto flex items-center gap-2">
          {playground && (
            <select value={language} onChange={(e) => { const l = e.target.value as Language; setLanguage(l); setCode(PLAYGROUND_STARTERS[l] ?? ''); setResult(null); }}
              className="h-8 rounded-lg border border-border bg-surface px-2 text-xs">
              {['javascript', 'typescript', 'python', 'sql'].map((l) => <option key={l} value={l}>{LANG_LABEL[l]}</option>)}
            </select>
          )}
          {exercise && <Button size="sm" variant="ghost" onClick={() => { setCode(exercise.starter_code); setResult(null); }} title="Restaurar código inicial"><RotateCcw className="size-3.5" /></Button>}
          <Button size="sm" variant="secondary" onClick={askReview} title="Revisión del tutor"><Bot className="size-3.5" /> <span className="hidden sm:inline">Revisión del tutor</span></Button>
          {runnable && <Button size="sm" onClick={run} loading={running} title="Ctrl/Cmd + Enter"><Play className="size-3.5" /> <span className="hidden sm:inline">{exercise?.tests ? 'Ejecutar tests' : 'Ejecutar'}</span></Button>}
        </div>
      </div>
      <div className="grid min-h-0 flex-1 grid-rows-[minmax(0,1fr)_minmax(0,1fr)] lg:grid-cols-[minmax(320px,2fr)_3fr] lg:grid-rows-1">
        <div className="flex min-h-0 flex-col border-b border-border lg:border-r lg:border-b-0">
          <div className="flex shrink-0 gap-1 border-b border-border px-3 pt-2">
            {(['instructions', 'results'] as const).map((t) => (
              <button key={t} onClick={() => setTab(t)} className={clsx('rounded-t-md px-3 py-1.5 text-xs font-medium', tab === t ? 'border border-b-0 border-border bg-surface text-fg' : 'text-muted')}>
                {t === 'instructions' ? 'Instrucciones' : `Resultados${result && total ? ` (${passed}/${total})` : ''}`}
              </button>
            ))}
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto p-4">
            {tab === 'instructions' ? (
              exercise ? (
                <>
                  <Markdown content={exercise.instructions} />
                  {exercise.tests && 'cases' in exercise.tests && (
                    <div className="mt-4">
                      <div className="mb-1.5 text-xs font-medium text-muted">Casos de prueba visibles</div>
                      {exercise.tests.cases.map((c, i) => (
                        <div key={i} className="mb-1 rounded-md bg-surface-2 px-2 py-1 font-mono text-[12px]">{exercise.tests && 'function' in exercise.tests ? exercise.tests.function : ''}({c.args.map(formatValue).join(', ')}) → {formatValue(c.expected)}</div>
                      ))}
                    </div>
                  )}
                  {!runnable && <p className="mt-4 rounded-lg bg-surface-2 p-3 text-xs text-muted">{LANG_LABEL[language]} no se puede ejecutar de forma segura en el navegador. Escribe tu solución y pulsa «Revisión del tutor».</p>}
                </>
              ) : (
                <div className="text-sm text-muted">Playground libre: ejecuta JavaScript, TypeScript, Python (Pyodide) o SQL (PostgreSQL en WebAssembly). Usa «Revisión del tutor» para que analice tu código.</div>
              )
            ) : (
              <Results result={result} running={running} language={language} />
            )}
          </div>
        </div>
        <div className="min-h-0 overflow-hidden bg-surface">
          <CodeEditor value={code} onChange={setCode} language={language} onRun={runnable ? run : undefined} />
        </div>
      </div>
    </div>
  );
}

function Results({ result, running, language }: { result: RunResult | null; running: boolean; language: Language }) {
  if (running)
    return (
      <div className="flex items-center gap-2 text-sm text-muted">
        <Loader2 className="size-4 animate-spin" /> Ejecutando{language === 'python' ? ' (la primera vez carga Python, puede tardar unos segundos)' : language === 'sql' ? ' (iniciando PostgreSQL en el navegador)' : ''}…
      </div>
    );
  if (!result) return <div className="text-sm text-muted">Ejecuta tu código para ver los resultados.</div>;
  const total = result.results.length;
  const passed = result.results.filter((r) => r.pass).length;
  return (
    <div className="space-y-3">
      {result.error && <ErrorBox message={result.error} />}
      {total > 0 && (
        <div className={clsx('rounded-lg px-3 py-2 text-sm font-medium', passed === total ? 'bg-success/10 text-success' : 'bg-danger/10 text-danger')}>
          {passed === total ? '¡Todos los casos pasan!' : `${passed} de ${total} casos pasan`}
        </div>
      )}
      {result.results.map((r, i) => (
        <div key={i} className="rounded-lg border border-border p-3 text-[12.5px]">
          <div className="mb-1 flex items-center gap-1.5 font-medium">
            {r.pass ? <CheckCircle2 className="size-4 text-success" /> : <XCircle className="size-4 text-danger" />} Caso {i + 1}
            {r.ms > 0 && <span className="ml-auto text-[11px] font-normal text-subtle">{r.ms.toFixed(1)} ms</span>}
          </div>
          {r.args.length > 0 && <div className="font-mono text-muted">entrada: {r.args.map(formatValue).join(', ')}</div>}
          <div className="font-mono text-muted">esperado: {formatValue(r.expected)}</div>
          {r.error ? <div className="font-mono text-danger">{r.error}</div> : <div className="font-mono">obtenido: {formatValue(r.actual)}</div>}
        </div>
      ))}
      {result.table && (
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full text-left text-[12px]">
            <thead className="bg-surface-2"><tr>{result.table.fields.map((f) => <th key={f} className="px-2 py-1.5 font-medium">{f}</th>)}</tr></thead>
            <tbody>{result.table.rows.map((r, i) => <tr key={i} className="border-t border-border">{result.table!.fields.map((f) => <td key={f} className="px-2 py-1 font-mono">{r[f] ?? <span className="text-subtle">NULL</span>}</td>)}</tr>)}</tbody>
          </table>
        </div>
      )}
      {result.logs.length > 0 && (
        <div>
          <div className="mb-1 flex items-center gap-1 text-xs font-medium text-muted"><Terminal className="size-3.5" /> Consola</div>
          <pre className="max-h-60 overflow-auto rounded-lg bg-surface-2 p-2 font-mono text-[12px] whitespace-pre-wrap">{result.logs.join('\n')}</pre>
        </div>
      )}
    </div>
  );
}
