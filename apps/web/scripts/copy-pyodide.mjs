// Copia el runtime de Pyodide a public/pyodide para servirlo desde la propia app (sin CDN externo).
import { cpSync, mkdirSync, existsSync } from 'node:fs';
const src = 'node_modules/pyodide';
const dest = 'public/pyodide';
const files = ['pyodide.mjs', 'pyodide.asm.mjs', 'pyodide.asm.wasm', 'python_stdlib.zip', 'pyodide-lock.json'];
if (!existsSync(src)) throw new Error('Falta node_modules/pyodide: ejecuta npm install');
mkdirSync(dest, { recursive: true });
for (const f of files) cpSync(`${src}/${f}`, `${dest}/${f}`);
console.log('Pyodide copiado a public/pyodide');
