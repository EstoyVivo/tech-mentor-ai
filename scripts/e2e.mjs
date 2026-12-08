// Prueba de extremo a extremo contra un stack Supabase (local o remoto):
// registro, Edge Function del agente (streaming + herramientas), persistencia y aislamiento RLS.
// Uso: SUPABASE_URL=... SUPABASE_ANON_KEY=... node scripts/e2e.mjs
import { createClient } from '../apps/web/node_modules/@supabase/supabase-js/dist/index.mjs';

const url = process.env.SUPABASE_URL;
const anon = process.env.SUPABASE_ANON_KEY;
if (!url || !anon) throw new Error('Faltan SUPABASE_URL / SUPABASE_ANON_KEY');

let failures = 0;
const ok = (cond, msg) => {
  console.log(`${cond ? '✓' : '✗'} ${msg}`);
  if (!cond) failures++;
};

async function newUser(tag) {
  const c = createClient(url, anon, { auth: { persistSession: false } });
  const email = `e2e-${tag}-${Date.now()}@example.com`;
  const { data, error } = await c.auth.signUp({ email, password: 'e2e-password-123', options: { data: { display_name: `E2E ${tag}` } } });
  if (error) throw error;
  return { c, user: data.user, token: data.session.access_token };
}

async function callAgent(token, body) {
  const res = await fetch(`${url}/functions/v1/agent`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, apikey: anon, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) return { status: res.status, error: await res.text(), events: [] };
  const text = await res.text();
  const events = text.split('\n\n').filter((l) => l.startsWith('data: ')).map((l) => JSON.parse(l.slice(6)));
  return { status: res.status, events };
}

const a = await newUser('a');
const b = await newUser('b');

const prof = await a.c.from('profiles').select('*').single();
ok(prof.data?.display_name === 'E2E a', 'el trigger crea el perfil al registrarse');
const cat = await a.c.from('topics').select('id', { count: 'exact', head: true });
ok(cat.count === 330, `catálogo visible para usuarios autenticados (${cat.count} temas)`);
const anonCat = await createClient(url, anon).from('topics').select('id');
ok((anonCat.data ?? []).length === 0, 'el catálogo no es visible sin sesión');

const status = await fetch(`${url}/functions/v1/agent`, { headers: { Authorization: `Bearer ${a.token}`, apikey: anon } }).then((r) => r.json());
ok(status.configured === true && status.provider === 'anthropic', `estado del LLM: ${JSON.stringify(status)}`);
const unauth = await fetch(`${url}/functions/v1/agent`, { method: 'POST', body: '{}' });
ok(unauth.status === 401, 'la función rechaza peticiones sin sesión');

const r = await callAgent(a.token, { mode: 'diagnostic', message: 'El event loop procesa primero las microtareas.', local_date: '2026-12-08' });
const types = r.events.map((e) => e.type);
ok(r.status === 200, `POST al agente responde 200 ${r.error ?? ''}`);
ok(types[0] === 'meta' && types.at(-1) === 'done', `stream SSE completo: ${[...new Set(types)].join(', ')}`);
ok(types.filter((t) => t === 'text').length > 3, 'el texto llega en varios fragmentos (streaming)');
const toolEnd = r.events.find((e) => e.type === 'tool_end');
ok(toolEnd?.ok === true && toolEnd.name === 'record_assessment', `herramienta ejecutada: ${toolEnd?.summary}`);
const convId = r.events[0].conversation_id;

const msgs = await a.c.from('messages').select('role, content, tool_events').eq('conversation_id', convId).order('created_at');
ok(msgs.data?.length === 2 && msgs.data[1].role === 'assistant', 'se guardan el mensaje del usuario y la respuesta del agente');
ok(msgs.data?.[1].tool_events?.[0]?.name === 'record_assessment', 'la respuesta guarda el registro de herramientas');
const asses = await a.c.from('assessments').select('score, kind, competency, evidence');
ok(asses.data?.length === 1 && asses.data[0].score === 72, 'la evaluación quedó persistida');
const tp = await a.c.from('topic_progress').select('status');
ok(tp.data?.[0]?.status === 'in_progress', 'el tema pasa a "en curso"');
const mastery = await a.c.from('v_technology_mastery').select('*');
ok(mastery.data?.[0]?.mastery === 72, 'la vista de dominio calcula 72/100');

