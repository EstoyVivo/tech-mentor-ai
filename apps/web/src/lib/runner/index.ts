import type { ExerciseTests, Language } from '../types';

export interface CaseResult {
  pass: boolean;
  args: unknown[];
  expected: unknown;
  actual?: unknown;
  error?: string;
  ms: number;
}
export interface RunResult {
  ok: boolean;
  logs: string[];
  results: CaseResult[];
  error?: string;
  table?: { fields: string[]; rows: Record<string, string | null>[] };
  timedOut?: boolean;
}

export const RUNNABLE: Language[] = ['javascript', 'typescript', 'python', 'sql'];
const TIMEOUTS: Record<string, number> = { javascript: 4000, typescript: 4000, python: 60000, sql: 30000 };

function makeWorker(language: Language): Worker {
  if (language === 'python') return new Worker(new URL('./py.worker.ts', import.meta.url), { type: 'module' });
  if (language === 'sql') return new Worker(new URL('./sql.worker.ts', import.meta.url), { type: 'module' });
  return new Worker(new URL('./js.worker.ts', import.meta.url), { type: 'module' });
}

/**
 * Ejecuta código en un Web Worker nuevo con límite de tiempo. Todo ocurre en el navegador del alumno:
 * nunca se envía código a un servidor para ejecutarlo.
 */
export function runCode(language: Language, code: string, tests?: ExerciseTests | null): Promise<RunResult> {
  if (!RUNNABLE.includes(language)) return Promise.resolve({ ok: false, logs: [], results: [], error: `La ejecución de ${language} no está disponible en el navegador. Pide al tutor que revise tu código.` });
  const forbidden = tests?.forbid?.find((f) => code.includes(f));
  if (forbidden) return Promise.resolve({ ok: false, logs: [], results: [], error: `Este ejercicio no permite usar \`${forbidden}\`.` });

  return new Promise((resolve) => {
    const worker = makeWorker(language);
    const timeout = TIMEOUTS[language];
    const timer = setTimeout(() => {
      worker.terminate();
      resolve({ ok: false, logs: [], results: [], timedOut: true, error: `Tiempo límite excedido (${timeout / 1000}s). ¿Hay un bucle infinito?` });
    }, timeout);
    worker.onmessage = (e) => {
      clearTimeout(timer);
      worker.terminate();
      resolve({ results: [], logs: [], ...e.data });
    };
    worker.onerror = (e) => {
      clearTimeout(timer);
      worker.terminate();
      resolve({ ok: false, logs: [], results: [], error: e.message || 'Error al iniciar el entorno de ejecución' });
    };
    if (language === 'sql') {
      const t = tests && 'setup' in tests ? tests : null;
      worker.postMessage({ code, setup: t?.setup, expected: t?.expected, ordered: t?.ordered });
    } else {
      const t = tests && 'function' in tests ? tests : null;
      worker.postMessage({ code, language, fn: t?.function, cases: t?.cases });
    }
  });
}
