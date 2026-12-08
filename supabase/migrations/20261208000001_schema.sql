-- TECH MENTOR AI: esquema principal
-- Catálogo (módulos, tecnologías, temas, ejercicios, proyectos) de solo lectura para usuarios autenticados.
-- Datos de usuario protegidos por Row Level Security: cada fila pertenece a auth.uid().

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Tipos
-- ---------------------------------------------------------------------------
create type public.competency as enum (
  'conceptual',      -- 1. Conocimiento conceptual
  'practical',       -- 2. Conocimiento práctico
  'coding',          -- 3. Capacidad para escribir código
  'problem_solving', -- 4. Resolver problemas
  'architecture',    -- 5. Diseñar arquitecturas
  'explanation',     -- 6. Explicar decisiones técnicas
  'pressure'         -- 7. Resolver bajo presión (entrevista)
);

create type public.assessment_kind as enum ('diagnostic', 'lesson_check', 'exercise', 'interview', 'project');
create type public.topic_status as enum ('not_started', 'in_progress', 'needs_review', 'completed');
create type public.conversation_mode as enum ('tutor', 'diagnostic', 'interview');
create type public.note_kind as enum ('concept', 'note', 'snippet', 'faq', 'corrected_error', 'glossary');
create type public.interview_status as enum ('in_progress', 'completed', 'abandoned');

-- ---------------------------------------------------------------------------
-- Catálogo
-- ---------------------------------------------------------------------------
create table public.modules (
  id          smallint primary key,
  slug        text not null unique,
  title       text not null,
  description text not null,
  priority    boolean not null default false,
  comparisons text[] not null default '{}'
);

create table public.technologies (
  id          smallserial primary key,
  module_id   smallint not null references public.modules(id) on delete cascade,
  slug        text not null unique,
  name        text not null,
  sort_order  smallint not null default 0
);
create index on public.technologies(module_id);

create table public.topics (
  id            serial primary key,
  technology_id smallint not null references public.technologies(id) on delete cascade,
  slug          text not null,
  title         text not null,
  sort_order    smallint not null default 0,
  unique (technology_id, slug)
);
create index on public.topics(technology_id);

-- Criterios objetivos de aprobación por nivel (1..5), comunes a todas las tecnologías.
create table public.levels (
  level        smallint primary key check (level between 1 and 5),
  name         text not null,
  description  text not null,
  criteria     text[] not null,
  min_assessments smallint not null,
  min_competencies smallint not null,
  min_average  smallint not null
);

create table public.exercises (
  id            uuid primary key default gen_random_uuid(),
  slug          text unique,
  owner_id      uuid references auth.users(id) on delete cascade, -- null = catálogo; no null = generado por el agente para ese usuario
  technology_id smallint references public.technologies(id) on delete set null,
  topic_id      int references public.topics(id) on delete set null,
  title         text not null,
  difficulty    smallint not null check (difficulty between 1 and 5),
  language      text not null check (language in ('javascript','typescript','python','sql','php','csharp')),
  instructions  text not null,
  starter_code  text not null default '',
  -- js/ts/python: {"function": "nombre", "cases": [{"args": [...], "expected": ...}]}
  -- sql: {"setup": "...", "cases": [{"name": "...", "expected": [{...}]}], "ordered": bool}
  tests         jsonb,
  created_at    timestamptz not null default now()
);
create index on public.exercises(owner_id);

create table public.projects (
  id          smallint primary key,
  title       text not null,
  stack       text[] not null,
  summary     text not null,
  requirements text[] not null,
  deliverables text[] not null default array['Requisitos','Arquitectura','Diseño de base de datos','Estructura de carpetas','Implementación','Pruebas','Seguridad','Despliegue','Documentación','Preguntas de entrevista relacionadas'],
  interview_questions text[] not null default '{}'
);

