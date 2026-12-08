import type { Competency, LevelStatus } from './types';

export const LEVEL_NAMES = ['Sin nivel', 'Fundamentos', 'Junior', 'Mid-Level', 'Senior', 'Expert / Architecture'];

export const COMPETENCY_LABELS: Record<Competency, string> = {
  conceptual: 'Conceptual',
  practical: 'Práctico',
  coding: 'Código',
  problem_solving: 'Resolución de problemas',
  architecture: 'Arquitectura',
  explanation: 'Explicación',
  pressure: 'Bajo presión',
};

export function masteryBand(score: number | null | undefined) {
  if (score === null || score === undefined) return { label: 'Sin evaluar', tone: 'text-subtle', bar: 'bg-border' };
  if (score < 40) return { label: 'Insuficiente', tone: 'text-danger', bar: 'bg-danger' };
  if (score < 60) return { label: 'Básico', tone: 'text-warning', bar: 'bg-warning' };
  if (score < 75) return { label: 'Intermedio', tone: 'text-accent', bar: 'bg-accent' };
  if (score < 90) return { label: 'Avanzado', tone: 'text-success', bar: 'bg-success' };
  return { label: 'Dominio sólido', tone: 'text-success', bar: 'bg-success' };
}

/** Nivel actual = el nivel aprobado más alto de forma consecutiva desde el 1 (misma regla que el agente). */
export function currentLevel(levels: Pick<LevelStatus, 'level' | 'approved'>[]): number {
  const approved = new Set(levels.filter((l) => l.approved).map((l) => l.level));
  let lvl = 0;
  while (approved.has(lvl + 1)) lvl++;
  return lvl;
}

export const ROLE_OPTIONS = [
  { value: 'frontend', label: 'Frontend Developer' },
  { value: 'backend', label: 'Backend Developer' },
  { value: 'fullstack', label: 'Full Stack Developer' },
  { value: 'software_engineer', label: 'Software Engineer' },
  { value: 'ai_engineer', label: 'AI Engineer' },
  { value: 'agentic_ai', label: 'Agentic AI Developer' },
];
export const DIFFICULTY_OPTIONS = [
  { value: 'junior', label: 'Junior' },
  { value: 'mid', label: 'Mid-Level' },
  { value: 'senior', label: 'Senior' },
];

export const localDate = (d = new Date()) => {
  const z = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
};
