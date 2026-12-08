// Ejecuta SQL en PostgreSQL compilado a WebAssembly (PGlite) dentro de un Web Worker.
// Cada ejecución crea una base en memoria nueva: el código del alumno nunca toca un servidor.
import { PGlite } from '@electric-sql/pglite';
import { sqlCell } from './compare';

type Req = { code: string; setup?: string; expected?: Record<string, unknown>[]; ordered?: boolean };

const rowKey = (r: Record<string, unknown>, cols: string[]) => JSON.stringify(cols.map((c) => sqlCell(r[c])));

self.onmessage = async (e: MessageEvent<Req>) => {
  const { code, setup, expected, ordered } = e.data;
  const db = await PGlite.create();
  try {
    if (setup) await db.exec(setup);
    const results = await db.exec(code);
    const last = results[results.length - 1];
    const rows = (last?.rows ?? []) as Record<string, unknown>[];
    const fields = last?.fields?.map((f) => f.name) ?? [];
    const table = { fields, rows: rows.slice(0, 200).map((r) => Object.fromEntries(fields.map((f) => [f, sqlCell(r[f])]))) };
    if (!expected) {
      self.postMessage({ ok: true, logs: [], results: [], table });
      return;
    }
    const cols = Object.keys(expected[0] ?? {});
    const missing = cols.filter((c) => !fields.includes(c));
    let pass: boolean;
    let detail = '';
    if (missing.length) {
      pass = false;
      detail = `Faltan columnas: ${missing.join(', ')} (revisa los alias).`;
    } else if (rows.length !== expected.length) {
      pass = false;
      detail = `Se esperaban ${expected.length} filas y la consulta devolvió ${rows.length}.`;
    } else {
      const a = rows.map((r) => rowKey(r, cols));
      const b = expected.map((r) => rowKey(r, cols));
      if (!ordered) {
        a.sort();
        b.sort();
      }
      const bad = a.findIndex((x, i) => x !== b[i]);
      pass = bad === -1;
      if (!pass) detail = `Primera diferencia en la fila ${bad + 1}${ordered ? ' (el orden importa)' : ''}.`;
    }
    self.postMessage({
      ok: true,
      logs: [],
      table,
      results: [{ pass, args: [], expected: expected.map((r) => Object.fromEntries(cols.map((c) => [c, sqlCell(r[c])]))), actual: table.rows, error: pass ? undefined : detail, ms: 0 }],
    });
  } catch (err) {
    self.postMessage({ ok: false, logs: [], error: err instanceof Error ? err.message : String(err) });
  } finally {
    await db.close();
  }
};
