import { supabase, unwrap } from './supabase';
import { currentLevel, localDate } from './levels';
import type { Assessment, LevelStatus, Mastery, Module, Plan, Technology, Topic, TopicStatus } from './types';

export interface Catalog {
  modules: Module[];
  technologies: Technology[];
  topics: Topic[];
}

let catalogCache: Promise<Catalog> | null = null;

/** El temario es estático: se carga una vez por sesión. */
export function loadCatalog(): Promise<Catalog> {
  if (!catalogCache) {
    catalogCache = (async () => {
      const [modules, technologies, topics] = await Promise.all([
        supabase.from('modules').select('*').order('id'),
        supabase.from('technologies').select('*').order('module_id').order('sort_order'),
        supabase.from('topics').select('*').order('technology_id').order('sort_order').limit(2000),
      ]);
      return { modules: unwrap(modules), technologies: unwrap(technologies), topics: unwrap(topics) } as Catalog;
    })().catch((e) => {
      catalogCache = null;
      throw e;
    });
  }
  return catalogCache;
}

export interface TechState {
  tech: Technology;
  mastery: number | null;
  assessments: number;
  level: number;
  topicsTotal: number;
  topicsCompleted: number;
}

export interface Progress {
  catalog: Catalog;
  techStates: Map<number, TechState>;
  topicStatus: Map<number, TopicStatus>;
  levelStatus: LevelStatus[];
}

export async function loadProgress(): Promise<Progress> {
  const [catalog, mastery, levels, progress] = await Promise.all([
    loadCatalog(),
    supabase.from('v_technology_mastery').select('*'),
    supabase.from('v_level_status').select('*'),
    supabase.from('topic_progress').select('topic_id, status'),
  ]);
  const masteryRows = unwrap(mastery) as Mastery[];
  const levelRows = unwrap(levels) as LevelStatus[];
  const topicStatus = new Map((unwrap(progress) as { topic_id: number; status: TopicStatus }[]).map((p) => [p.topic_id, p.status]));
  const byTech = new Map(masteryRows.map((m) => [m.technology_id, m]));
  const techStates = new Map<number, TechState>();
  for (const t of catalog.technologies) {
    const topics = catalog.topics.filter((tp) => tp.technology_id === t.id);
    const m = byTech.get(t.id);
    techStates.set(t.id, {
      tech: t,
      mastery: m?.mastery ?? null,
      assessments: m?.assessments_count ?? 0,
      level: currentLevel(levelRows.filter((l) => l.technology_id === t.id)),
      topicsTotal: topics.length,
      topicsCompleted: topics.filter((tp) => topicStatus.get(tp.id) === 'completed').length,
    });
  }
  return { catalog, techStates, topicStatus, levelStatus: levelRows };
}

export async function loadActivePlan(): Promise<Plan | null> {
  const res = await supabase.from('learning_plans').select('id, summary, created_at, plan_items(*)').eq('active', true).maybeSingle();
  const plan = unwrap(res) as Plan | null;
  if (plan) plan.plan_items.sort((a, b) => a.position - b.position);
  return plan;
}

export async function loadAssessments(limit = 500): Promise<Assessment[]> {
  return unwrap(await supabase.from('assessments').select('*').order('created_at', { ascending: true }).limit(limit)) as Assessment[];
}

export async function loadStudyDays(): Promise<{ day: string; minutes: number }[]> {
  return unwrap(await supabase.from('study_days').select('day, minutes').order('day', { ascending: true }).limit(400)) as { day: string; minutes: number }[];
}

/** Racha: días consecutivos con estudio terminando hoy (o ayer, si hoy aún no estudia). */
export function computeStreak(days: { day: string; minutes: number }[], today: string): number {
  const set = new Set(days.filter((d) => d.minutes > 0).map((d) => d.day));
  const d = new Date(`${today}T12:00:00`);
  if (!set.has(today)) d.setDate(d.getDate() - 1);
  let streak = 0;
  for (;;) {
    const key = localDate(d);
    if (!set.has(key)) break;
    streak++;
    d.setDate(d.getDate() - 1);
  }
  return streak;
}
