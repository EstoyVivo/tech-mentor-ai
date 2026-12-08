// Recupera el contexto de aprendizaje del alumno antes de cada turno: así una conversación nueva
// continúa su formación en lugar de reiniciarla.
import type { SupabaseClient } from '@supabase/supabase-js';
import { MODE_PROMPTS, ROLE_LABELS } from './prompts.ts';

type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

const LEVEL_NAMES = ['—', 'Fundamentos', 'Junior', 'Mid-Level', 'Senior', 'Expert / Architecture'];

/** Nivel actual = el nivel aprobado más alto de forma consecutiva desde el 1. */
export function currentLevel(levels: { level: number; approved: boolean }[]): number {
  const approved = new Set(levels.filter((l) => l.approved).map((l) => l.level));
  let lvl = 0;
  while (approved.has(lvl + 1)) lvl++;
  return lvl;
}

export async function buildLearnerContext(
  db: SupabaseClient,
  opts: { mode: string; interview?: Row | null; topicHint?: string | null; localDate: string },
): Promise<string> {
  const [profile, prefs, techs, mastery, levels, mistakes, plan, recent, progress, attempts] = await Promise.all([
    db.from('profiles').select('display_name, target_roles, background').maybeSingle(),
    db.from('preferences').select('explanation_style, daily_goal_minutes').maybeSingle(),
    db.from('technologies').select('id, slug, name, modules(id, title)').order('module_id').order('sort_order'),
    db.from('v_technology_mastery').select('technology_id, mastery, assessments_count'),
    db.from('v_level_status').select('technology_id, level, approved'),
    db.from('mistakes').select('id, description, occurrences, technologies(slug)').eq('resolved', false).order('occurrences', { ascending: false }).limit(8),
    db.from('learning_plans').select('summary, created_at, plan_items(position, title, status, technologies(slug), topics(slug))').eq('active', true).maybeSingle(),
    db.from('assessments').select('created_at, score, competency, level, question, technologies(slug), topics(slug)').order('created_at', { ascending: false }).limit(6),
    db.from('topic_progress').select('status, updated_at, topics(slug, title, technologies(slug))').neq('status', 'completed').order('updated_at', { ascending: false }).limit(8),
    db.from('exercise_attempts').select('created_at, passed, total, exercises(title)').order('created_at', { ascending: false }).limit(4),
  ]);

  const p: Row = profile.data ?? {};
  const lines: string[] = [];
  lines.push(`# Contexto del alumno (actualizado ${opts.localDate})`);
  lines.push(`Nombre: ${p.display_name || 'sin nombre'}. Roles objetivo: ${(p.target_roles ?? []).join(', ') || 'no definidos'}. Experiencia: ${p.background || 'no registrada'}.`);
  if (prefs.data) lines.push(`Preferencia de explicación: ${prefs.data.explanation_style}. Meta diaria: ${prefs.data.daily_goal_minutes} min.`);

  const masteryBy = new Map((mastery.data ?? []).map((m: Row) => [m.technology_id, m]));
  const levelsBy = new Map<number, { level: number; approved: boolean }[]>();
  for (const l of levels.data ?? []) {
    const arr = levelsBy.get(l.technology_id) ?? [];
    arr.push(l);
    levelsBy.set(l.technology_id, arr);
  }
  const techLines = (techs.data ?? []).map((t: Row) => {
    const m: Row | undefined = masteryBy.get(t.id);
    const lvl = currentLevel(levelsBy.get(t.id) ?? []);
    return m ? `${t.slug} (M${t.modules?.id}): dominio ${m.mastery}/100 en ${m.assessments_count} evaluaciones, nivel ${LEVEL_NAMES[lvl]}` : `${t.slug} (M${t.modules?.id}): sin evaluar`;
  });
  lines.push('\n## Tecnologías (slug: estado)', ...techLines);

  if (plan.data) {
    const items = (plan.data.plan_items ?? []).sort((a: Row, b: Row) => a.position - b.position);
    lines.push('\n## Plan de formación activo', plan.data.summary.slice(0, 1500));
    lines.push(...items.map((i: Row) => `${i.position}. [${i.status}] ${i.title}${i.technologies ? ` (${i.technologies.slug}${i.topics ? '/' + i.topics.slug : ''})` : ''}`));
  } else {
    lines.push('\n## Plan de formación: aún no existe (no ha completado el diagnóstico).');
  }

  if (progress.data?.length) {
    lines.push('\n## Temas en curso o por repasar');
    lines.push(...progress.data.map((r: Row) => `- ${r.topics?.technologies?.slug}/${r.topics?.slug} (${r.topics?.title}): ${r.status}`));
  }
  if (mistakes.data?.length) {
    lines.push('\n## Errores abiertos (id: descripción ×ocurrencias)');
    lines.push(...mistakes.data.map((m: Row) => `- ${m.id}: ${m.description} ×${m.occurrences}${m.technologies ? ` [${m.technologies.slug}]` : ''}`));
  }
  if (recent.data?.length) {
    lines.push('\n## Evaluaciones recientes');
    lines.push(...recent.data.map((a: Row) => `- ${a.created_at.slice(0, 10)} ${a.technologies?.slug}${a.topics ? '/' + a.topics.slug : ''} N${a.level} ${a.competency}: ${a.score}/100 — ${String(a.question).slice(0, 100)}`));
  }
  if (attempts.data?.length) {
    lines.push('\n## Ejercicios recientes del Coding Lab');
    lines.push(...attempts.data.map((a: Row) => `- ${a.exercises?.title ?? 'Playground'}: ${a.passed}/${a.total} tests`));
  }

  lines.push('\n' + (MODE_PROMPTS[opts.mode] ?? MODE_PROMPTS.tutor));
  if (opts.mode === 'interview' && opts.interview) {
    lines.push(`Entrevista: rol ${ROLE_LABELS[opts.interview.role_type] ?? opts.interview.role_type}, dificultad ${opts.interview.difficulty}${opts.interview.timer_minutes ? `, con cronómetro de ${opts.interview.timer_minutes} minutos` : ''}.`);
  }
  if (opts.topicHint) lines.push(`El alumno abrió esta conversación desde la Academia para estudiar: ${opts.topicHint}.`);
  return lines.join('\n');
}
