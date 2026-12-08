// Ejecuta JavaScript del alumno dentro de un Web Worker (aislado del DOM y de la sesión).
// El hilo principal termina el worker si excede el tiempo límite.
import { transform } from 'sucrase';
import { deepEqual, formatValue } from './compare';

type Req = { code: string; language: 'javascript' | 'typescript'; fn?: string; cases?: { args: unknown[]; expected: unknown }[] };

const logs: string[] = [];
const capture = (level: string) => (...args: unknown[]) => logs.push((level === 'log' ? '' : `[${level}] `) + args.map((a) => (typeof a === 'string' ? a : formatValue(a))).join(' '));
console.log = capture('log');
console.info = capture('info');
console.warn = capture('warn');
console.error = capture('error');

// Sin acceso a red desde el código del alumno.
(self as unknown as { fetch: unknown }).fetch = () => Promise.reject(new Error('fetch está deshabilitado en el Coding Lab'));
(self as unknown as { XMLHttpRequest: unknown }).XMLHttpRequest = undefined;
(self as unknown as { importScripts: unknown }).importScripts = undefined;

self.onmessage = async (e: MessageEvent<Req>) => {
  const { code, language, fn, cases } = e.data;
  try {
    const js = language === 'typescript' ? transform(code, { transforms: ['typescript'] }).code : code;
    const factory = new Function(`"use strict";\n${js}\n;return ${fn ? `typeof ${fn} === "function" ? ${fn} : undefined` : 'undefined'};`);
    const target = factory();
    if (!fn || !cases) {
      self.postMessage({ ok: true, logs, results: [] });
      return;
    }
    if (typeof target !== 'function') throw new Error(`No se encontró la función "${fn}". No cambies su nombre.`);
    const results = [];
    for (const c of cases) {
      const start = performance.now();
      try {
        const actual = await target(...structuredClone(c.args));
        results.push({ pass: deepEqual(actual, c.expected), args: c.args, expected: c.expected, actual, ms: performance.now() - start });
      } catch (err) {
        results.push({ pass: false, args: c.args, expected: c.expected, error: err instanceof Error ? `${err.name}: ${err.message}` : String(err), ms: performance.now() - start });
      }
    }
    self.postMessage({ ok: true, logs, results });
  } catch (err) {
    self.postMessage({ ok: false, logs, error: err instanceof Error ? `${err.name}: ${err.message}` : String(err) });
  }
};
