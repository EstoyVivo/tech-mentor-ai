// Ejecuta Python en el navegador con Pyodide 314.0.8 (CPython compilado a WebAssembly) dentro de un Web Worker.
// Servido desde public/pyodide (scripts/copy-pyodide.mjs), sin depender de un CDN externo.
const PYODIDE_URL = `${self.location.origin}${import.meta.env.BASE_URL}pyodide/`;
type Req = { code: string; fn?: string; cases?: { args: unknown[]; expected: unknown }[] };

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let pyodide: any = null;

async function load() {
  if (pyodide) return pyodide;
  const mod = await import(/* @vite-ignore */ `${PYODIDE_URL}pyodide.mjs`);
  pyodide = await mod.loadPyodide({ indexURL: PYODIDE_URL });
  return pyodide;
}

const HARNESS = `
import json, traceback, time
def __tm_run(fn_name, cases_json):
    fn = globals().get(fn_name)
    if not callable(fn):
        raise NameError(f'No se encontró la función "{fn_name}". No cambies su nombre.')
    out = []
    for case in json.loads(cases_json):
        start = time.perf_counter()
        try:
            actual = fn(*case["args"])
            out.append({"actual": json.loads(json.dumps(actual, default=list)), "ms": (time.perf_counter() - start) * 1000})
        except Exception as e:
            out.append({"error": f"{type(e).__name__}: {e}", "ms": (time.perf_counter() - start) * 1000})
    return json.dumps(out)
`;

self.onmessage = async (e: MessageEvent<Req>) => {
  const logs: string[] = [];
  try {
    const py = await load();
    py.setStdout({ batched: (s: string) => logs.push(s) });
    py.setStderr({ batched: (s: string) => logs.push(`[stderr] ${s}`) });
    // Espacio de nombres limpio en cada ejecución.
    const ns = py.globals.get('dict')();
    py.runPython(e.data.code, { globals: ns });
    if (!e.data.fn || !e.data.cases) {
      self.postMessage({ ok: true, logs, results: [] });
      return;
    }
    py.runPython(HARNESS, { globals: ns });
    const raw = ns.get('__tm_run')(e.data.fn, JSON.stringify(e.data.cases));
    const parsed = JSON.parse(raw) as { actual?: unknown; error?: string; ms: number }[];
    const { deepEqual } = await import('./compare');
    const results = parsed.map((r, i) => {
      const c = e.data.cases![i];
      return r.error !== undefined
        ? { pass: false, args: c.args, expected: c.expected, error: r.error, ms: r.ms }
        : { pass: deepEqual(r.actual, c.expected), args: c.args, expected: c.expected, actual: r.actual, ms: r.ms };
    });
    self.postMessage({ ok: true, logs, results });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    self.postMessage({ ok: false, logs, error: msg.includes('Traceback') ? msg.slice(msg.indexOf('Traceback')) : msg });
  }
};
