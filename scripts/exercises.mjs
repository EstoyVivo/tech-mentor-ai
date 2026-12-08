// Ejercicios del Coding Lab con casos de prueba ejecutables en el navegador.
// tech/topic usan los slugs de curriculum.mjs (el slug del tema se deriva del título).
const employeesSetup = `
create table departments (id int primary key, name text not null);
create table employees (id int primary key, name text not null, department_id int references departments(id), salary int not null, hired_at date not null, manager_id int);
insert into departments values (1,'Ingeniería'),(2,'Ventas'),(3,'Soporte'),(4,'Legal');
insert into employees values
 (1,'Ana',1,5200,'2019-03-01',null),(2,'Luis',1,4100,'2021-06-15',1),(3,'Marta',1,4800,'2020-01-10',1),
 (4,'Pedro',2,3000,'2022-02-01',null),(5,'Sofía',2,3500,'2018-11-20',4),(6,'Diego',3,2800,'2023-04-05',null),
 (7,'Lucía',3,2900,'2021-09-30',6),(8,'Raúl',null,2500,'2024-01-08',null);
`;

const ordersSetup = `
create table customers (id int primary key, name text not null, country text not null);
create table orders (id int primary key, customer_id int not null references customers(id), ordered_at date not null, total numeric(10,2) not null);
insert into customers values (1,'Acme','MX'),(2,'Globex','US'),(3,'Initech','MX'),(4,'Umbrella','ES');
insert into orders values
 (1,1,'2026-01-05',120.00),(2,1,'2026-02-10',80.00),(3,2,'2026-01-20',300.00),(4,3,'2026-03-02',50.00),
 (5,1,'2026-03-15',200.00),(6,2,'2026-03-18',90.00),(7,3,'2026-03-20',75.00);
`;