// Segunda vuelta: la conversación continúa con historial y contexto del alumno.
const r2 = await callAgent(a.token, { conversation_id: convId, message: 'Siguiente', local_date: '2026-12-08' });
ok(r2.events.some((e) => e.type === 'done'), 'continúa la misma conversación');
const fakeLog = await fetch('http://127.0.0.1:8787/__log').then((x) => x.json()).catch(() => null);
if (fakeLog) {
  const lastReq = fakeLog.at(-2).body; // primera llamada del segundo turno
  ok(lastReq.model === 'claude-opus-5-5', `modelo por defecto: ${lastReq.model}`);
  ok(lastReq.fallbacks === 'default' && lastReq.output_config?.effort === 'medium', 'fallbacks y effort enviados');
  ok(lastReq.system[1].text.includes('javascript (M2): dominio 72/100'), 'el contexto del alumno incluye su dominio actual');
  ok(lastReq.messages.length === 3, `el historial previo se envía (${lastReq.messages.length} mensajes)`);
  ok(lastReq.tools.length >= 11 && !lastReq.tools.some((t) => t.name === 'finish_interview'), 'herramientas por modo');
}

// Entrevista
const iv = await callAgent(a.token, { mode: 'interview', message: 'Listo', interview: { role_type: 'backend', difficulty: 'junior', timer_minutes: 30 } });
const ivRow = await a.c.from('interviews').select('*').eq('conversation_id', iv.events[0]?.conversation_id).single();
ok(ivRow.data?.role_type === 'backend' && ivRow.data?.status === 'in_progress', 'se crea la entrevista con su configuración');
const badIv = await callAgent(a.token, { mode: 'interview', message: 'x', interview: { role_type: 'hacker', difficulty: 'junior' } });
ok(badIv.status === 400, 'configuración de entrevista inválida → 400');

// Aislamiento RLS entre usuarios
const bSees = await b.c.from('assessments').select('id');
ok(bSees.data?.length === 0, 'otro usuario no ve evaluaciones ajenas');
const bMsgs = await b.c.from('messages').select('id').eq('conversation_id', convId);
ok(bMsgs.data?.length === 0, 'otro usuario no ve mensajes ajenos');
const bInsert = await b.c.from('messages').insert({ conversation_id: convId, user_id: b.user.id, role: 'user', content: 'intruso' });
ok(Boolean(bInsert.error), 'otro usuario no puede escribir en una conversación ajena');
const bForge = await b.c.from('assessments').insert({ user_id: a.user.id, technology_id: 1, kind: 'diagnostic', competency: 'conceptual', level: 1, score: 100, question: 'x', evidence: 'x' });
ok(Boolean(bForge.error), 'no se pueden crear evaluaciones a nombre de otro usuario');
const bAgent = await callAgent(b.token, { conversation_id: convId, message: 'hola' });
ok(bAgent.status === 404, 'el agente no permite continuar conversaciones ajenas');
const bExUpdate = await b.c.from('exercises').delete().not('id', 'is', null).select('id');
ok((bExUpdate.data ?? []).length === 0, 'el catálogo de ejercicios no se puede borrar');
const minute = await a.c.rpc('log_study_minute', { p_day: '2026-12-08' });
const days = await a.c.from('study_days').select('*');
ok(!minute.error && days.data?.[0]?.minutes === 1, 'se registra el tiempo de estudio');

console.log(failures ? `\n${failures} comprobaciones fallaron` : '\nTodas las comprobaciones pasaron');
process.exit(failures ? 1 : 0);
