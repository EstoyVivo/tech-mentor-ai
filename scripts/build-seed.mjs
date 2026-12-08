// Genera la migración del catálogo (supabase/migrations/20261208000002_catalog.sql) a partir del temario y los ejercicios. Uso: node scripts/build-seed.mjs
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { modules, levels, projects } from './curriculum.mjs';
import { exercises } from './exercises.mjs';

export const slugify = (s) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/[+#]/g, (c) => (c === '+' ? 'plus' : 'sharp'))
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const q = (v) => (v === null || v === undefined ? 'null' : `'${String(v).replace(/'/g, "''")}'`);
const arr = (a) => `array[${a.map(q).join(',')}]::text[]`;

const out = ['-- GENERADO por scripts/build-seed.mjs. No editar a mano.'];

for (const l of levels) {
  out.push(`insert into public.levels (level, name, description, criteria, min_assessments, min_competencies, min_average) values (${l.level}, ${q(l.name)}, ${q(l.description)}, ${arr(l.criteria)}, ${l.min_assessments}, ${l.min_competencies}, ${l.min_average}) on conflict (level) do update set name = excluded.name, description = excluded.description, criteria = excluded.criteria, min_assessments = excluded.min_assessments, min_competencies = excluded.min_competencies, min_average = excluded.min_average;`);
}

const topicKeys = new Set();
for (const m of modules) {
  out.push(`insert into public.modules (id, slug, title, description, priority, comparisons) values (${m.id}, ${q(m.slug)}, ${q(m.title)}, ${q(m.description)}, ${m.priority ? 'true' : 'false'}, ${arr(m.comparisons ?? [])}) on conflict (id) do update set slug = excluded.slug, title = excluded.title, description = excluded.description, priority = excluded.priority, comparisons = excluded.comparisons;`);
  m.technologies.forEach((t, ti) => {
    out.push(`insert into public.technologies (module_id, slug, name, sort_order) values (${m.id}, ${q(t.slug)}, ${q(t.name)}, ${ti}) on conflict (slug) do update set module_id = excluded.module_id, name = excluded.name, sort_order = excluded.sort_order;`);
    t.topics.forEach((title, i) => {
      const slug = slugify(title);
      const key = `${t.slug}/${slug}`;
      if (topicKeys.has(key)) throw new Error(`Tema duplicado: ${key}`);
      topicKeys.add(key);
      out.push(`insert into public.topics (technology_id, slug, title, sort_order) select id, ${q(slug)}, ${q(title)}, ${i} from public.technologies where slug = ${q(t.slug)} on conflict (technology_id, slug) do update set title = excluded.title, sort_order = excluded.sort_order;`);
    });
  });
}

for (const p of projects) {
  out.push(`insert into public.projects (id, title, stack, summary, requirements, interview_questions) values (${p.id}, ${q(p.title)}, ${arr(p.stack)}, ${q(p.summary)}, ${arr(p.requirements)}, ${arr(p.interview_questions)}) on conflict (id) do update set title = excluded.title, stack = excluded.stack, summary = excluded.summary, requirements = excluded.requirements, interview_questions = excluded.interview_questions;`);
}

for (const e of exercises) {
  if (!topicKeys.has(`${e.tech}/${e.topic}`)) throw new Error(`Ejercicio ${e.slug}: tema inexistente ${e.tech}/${e.topic}`);
  const tests = { ...e.tests, ...(e.forbid ? { forbid: e.forbid } : {}) };
  out.push(`insert into public.exercises (slug, technology_id, topic_id, title, difficulty, language, instructions, starter_code, tests)
select ${q(e.slug)}, t.id, tp.id, ${q(e.title)}, ${e.difficulty}, ${q(e.language)}, ${q(e.instructions)}, ${q(e.starter)}, ${q(JSON.stringify(tests))}::jsonb
from public.technologies t join public.topics tp on tp.technology_id = t.id and tp.slug = ${q(e.topic)} where t.slug = ${q(e.tech)}
on conflict (slug) do update set technology_id = excluded.technology_id, topic_id = excluded.topic_id, title = excluded.title, difficulty = excluded.difficulty, language = excluded.language, instructions = excluded.instructions, starter_code = excluded.starter_code, tests = excluded.tests;`);
}

out.push('');
const here = path.dirname(fileURLToPath(import.meta.url));
writeFileSync(path.join(here, '..', 'supabase', 'migrations', '20261208000002_catalog.sql'), out.join('\n'));
console.log(`catalog migration: ${modules.length} módulos, ${topicKeys.size} temas, ${projects.length} proyectos, ${exercises.length} ejercicios`);