-- ---------------------------------------------------------------------------
-- Usuario
-- ---------------------------------------------------------------------------
create table public.profiles (
  id            uuid primary key references auth.users(id) on delete cascade,
  display_name  text not null default '',
  target_roles  text[] not null default '{}',
  background    text not null default '',
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create table public.preferences (
  user_id       uuid primary key references auth.users(id) on delete cascade,
  theme         text not null default 'system' check (theme in ('light','dark','system')),
  daily_goal_minutes smallint not null default 60,
  explanation_style text not null default 'balanced' check (explanation_style in ('concise','balanced','deep')),
  updated_at    timestamptz not null default now()
);

create table public.conversations (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  mode        public.conversation_mode not null default 'tutor',
  title       text not null default 'Nueva conversación',
  topic_id    int references public.topics(id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index on public.conversations(user_id, updated_at desc);

create table public.messages (
  id              uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id         uuid not null default auth.uid() references auth.users(id) on delete cascade,
  role            text not null check (role in ('user','assistant')),
  content         text not null,
  tool_events     jsonb not null default '[]',
  model           text,
  created_at      timestamptz not null default now()
);
create index on public.messages(conversation_id, created_at);

create table public.topic_progress (
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  topic_id    int not null references public.topics(id) on delete cascade,
  status      public.topic_status not null default 'in_progress',
  updated_at  timestamptz not null default now(),
  primary key (user_id, topic_id)
);

create table public.assessments (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null default auth.uid() references auth.users(id) on delete cascade,
  technology_id   smallint not null references public.technologies(id) on delete cascade,
  topic_id        int references public.topics(id) on delete set null,
  conversation_id uuid references public.conversations(id) on delete set null,
  kind            public.assessment_kind not null,
  competency      public.competency not null,
  level           smallint not null check (level between 1 and 5),
  score           smallint not null check (score between 0 and 100),
  question        text not null,
  evidence        text not null,  -- por qué se asigna la nota: qué demostró / qué faltó
  created_at      timestamptz not null default now()
);
create index on public.assessments(user_id, technology_id, created_at desc);

create table public.mistakes (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users(id) on delete cascade,
  technology_id smallint references public.technologies(id) on delete set null,
  topic_id      int references public.topics(id) on delete set null,
  description   text not null,
  correction    text not null,
  occurrences   int not null default 1,
  resolved      boolean not null default false,
  created_at    timestamptz not null default now(),
  last_seen_at  timestamptz not null default now()
);
create index on public.mistakes(user_id, resolved);

create table public.exercise_attempts (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  exercise_id uuid references public.exercises(id) on delete cascade,
  language    text not null,
  code        text not null,
  passed      int not null default 0,
  total       int not null default 0,
  result      jsonb not null default '{}',
  created_at  timestamptz not null default now()
);
create index on public.exercise_attempts(user_id, created_at desc);

create table public.interviews (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null default auth.uid() references auth.users(id) on delete cascade,
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  role_type       text not null check (role_type in ('frontend','backend','fullstack','software_engineer','ai_engineer','agentic_ai')),
  difficulty      text not null check (difficulty in ('junior','mid','senior')),
  timer_minutes   smallint,
  status          public.interview_status not null default 'in_progress',
  score           smallint check (score between 0 and 100),
  report          jsonb,
  started_at      timestamptz not null default now(),
  finished_at     timestamptz
);
create index on public.interviews(user_id, started_at desc);

create table public.notes (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind          public.note_kind not null default 'note',
  title         text not null,
  content       text not null,
  technology_id smallint references public.technologies(id) on delete set null,
  tags          text[] not null default '{}',
  source        text not null default 'user' check (source in ('user','agent')),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index on public.notes(user_id, kind);

create table public.learning_plans (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  summary     text not null,
  active      boolean not null default true,
  created_at  timestamptz not null default now()
);
create unique index one_active_plan on public.learning_plans(user_id) where active;

create table public.plan_items (
  id            uuid primary key default gen_random_uuid(),
  plan_id       uuid not null references public.learning_plans(id) on delete cascade,
  user_id       uuid not null default auth.uid() references auth.users(id) on delete cascade,
  position      smallint not null,
  technology_id smallint references public.technologies(id) on delete set null,
  topic_id      int references public.topics(id) on delete set null,
  title         text not null,
  rationale     text not null,
  status        text not null default 'pending' check (status in ('pending','in_progress','done')),
  unique (plan_id, position)
);

-- Tiempo de estudio real: el cliente suma minutos mientras la app está visible y activa.
create table public.study_days (
  user_id   uuid not null default auth.uid() references auth.users(id) on delete cascade,
  day       date not null,
  minutes   int not null default 0 check (minutes >= 0),
  primary key (user_id, day)
);

-- ---------------------------------------------------------------------------
-- Vistas (security_invoker: respetan RLS del usuario que consulta)
-- ---------------------------------------------------------------------------
create view public.v_technology_mastery with (security_invoker = true) as
with ranked as (
  select a.*, row_number() over (partition by a.user_id, a.technology_id order by a.created_at desc) as rn
  from public.assessments a
)
select user_id, technology_id,
       round(avg(score) filter (where rn <= 10))::int as mastery,
       count(*)::int as assessments_count,
       max(created_at) as last_assessed_at
from ranked
group by user_id, technology_id;

create view public.v_level_status with (security_invoker = true) as
select a.user_id, a.technology_id, a.level,
       count(*)::int as n,
       round(avg(a.score))::int as average,
       count(distinct a.competency)::int as competencies,
       (count(*) >= l.min_assessments
        and count(distinct a.competency) >= l.min_competencies
        and avg(a.score) >= l.min_average) as approved
from public.assessments a
join public.levels l on l.level = a.level
group by a.user_id, a.technology_id, a.level, l.min_assessments, l.min_competencies, l.min_average;

-- ---------------------------------------------------------------------------
-- Funciones
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1)));
  insert into public.preferences (user_id) values (new.id);
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

-- Suma 1 minuto de estudio al día actual del usuario autenticado (zona horaria del cliente).
create or replace function public.log_study_minute(p_day date) returns void
language sql security invoker set search_path = '' as $$
  insert into public.study_days (user_id, day, minutes) values (auth.uid(), p_day, 1)
  on conflict (user_id, day) do update set minutes = public.study_days.minutes + 1;
$$;

create or replace function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end $$;

create trigger profiles_touch before update on public.profiles for each row execute function public.touch_updated_at();
create trigger preferences_touch before update on public.preferences for each row execute function public.touch_updated_at();
create trigger notes_touch before update on public.notes for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.modules enable row level security;
alter table public.technologies enable row level security;
alter table public.topics enable row level security;
alter table public.levels enable row level security;
alter table public.projects enable row level security;
alter table public.exercises enable row level security;

create policy "catalog read" on public.modules for select to authenticated using (true);
create policy "catalog read" on public.technologies for select to authenticated using (true);
create policy "catalog read" on public.topics for select to authenticated using (true);
create policy "catalog read" on public.levels for select to authenticated using (true);
create policy "catalog read" on public.projects for select to authenticated using (true);

create policy "exercises read catalog or own" on public.exercises for select to authenticated
  using (owner_id is null or owner_id = (select auth.uid()));
create policy "exercises insert own" on public.exercises for insert to authenticated
  with check (owner_id = (select auth.uid()));
create policy "exercises delete own" on public.exercises for delete to authenticated
  using (owner_id = (select auth.uid()));

alter table public.profiles enable row level security;
create policy "profile own" on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy "profile update own" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

alter table public.preferences enable row level security;
create policy "prefs own" on public.preferences for select to authenticated using (user_id = (select auth.uid()));
create policy "prefs update own" on public.preferences for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Tablas con dueño: acceso total solo a las filas propias.
do $$
declare t text;
begin
  foreach t in array array['conversations','messages','topic_progress','assessments','mistakes',
                           'exercise_attempts','interviews','notes','learning_plans','plan_items','study_days']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "own rows" on public.%I for all to authenticated
                    using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
  end loop;
end $$;

-- Un mensaje solo puede colgar de una conversación propia.
create policy "messages conversation owned" on public.messages as restrictive for insert to authenticated
  with check (exists (select 1 from public.conversations c where c.id = conversation_id and c.user_id = (select auth.uid())));
create policy "interviews conversation owned" on public.interviews as restrictive for insert to authenticated
  with check (exists (select 1 from public.conversations c where c.id = conversation_id and c.user_id = (select auth.uid())));
create policy "plan items plan owned" on public.plan_items as restrictive for insert to authenticated
  with check (exists (select 1 from public.learning_plans p where p.id = plan_id and p.user_id = (select auth.uid())));

grant execute on function public.log_study_minute(date) to authenticated;
revoke execute on function public.log_study_minute(date) from anon, public;
