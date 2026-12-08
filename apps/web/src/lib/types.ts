export type Competency = 'conceptual' | 'practical' | 'coding' | 'problem_solving' | 'architecture' | 'explanation' | 'pressure';
export type Mode = 'tutor' | 'diagnostic' | 'interview';
export type TopicStatus = 'not_started' | 'in_progress' | 'needs_review' | 'completed';
export type Language = 'javascript' | 'typescript' | 'python' | 'sql' | 'php' | 'csharp';

export interface Module {
  id: number;
  slug: string;
  title: string;
  description: string;
  priority: boolean;
  comparisons: string[];
}
export interface Technology {
  id: number;
  module_id: number;
  slug: string;
  name: string;
  sort_order: number;
}
export interface Topic {
  id: number;
  technology_id: number;
  slug: string;
  title: string;
  sort_order: number;
}
export interface Level {
  level: number;
  name: string;
  description: string;
  criteria: string[];
  min_assessments: number;
  min_competencies: number;
  min_average: number;
}
export interface Assessment {
  id: string;
  technology_id: number;
  topic_id: number | null;
  kind: string;
  competency: Competency;
  level: number;
  score: number;
  question: string;
  evidence: string;
  created_at: string;
}
export interface Mastery {
  technology_id: number;
  mastery: number;
  assessments_count: number;
  last_assessed_at: string;
}
export interface LevelStatus {
  technology_id: number;
  level: number;
  n: number;
  average: number;
  competencies: number;
  approved: boolean;
}
export interface Conversation {
  id: string;
  mode: Mode;
  title: string;
  updated_at: string;
  created_at: string;
}
export interface ToolEvent {
  name: string;
  ok: boolean;
  summary: string;
}
export interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  tool_events: ToolEvent[];
  created_at: string;
}
export interface Exercise {
  id: string;
  slug: string | null;
  owner_id: string | null;
  technology_id: number | null;
  topic_id: number | null;
  title: string;
  difficulty: number;
  language: Language;
  instructions: string;
  starter_code: string;
  tests: ExerciseTests | null;
  created_at: string;
}
export type ExerciseTests =
  | { function: string; cases: { args: unknown[]; expected: unknown }[]; forbid?: string[] }
  | { setup: string; ordered?: boolean; expected: Record<string, unknown>[]; forbid?: string[] };

export interface Note {
  id: string;
  kind: 'concept' | 'note' | 'snippet' | 'faq' | 'corrected_error' | 'glossary';
  title: string;
  content: string;
  technology_id: number | null;
  tags: string[];
  source: 'user' | 'agent';
  created_at: string;
  updated_at: string;
}
export interface Mistake {
  id: string;
  technology_id: number | null;
  description: string;
  correction: string;
  occurrences: number;
  resolved: boolean;
  created_at: string;
  last_seen_at: string;
}
export interface Interview {
  id: string;
  conversation_id: string;
  role_type: string;
  difficulty: string;
  timer_minutes: number | null;
  status: 'in_progress' | 'completed' | 'abandoned';
  score: number | null;
  report: InterviewReport | null;
  started_at: string;
  finished_at: string | null;
}
export interface InterviewReport {
  score: number;
  estimated_level: string;
  correct: string[];
  incorrect: string[];
  technical_errors: string[];
  reasoning_quality: string;
  communication: string;
  recommendations: string[];
  summary: string;
}
export interface Plan {
  id: string;
  summary: string;
  created_at: string;
  plan_items: PlanItem[];
}
export interface PlanItem {
  id: string;
  position: number;
  title: string;
  rationale: string;
  status: 'pending' | 'in_progress' | 'done';
  technology_id: number | null;
  topic_id: number | null;
}
export interface Project {
  id: number;
  title: string;
  stack: string[];
  summary: string;
  requirements: string[];
  deliverables: string[];
  interview_questions: string[];
}