export const exercises = [
  // ---------------- JavaScript ----------------
  { slug: 'js-two-sum', tech: 'programacion', topic: 'estructuras-de-datos', title: 'Two Sum en O(n)', difficulty: 2, language: 'javascript',
    instructions: 'Implementa `twoSum(nums, target)` que devuelva los índices `[i, j]` (i < j) de los dos números que suman `target`. Hay exactamente una solución. Debe ser O(n): explica después por qué tu solución lo es.',
    starter: 'function twoSum(nums, target) {\n  // tu código\n}\n',
    tests: { function: 'twoSum', cases: [ { args: [[2, 7, 11, 15], 9], expected: [0, 1] }, { args: [[3, 2, 4], 6], expected: [1, 2] }, { args: [[3, 3], 6], expected: [0, 1] }, { args: [[-1, -2, -3, -4, -5], -8], expected: [2, 4] } ] } },
  { slug: 'js-debounce', tech: 'javascript', topic: 'closures', title: 'Closures: contador privado', difficulty: 2, language: 'javascript',
    instructions: 'Implementa `makeCounter(start)` que devuelva un objeto con `inc()`, `dec()` y `value()`. El estado debe ser privado (no accesible como propiedad). El test llama `runCounter(start, ops)`, que ya está escrito y usa tu `makeCounter`.',
    starter: 'function makeCounter(start = 0) {\n  // tu código\n}\n\n// No modificar: lo usan los tests\nfunction runCounter(start, ops) {\n  const c = makeCounter(start);\n  for (const op of ops) c[op]();\n  return [c.value(), Object.keys(c).sort().join(",")];\n}\n',
    tests: { function: 'runCounter', cases: [ { args: [0, ['inc', 'inc', 'dec']], expected: [1, 'dec,inc,value'] }, { args: [10, []], expected: [10, 'dec,inc,value'] }, { args: [5, ['dec', 'dec', 'dec']], expected: [2, 'dec,inc,value'] } ] } },
  { slug: 'js-group-by', tech: 'javascript', topic: 'map-filter-y-reduce', title: 'groupBy con reduce', difficulty: 2, language: 'javascript',
    instructions: 'Implementa `groupBy(items, key)` usando `reduce`. Devuelve un objeto cuyas claves son los valores de `item[key]` y cuyos valores son arrays con los elementos en su orden original.',
    starter: 'function groupBy(items, key) {\n  // usa reduce\n}\n',
    tests: { function: 'groupBy', cases: [ { args: [[{ t: 'a', n: 1 }, { t: 'b', n: 2 }, { t: 'a', n: 3 }], 't'], expected: { a: [{ t: 'a', n: 1 }, { t: 'a', n: 3 }], b: [{ t: 'b', n: 2 }] } }, { args: [[], 't'], expected: {} } ] } },
  { slug: 'js-flatten', tech: 'programacion', topic: 'recursividad', title: 'Aplanar arrays con recursividad', difficulty: 2, language: 'javascript',
    instructions: 'Implementa `flatten(arr)` de forma recursiva, sin usar `Array.prototype.flat`. Debe aplanar cualquier nivel de anidamiento.',
    starter: 'function flatten(arr) {\n  // sin .flat()\n}\n',
    forbid: ['.flat('],
    tests: { function: 'flatten', cases: [ { args: [[1, [2, [3, [4]], 5]]], expected: [1, 2, 3, 4, 5] }, { args: [[]], expected: [] }, { args: [[[[[]]]]], expected: [] }, { args: [[1, 2, 3]], expected: [1, 2, 3] } ] } },
  { slug: 'js-promise-all', tech: 'javascript', topic: 'promises', title: 'Implementa Promise.all', difficulty: 3, language: 'javascript',
    instructions: 'Implementa `promiseAll(values)` sin usar `Promise.all`, `allSettled`, `any` ni `race`. Debe resolver con los resultados en el orden original (aunque terminen en otro orden), aceptar valores que no son promesas y rechazar con el primer error.',
    starter: 'function promiseAll(values) {\n  return new Promise((resolve, reject) => {\n    // tu código\n  });\n}\n\n// No modificar: lo usan los tests\nconst wait = (ms, v, fail) => new Promise((res, rej) => setTimeout(() => (fail ? rej(new Error(v)) : res(v)), ms));\nasync function check(kind) {\n  if (kind === "order") return promiseAll([wait(30, "a"), wait(5, "b"), 3]);\n  if (kind === "empty") return promiseAll([]);\n  try { await promiseAll([wait(20, "ok"), wait(5, "boom", true)]); return "no rechazó"; }\n  catch (e) { return "rechazó: " + e.message; }\n}\n',
    forbid: ['Promise.all', 'Promise.allSettled', 'Promise.any', 'Promise.race'],
    tests: { function: 'check', cases: [ { args: ['order'], expected: ['a', 'b', 3] }, { args: ['empty'], expected: [] }, { args: ['error'], expected: 'rechazó: boom' } ] } },
  { slug: 'js-valid-parentheses', tech: 'programacion', topic: 'estructuras-de-datos', title: 'Paréntesis balanceados (pila)', difficulty: 2, language: 'javascript',
    instructions: 'Implementa `isBalanced(s)` que devuelva `true` si los `()[]{}` de la cadena están balanceados. Ignora cualquier otro carácter.',
    starter: 'function isBalanced(s) {\n  // tu código\n}\n',
    tests: { function: 'isBalanced', cases: [ { args: ['()[]{}'], expected: true }, { args: ['([)]'], expected: false }, { args: ['{[a+b]*(c)}'], expected: true }, { args: ['(('], expected: false }, { args: [''], expected: true }, { args: [')('], expected: false } ] } },
  { slug: 'js-binary-search', tech: 'programacion', topic: 'big-o-notation', title: 'Búsqueda binaria', difficulty: 2, language: 'javascript',
    instructions: 'Implementa `binarySearch(sorted, x)` que devuelva el índice de `x` o `-1`. Debe ser O(log n). Prepárate para explicar el invariante del bucle.',
    starter: 'function binarySearch(sorted, x) {\n  // tu código\n}\n',
    tests: { function: 'binarySearch', cases: [ { args: [[1, 3, 5, 7, 9, 11], 7], expected: 3 }, { args: [[1, 3, 5], 4], expected: -1 }, { args: [[], 1], expected: -1 }, { args: [[2], 2], expected: 0 }, { args: [[1, 2, 3, 4, 5, 6, 7, 8], 1], expected: 0 } ] } },
  { slug: 'js-lru-cache', tech: 'programacion', topic: 'estructuras-de-datos', title: 'LRU Cache', difficulty: 4, language: 'javascript',
    instructions: 'Implementa `class LRUCache` con `constructor(capacity)`, `get(key)` (devuelve el valor o -1) y `put(key, value)`, ambos O(1). Al superar la capacidad se expulsa el elemento usado hace más tiempo.',
    starter: 'class LRUCache {\n  constructor(capacity) {\n    // tu código\n  }\n  get(key) {}\n  put(key, value) {}\n}\n\n// No modificar: lo usan los tests\nfunction runLRU(capacity, ops) {\n  const c = new LRUCache(capacity);\n  return ops.map(([op, ...args]) => (op === "get" ? c.get(...args) : (c.put(...args), null)));\n}\n',
    tests: { function: 'runLRU', cases: [ { args: [2, [['put', 1, 1], ['put', 2, 2], ['get', 1], ['put', 3, 3], ['get', 2], ['put', 4, 4], ['get', 1], ['get', 3], ['get', 4]]], expected: [null, null, 1, null, -1, null, -1, 3, 4] }, { args: [1, [['put', 1, 1], ['put', 1, 5], ['get', 1]]], expected: [null, null, 5] } ] } },
  { slug: 'ts-retry', tech: 'javascript', topic: 'async-await', title: 'Reintentos con async/await (TypeScript)', difficulty: 3, language: 'typescript',
    instructions: 'Implementa `retry<T>(fn: () => Promise<T>, attempts: number): Promise<T>` que reintente `fn` hasta `attempts` veces y, si todas fallan, rechace con el último error. Tipa todo correctamente.',
    starter: 'async function retry<T>(fn: () => Promise<T>, attempts: number): Promise<T> {\n  // tu código\n  throw new Error("sin implementar");\n}\n\n// No modificar: lo usan los tests\nasync function check(failures: number, attempts: number): Promise<string> {\n  let calls = 0;\n  const fn = async () => { calls++; if (calls <= failures) throw new Error("fallo " + calls); return "ok"; };\n  try { const r = await retry(fn, attempts); return `${r} tras ${calls}`; }\n  catch (e) { return `error: ${(e as Error).message} tras ${calls}`; }\n}\n',
    tests: { function: 'check', cases: [ { args: [0, 3], expected: 'ok tras 1' }, { args: [2, 3], expected: 'ok tras 3' }, { args: [3, 3], expected: 'error: fallo 3 tras 3' } ] } },
  { slug: 'js-event-loop', tech: 'javascript', topic: 'event-loop', title: 'Orden del Event Loop', difficulty: 3, language: 'javascript',
    instructions: 'Sin ejecutar mentalmente a la ligera: escribe `predictOrder()` que devuelva el array con el orden en que se registran las letras del código de abajo. Después justifica: microtareas vs macrotareas.\n\n```js\nconst log = [];\nsetTimeout(() => log.push("A"), 0);\nPromise.resolve().then(() => log.push("B"));\nqueueMicrotask(() => log.push("C"));\nlog.push("D");\n(async () => { log.push("E"); await null; log.push("F"); })();\n```',
    starter: 'function predictOrder() {\n  return [/* "?" */];\n}\n',
    tests: { function: 'predictOrder', cases: [ { args: [], expected: ['D', 'E', 'B', 'C', 'F', 'A'] } ] } },

  // ---------------- Python ----------------
  { slug: 'py-word-frequency', tech: 'python', topic: 'sintaxis', title: 'Frecuencia de palabras', difficulty: 1, language: 'python',
    instructions: 'Implementa `top_words(text, n)` que devuelva una lista de tuplas `(palabra, frecuencia)` con las `n` palabras más frecuentes, en minúsculas, ignorando puntuación `.,;:!?`. Empates: orden alfabético.',
    starter: 'def top_words(text: str, n: int) -> list[tuple[str, int]]:\n    # tu código\n    pass\n',
    tests: { function: 'top_words', cases: [ { args: ['Hola mundo. Hola, Python; mundo hola!', 2], expected: [['hola', 3], ['mundo', 2]] }, { args: ['b a c a b', 3], expected: [['a', 2], ['b', 2], ['c', 1]] }, { args: ['', 2], expected: [] } ] } },
  { slug: 'py-decorator-cache', tech: 'python', topic: 'decoradores', title: 'Decorador de memoización', difficulty: 3, language: 'python',
    instructions: 'Escribe el decorador `memoize` (sin usar `functools.lru_cache` ni `functools.cache`) que guarde resultados por argumentos posicionales. Debe conservar `__name__` de la función decorada.',
    starter: 'import functools\n\ndef memoize(fn):\n    # tu código\n    pass\n\n# No modificar: lo usan los tests\ndef check(n):\n    calls = {"count": 0}\n\n    @memoize\n    def fib(k):\n        calls["count"] += 1\n        return k if k < 2 else fib(k - 1) + fib(k - 2)\n\n    return [fib(n), calls["count"], fib.__name__]\n',
    forbid: ['lru_cache', 'functools.cache'],
    tests: { function: 'check', cases: [ { args: [10], expected: [55, 11, 'fib'] }, { args: [30], expected: [832040, 31, 'fib'] } ] } },
  { slug: 'py-generator-chunks', tech: 'python', topic: 'generadores', title: 'Generador de lotes', difficulty: 2, language: 'python',
    instructions: 'Implementa el generador `chunks(iterable, size)` que produzca listas de tamaño `size` (la última puede ser menor). Debe funcionar con iterables infinitos, así que no conviertas la entrada a lista.',
    starter: 'from typing import Iterable, Iterator, TypeVar\nT = TypeVar("T")\n\ndef chunks(iterable: Iterable[T], size: int) -> Iterator[list[T]]:\n    # usa yield\n    pass\n\n# No modificar: lo usan los tests\ndef check(data, size, take=None):\n    import itertools, inspect\n    if take is not None:\n        return [list(itertools.islice(chunks(itertools.count(), size), take)), inspect.isgeneratorfunction(chunks)]\n    return [list(chunks(data, size)), inspect.isgeneratorfunction(chunks)]\n',
    tests: { function: 'check', cases: [ { args: [[1, 2, 3, 4, 5], 2], expected: [[[1, 2], [3, 4], [5]], true] }, { args: [[], 3], expected: [[], true] }, { args: [null, 3, 2], expected: [[[0, 1, 2], [3, 4, 5]], true] } ] } },
  { slug: 'py-comprehension', tech: 'python', topic: 'list-comprehensions', title: 'Transformaciones con comprehensions', difficulty: 1, language: 'python',
    instructions: 'Implementa `active_emails(users)` con una sola list comprehension: devuelve los emails en minúsculas de los usuarios con `active=True`, ordenados alfabéticamente.',
    starter: 'def active_emails(users: list[dict]) -> list[str]:\n    pass\n',
    tests: { function: 'active_emails', cases: [ { args: [[{ email: 'B@x.com', active: true }, { email: 'a@x.com', active: true }, { email: 'c@x.com', active: false }]], expected: ['a@x.com', 'b@x.com'] }, { args: [[]], expected: [] } ] } },
  { slug: 'py-bank-account', tech: 'python', topic: 'poo', title: 'POO y excepciones: cuenta bancaria', difficulty: 2, language: 'python',
    instructions: 'Crea `class InsufficientFunds(Exception)` y `class Account` con `deposit(amount)`, `withdraw(amount)` y la propiedad de solo lectura `balance`. Montos <= 0 lanzan `ValueError`; retirar más del saldo lanza `InsufficientFunds`.',
    starter: 'class InsufficientFunds(Exception):\n    pass\n\nclass Account:\n    def __init__(self, balance: float = 0):\n        pass\n\n# No modificar: lo usan los tests\ndef check(ops):\n    acc = Account(100)\n    out = []\n    for op, amount in ops:\n        try:\n            getattr(acc, op)(amount)\n            out.append(acc.balance)\n        except Exception as e:\n            out.append(type(e).__name__)\n    try:\n        acc.balance = 1\n        out.append("balance modificable")\n    except AttributeError:\n        out.append("solo lectura")\n    return out\n',
    tests: { function: 'check', cases: [ { args: [[['deposit', 50], ['withdraw', 30], ['withdraw', 500], ['deposit', -1]]], expected: [150, 120, 'InsufficientFunds', 'ValueError', 'solo lectura'] } ] } },
  { slug: 'py-merge-intervals', tech: 'programacion', topic: 'algoritmos', title: 'Fusionar intervalos', difficulty: 3, language: 'python',
    instructions: 'Implementa `merge(intervals)` que fusione intervalos solapados `[inicio, fin]` y los devuelva ordenados. Analiza la complejidad.',
    starter: 'def merge(intervals: list[list[int]]) -> list[list[int]]:\n    pass\n',
    tests: { function: 'merge', cases: [ { args: [[[1, 3], [2, 6], [8, 10], [15, 18]]], expected: [[1, 6], [8, 10], [15, 18]] }, { args: [[[1, 4], [4, 5]]], expected: [[1, 5]] }, { args: [[]], expected: [] }, { args: [[[5, 7], [1, 2]]], expected: [[1, 2], [5, 7]] } ] } },

  // ---------------- SQL (PostgreSQL en el navegador) ----------------
  { slug: 'sql-join-department', tech: 'sql', topic: 'join', title: 'JOIN: empleados y departamentos', difficulty: 1, language: 'sql',
    instructions: 'Devuelve `employee` y `department` de **todos** los empleados (incluido quien no tiene departamento, con `department` NULL), ordenados por `employee`.\n\nTablas: `departments(id, name)`, `employees(id, name, department_id, salary, hired_at, manager_id)`.',
    starter: 'select\n  -- tu consulta\n',
    tests: { setup: employeesSetup, ordered: true, expected: [ { employee: 'Ana', department: 'Ingeniería' }, { employee: 'Diego', department: 'Soporte' }, { employee: 'Lucía', department: 'Soporte' }, { employee: 'Luis', department: 'Ingeniería' }, { employee: 'Marta', department: 'Ingeniería' }, { employee: 'Pedro', department: 'Ventas' }, { employee: 'Raúl', department: null }, { employee: 'Sofía', department: 'Ventas' } ] } },
  { slug: 'sql-group-having', tech: 'sql', topic: 'having', title: 'GROUP BY + HAVING', difficulty: 2, language: 'sql',
    instructions: 'Devuelve `department` y `avg_salary` (redondeado a entero) de los departamentos con **más de un** empleado y salario promedio mayor a 3000, ordenado por `avg_salary` descendente.',
    starter: 'select\n',
    tests: { setup: employeesSetup, ordered: true, expected: [ { department: 'Ingeniería', avg_salary: 4700 }, { department: 'Ventas', avg_salary: 3250 } ] } },
  { slug: 'sql-window-rank', tech: 'sql', topic: 'window-functions', title: 'Window functions: el mejor pagado por departamento', difficulty: 3, language: 'sql',
    instructions: 'Usando una window function, devuelve `department`, `employee` y `salary` del empleado con mayor salario de cada departamento (ignora empleados sin departamento). Ordena por `department`.',
    starter: 'select\n',
    tests: { setup: employeesSetup, ordered: true, expected: [ { department: 'Ingeniería', employee: 'Ana', salary: 5200 }, { department: 'Soporte', employee: 'Lucía', salary: 2900 }, { department: 'Ventas', employee: 'Sofía', salary: 3500 } ] } },
  { slug: 'sql-cte-running-total', tech: 'sql', topic: 'cte', title: 'CTE: total acumulado por cliente', difficulty: 3, language: 'sql',
    instructions: 'Con una CTE y una window function devuelve `customer`, `ordered_at` y `running_total` (total acumulado de pedidos de ese cliente por fecha). Solo clientes de `MX`. Ordena por `customer`, `ordered_at`.\n\nTablas: `customers(id, name, country)`, `orders(id, customer_id, ordered_at, total)`.',
    starter: 'with\n',
    tests: { setup: ordersSetup, ordered: true, expected: [ { customer: 'Acme', ordered_at: '2026-01-05', running_total: '120.00' }, { customer: 'Acme', ordered_at: '2026-02-10', running_total: '200.00' }, { customer: 'Acme', ordered_at: '2026-03-15', running_total: '400.00' }, { customer: 'Initech', ordered_at: '2026-03-02', running_total: '50.00' }, { customer: 'Initech', ordered_at: '2026-03-20', running_total: '125.00' } ] } },
  { slug: 'sql-no-orders', tech: 'sql', topic: 'subqueries', title: 'Subconsulta: clientes sin pedidos', difficulty: 2, language: 'sql',
    instructions: 'Devuelve `name` de los clientes que no tienen pedidos, usando `NOT EXISTS`. Explica por qué `NOT IN` puede fallar con NULL.',
    starter: 'select\n',
    tests: { setup: ordersSetup, ordered: false, expected: [ { name: 'Umbrella' } ] } },
  { slug: 'sql-self-join-manager', tech: 'sql', topic: 'join', title: 'Self JOIN: empleado y su jefe', difficulty: 2, language: 'sql',
    instructions: 'Devuelve `employee` y `manager` de los empleados que tienen jefe, ordenados por `employee`.',
    starter: 'select\n',
    tests: { setup: employeesSetup, ordered: true, expected: [ { employee: 'Lucía', manager: 'Diego' }, { employee: 'Luis', manager: 'Ana' }, { employee: 'Marta', manager: 'Ana' }, { employee: 'Sofía', manager: 'Pedro' } ] } },
];
