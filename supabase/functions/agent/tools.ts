// Herramientas del agente. Todas usan el cliente de Supabase con el JWT del usuario,
// así que Row Level Security limita cada lectura y escritura a sus propios datos.
import type { SupabaseClient } from '@supabase/supabase-js';
import type { ToolHandler } from './loop.ts';
import type { JSONSchema } from './providers/types.ts';

type Ctx = { db: SupabaseClient; userId: string; conversationId: string; mode: string; interviewId?: string | null };

const str = (description: string): JSONSchema => ({ type: 'string', description });
const COMPETENCIES = ['conceptual', 'practical', 'coding', 'problem_solving', 'architecture', 'explanation', 'pressure'];

// deno-lint-ignore no-explicit-any
function check(res: { data: unknown; error: { message: string } | null }): any {
  if (res.error) throw new Error(res.error.message);
  return res.data;
}

async function techId(db: SupabaseClient, slug: string): Promise<number> {
  const row = check(await db.from('technologies').select('id').eq('slug', slug).maybeSingle());
  if (!row) throw new Error(`Tecnología desconocida "${slug}". Usa get_curriculum para ver los slugs válidos.`);
  return row.id;
}

async function topicId(db: SupabaseClient, technologyId: number, slug?: unknown): Promise<number | null> {
  if (!slug) return null;
  const row = check(await db.from('topics').select('id').eq('technology_id', technologyId).eq('slug', String(slug)).maybeSingle());
  if (!row) throw new Error(`Tema desconocido "${slug}" en esa tecnología. Usa get_curriculum con technology_slug.`);
  return row.id;
}

export function buildTools(ctx: Ctx): ToolHandler[] {
  const { db, userId } = ctx;
  const tools: ToolHandler[] = [
    {
      spec: {
        name: 'get_curriculum',
        description: 'Consulta el temario oficial. Sin argumentos: módulos y tecnologías con sus slugs. Con technology_slug: los temas de esa tecnología (slug, título) con el estado del alumno en cada uno. Úsala antes de registrar evaluaciones para obtener slugs válidos.',
        parameters: { type: 'object', properties: { technology_slug: str('Slug de la tecnología, p. ej. "javascript"') }, additionalProperties: false },
      },
      async run(input) {
        if (input.technology_slug) {
          const tech = check(await db.from('technologies').select('id, name, slug, modules(title)').eq('slug', String(input.technology_slug)).maybeSingle());
          if (!tech) throw new Error('Tecnología desconocida');
          const topics = check(await db.from('topics').select('id, slug, title').eq('technology_id', tech.id).order('sort_order'));
          const progress = check(await db.from('topic_progress').select('topic_id, status').in('topic_id', topics.map((t: { id: number }) => t.id)));
          const status = new Map(progress.map((p: { topic_id: number; status: string }) => [p.topic_id, p.status]));
          return {
            summary: `Consultó los temas de ${tech.name}`,
            content: { technology: tech.slug, name: tech.name, topics: topics.map((t: { id: number; slug: string; title: string }) => ({ slug: t.slug, title: t.title, status: status.get(t.id) ?? 'not_started' })) },
          };
        }
        const mods = check(await db.from('modules').select('id, slug, title, priority, comparisons, technologies(slug, name)').order('id'));
        return { summary: 'Consultó el temario completo', content: mods };
      },
    },
    {
      spec: {
        name: 'get_learner_state',
        description: 'Recupera el estado actualizado del alumno: dominio por tecnología, niveles aprobados, evaluaciones recientes, errores abiertos y plan activo. Úsala si necesitas datos más recientes que el contexto inicial.',
        parameters: { type: 'object', properties: { technology_slug: str('Opcional: limitar a una tecnología') }, additionalProperties: false },
      },
      async run(input) {
        let tid: number | null = null;
        if (input.technology_slug) tid = await techId(db, String(input.technology_slug));
        let a = db.from('assessments').select('created_at, kind, competency, level, score, question, evidence, technologies(slug), topics(slug)').order('created_at', { ascending: false }).limit(15);
        if (tid) a = a.eq('technology_id', tid);
        let m = db.from('v_technology_mastery').select('mastery, assessments_count, technologies(slug, name)');
        if (tid) m = m.eq('technology_id', tid);
        let l = db.from('v_level_status').select('level, n, average, competencies, approved, technologies(slug)');
        if (tid) l = l.eq('technology_id', tid);
        const [assess, mastery, levels, mistakes] = await Promise.all([
          a, m, l,
          db.from('mistakes').select('id, description, correction, occurrences, technologies(slug)').eq('resolved', false).order('occurrences', { ascending: false }).limit(15),
        ]);
        return {
          summary: 'Revisó tu progreso actualizado',
          content: { mastery: check(mastery), levels: check(levels), recent_assessments: check(assess), open_mistakes: check(mistakes) },
        };
      },
    },
    {
      spec: {
        name: 'record_assessment',
        description: 'Registra la calificación (0-100) de UNA respuesta o ejercicio del alumno con evidencia concreta. Solo después de que el alumno haya respondido. No califiques definiciones memorizadas sin comprensión: si solo recitó, la nota de "conceptual" no debe superar 50. Las notas alimentan el dominio y los niveles.',
        parameters: {
          type: 'object',
          properties: {
            technology_slug: str('Slug de la tecnología evaluada'),
            topic_slug: str('Slug del tema (opcional pero recomendado)'),
            kind: { type: 'string', enum: ['diagnostic', 'lesson_check', 'exercise', 'interview', 'project'] },
            competency: { type: 'string', enum: COMPETENCIES, description: 'Qué capacidad se evaluó' },
            level: { type: 'integer', minimum: 1, maximum: 5, description: 'Nivel al que apuntaba la pregunta (1 Fundamentos … 5 Expert)' },
            score: { type: 'integer', minimum: 0, maximum: 100 },
            question: str('La pregunta o ejercicio planteado, resumido'),
            evidence: str('Qué demostró y qué faltó, en concreto. Justifica la nota.'),
          },
          required: ['technology_slug', 'kind', 'competency', 'level', 'score', 'question', 'evidence'],
          additionalProperties: false,
        },
      },
      async run(input) {
        const tid = await techId(db, String(input.technology_slug));
        const tpid = await topicId(db, tid, input.topic_slug);
        check(await db.from('assessments').insert({
          user_id: userId, technology_id: tid, topic_id: tpid, conversation_id: ctx.conversationId,
          kind: input.kind, competency: input.competency, level: input.level, score: input.score,
          question: input.question, evidence: input.evidence,
        }));
        if (tpid) {
          const existing = check(await db.from('topic_progress').select('status').eq('topic_id', tpid).maybeSingle());
          if (!existing || existing.status !== 'completed') {
            const status = (input.score as number) < 60 ? 'needs_review' : 'in_progress';
            check(await db.from('topic_progress').upsert({ user_id: userId, topic_id: tpid, status, updated_at: new Date().toISOString() }));
          }
        }
        return { summary: `Registró una evaluación: ${input.score}/100 en ${input.technology_slug}${input.topic_slug ? ` · ${input.topic_slug}` : ''}`, content: 'Evaluación registrada.' };
      },
    },
    {
      spec: {
        name: 'update_topic_status',
        description: 'Cambia el estado de un tema. Solo se puede marcar "completed" si existe al menos una evaluación del alumno en ese tema con nota >= 75 (el sistema lo verifica).',
        parameters: {
          type: 'object',
          properties: { technology_slug: str('Slug de la tecnología'), topic_slug: str('Slug del tema'), status: { type: 'string', enum: ['in_progress', 'needs_review', 'completed'] } },
          required: ['technology_slug', 'topic_slug', 'status'],
          additionalProperties: false,
        },
      },
      async run(input) {
        const tid = await techId(db, String(input.technology_slug));
        const tpid = (await topicId(db, tid, input.topic_slug))!;
        if (input.status === 'completed') {
          const best = check(await db.from('assessments').select('score').eq('topic_id', tpid).gte('score', 75).limit(1));
          if (!best.length) throw new Error('No se puede completar: el alumno aún no tiene una evaluación >= 75 en este tema. Evalúalo primero.');
        }
        check(await db.from('topic_progress').upsert({ user_id: userId, topic_id: tpid, status: input.status, updated_at: new Date().toISOString() }));
        return { summary: `Marcó ${input.topic_slug} como ${input.status}`, content: 'Estado actualizado.' };
      },
    },
    {
      spec: {
        name: 'record_mistake',
        description: 'Registra un error conceptual o técnico del alumno para darle seguimiento. Si el mismo error ya existe, incrementa sus ocurrencias.',
        parameters: {
          type: 'object',
          properties: { technology_slug: str('Slug de la tecnología'), topic_slug: str('Slug del tema (opcional)'), description: str('El error, en una frase'), correction: str('La explicación correcta') },
          required: ['description', 'correction'],
          additionalProperties: false,
        },
      },
      async run(input) {
        const tid = input.technology_slug ? await techId(db, String(input.technology_slug)) : null;
        const tpid = tid ? await topicId(db, tid, input.topic_slug) : null;
        const prev = check(await db.from('mistakes').select('id, occurrences').eq('resolved', false).ilike('description', String(input.description)).maybeSingle());
        if (prev) {
          check(await db.from('mistakes').update({ occurrences: prev.occurrences + 1, last_seen_at: new Date().toISOString(), correction: input.correction }).eq('id', prev.id));
          return { summary: `Error repetido (${prev.occurrences + 1}ª vez): ${input.description}`, content: { id: prev.id, occurrences: prev.occurrences + 1 } };
        }
        const row = check(await db.from('mistakes').insert({ user_id: userId, technology_id: tid, topic_id: tpid, description: input.description, correction: input.correction }).select('id').single());
        return { summary: `Registró un error a corregir: ${input.description}`, content: { id: row.id } };
      },
    },
    {
      spec: {
        name: 'resolve_mistake',
        description: 'Marca como superado un error registrado, solo cuando el alumno ha demostrado que ya lo corrigió.',
        parameters: { type: 'object', properties: { mistake_id: str('id del error (de get_learner_state o del contexto)') }, required: ['mistake_id'], additionalProperties: false },
      },
      async run(input) {
        const rows = check(await db.from('mistakes').update({ resolved: true }).eq('id', String(input.mistake_id)).select('description'));
        if (!rows.length) throw new Error('Error no encontrado');
        return { summary: `Superó un error: ${rows[0].description}`, content: 'Marcado como resuelto.' };
      },
    },
    {
      spec: {
        name: 'save_note',
        description: 'Guarda contenido en la Knowledge Base del alumno: concepto, nota, fragmento de código, FAQ, error corregido o término del glosario. Úsala para consolidar lo aprendido, no para cada mensaje.',
        parameters: {
          type: 'object',
          properties: {
            kind: { type: 'string', enum: ['concept', 'note', 'snippet', 'faq', 'corrected_error', 'glossary'] },
            title: str('Título breve'),
            content: str('Contenido en Markdown'),
            technology_slug: str('Slug de la tecnología (opcional)'),
            tags: { type: 'array', items: { type: 'string' } },
          },
          required: ['kind', 'title', 'content'],
          additionalProperties: false,
        },
      },
      async run(input) {
        const tid = input.technology_slug ? await techId(db, String(input.technology_slug)) : null;
        check(await db.from('notes').insert({ user_id: userId, kind: input.kind, title: input.title, content: input.content, technology_id: tid, tags: input.tags ?? [], source: 'agent' }));
        return { summary: `Guardó en la Knowledge Base: ${input.title}`, content: 'Nota guardada.' };
      },
    },
    {
      spec: {
        name: 'update_learning_plan',
        description: 'Crea o reemplaza el plan de formación personalizado del alumno (el anterior queda archivado). Hazlo al terminar el diagnóstico o cuando la evidencia cambie las prioridades. Ordena los pasos por prioridad.',
        parameters: {
          type: 'object',
          properties: {
            summary: str('Resumen del diagnóstico y la estrategia (Markdown)'),
            items: {
              type: 'array',
              items: {
                type: 'object',
                properties: { title: str('Paso concreto'), rationale: str('Por qué va en este orden'), technology_slug: str('Slug de tecnología'), topic_slug: str('Slug del tema (opcional)') },
                required: ['title', 'rationale'],
                additionalProperties: false,
              },
            },
          },
          required: ['summary', 'items'],
          additionalProperties: false,
        },
      },
      async run(input) {
        const items = input.items as { title: string; rationale: string; technology_slug?: string; topic_slug?: string }[];
        if (!items.length) throw new Error('El plan necesita al menos un paso');
        const resolved = [];
        for (const it of items) {
          const tid = it.technology_slug ? await techId(db, it.technology_slug) : null;
          const tpid = tid && it.topic_slug ? await topicId(db, tid, it.topic_slug) : null;
          resolved.push({ ...it, tid, tpid });
        }
        check(await db.from('learning_plans').update({ active: false }).eq('active', true));
        const plan = check(await db.from('learning_plans').insert({ user_id: userId, summary: input.summary, active: true }).select('id').single());
        check(await db.from('plan_items').insert(resolved.map((it, i) => ({
          plan_id: plan.id, user_id: userId, position: i + 1, title: it.title, rationale: it.rationale, technology_id: it.tid, topic_id: it.tpid,
        }))));
        return { summary: `Actualizó tu plan de formación (${items.length} pasos)`, content: { plan_id: plan.id } };
      },
    },
    {
      spec: {
        name: 'update_plan_item',
        description: 'Cambia el estado de un paso del plan activo por su posición.',
        parameters: { type: 'object', properties: { position: { type: 'integer', minimum: 1 }, status: { type: 'string', enum: ['pending', 'in_progress', 'done'] } }, required: ['position', 'status'], additionalProperties: false },
      },
      async run(input) {
        const plan = check(await db.from('learning_plans').select('id').eq('active', true).maybeSingle());
        if (!plan) throw new Error('No hay plan activo');
        const rows = check(await db.from('plan_items').update({ status: input.status }).eq('plan_id', plan.id).eq('position', input.position).select('title'));
        if (!rows.length) throw new Error('Paso no encontrado');
        return { summary: `Paso ${input.position} del plan: ${input.status}`, content: 'Actualizado.' };
      },
    },
    {
      spec: {
        name: 'create_exercise',
        description: 'Crea un ejercicio práctico que aparecerá en el Coding Lab del alumno. Para javascript/typescript/python incluye tests {"function": nombre, "cases": [{"args": [...], "expected": valor}]} (las tuplas de Python se comparan como listas). Para sql incluye tests {"setup": "create table...; insert...", "ordered": bool, "expected": [{columna: valor}]} (PostgreSQL; los números y fechas se comparan como texto). Para php/csharp no hay ejecución: omite tests y el alumno pedirá revisión. Verifica mentalmente que los casos esperados sean correctos.',
        parameters: {
          type: 'object',
          properties: {
            technology_slug: str('Slug de la tecnología'),
            topic_slug: str('Slug del tema (opcional)'),
            title: str('Título'),
            difficulty: { type: 'integer', minimum: 1, maximum: 5 },
            language: { type: 'string', enum: ['javascript', 'typescript', 'python', 'sql', 'php', 'csharp'] },
            instructions: str('Enunciado en Markdown'),
            starter_code: str('Código inicial'),
            tests_json: str('Casos de prueba como JSON (ver descripción). Opcional para php/csharp.'),
          },
          required: ['technology_slug', 'title', 'difficulty', 'language', 'instructions', 'starter_code'],
          additionalProperties: false,
        },
      },
      async run(input) {
        const tid = await techId(db, String(input.technology_slug));
        const tpid = await topicId(db, tid, input.topic_slug);
        let tests: unknown = null;
        if (input.tests_json) {
          try {
            tests = JSON.parse(String(input.tests_json));
          } catch {
            throw new Error('tests_json no es JSON válido');
          }
          const t = tests as Record<string, unknown>;
          if (input.language === 'sql') {
            if (typeof t.setup !== 'string' || !Array.isArray(t.expected)) throw new Error('Tests SQL: se requiere setup (texto) y expected (array de filas)');
          } else if (typeof t.function !== 'string' || !Array.isArray(t.cases) || !t.cases.length) {
            throw new Error('Tests: se requiere function (texto) y cases (array no vacío)');
          }
        } else if (['javascript', 'typescript', 'python', 'sql'].includes(String(input.language))) {
          throw new Error('Los ejercicios ejecutables necesitan tests_json para evaluarse automáticamente');
        }
        const row = check(await db.from('exercises').insert({
          owner_id: userId, technology_id: tid, topic_id: tpid, title: input.title, difficulty: input.difficulty,
          language: input.language, instructions: input.instructions, starter_code: input.starter_code, tests,
        }).select('id').single());
        return { summary: `Creó el ejercicio «${input.title}» en el Coding Lab`, content: { exercise_id: row.id, url: `/lab/${row.id}` } };
      },
    },
    {
      spec: {
        name: 'update_profile',
        description: 'Actualiza el perfil profesional del alumno (roles objetivo y experiencia previa) con lo que él mismo te contó.',
        parameters: {
          type: 'object',
          properties: { target_roles: { type: 'array', items: { type: 'string' } }, background: str('Resumen de su experiencia') },
          additionalProperties: false,
        },
      },
      async run(input) {
        const patch: Record<string, unknown> = {};
        if (input.target_roles) patch.target_roles = input.target_roles;
        if (input.background) patch.background = input.background;
        check(await db.from('profiles').update(patch).eq('id', userId));
        return { summary: 'Actualizó tu perfil profesional', content: 'Perfil actualizado.' };
      },
    },
  ];

  if (ctx.mode === 'interview' && ctx.interviewId) {
    tools.push({
      spec: {
        name: 'finish_interview',
        description: 'Cierra la entrevista y guarda el reporte final. Llámala solo cuando la entrevista terminó (todas las preguntas respondidas o el candidato pidió terminar).',
        parameters: {
          type: 'object',
          properties: {
            score: { type: 'integer', minimum: 0, maximum: 100 },
            estimated_level: { type: 'string', enum: ['Fundamentos', 'Junior', 'Mid-Level', 'Senior', 'Expert / Architecture'] },
            correct: { type: 'array', items: { type: 'string' }, description: 'Respuestas correctas (pregunta: por qué)' },
            incorrect: { type: 'array', items: { type: 'string' }, description: 'Respuestas incorrectas o incompletas (pregunta: qué faltó)' },
            technical_errors: { type: 'array', items: { type: 'string' } },
            reasoning_quality: str('Evaluación de la calidad del razonamiento'),
            communication: str('Evaluación de la comunicación técnica'),
            recommendations: { type: 'array', items: { type: 'string' } },
            summary: str('Veredicto general en 2-4 frases'),
          },
          required: ['score', 'estimated_level', 'correct', 'incorrect', 'technical_errors', 'reasoning_quality', 'communication', 'recommendations', 'summary'],
          additionalProperties: false,
        },
      },
      async run(input) {
        check(await db.from('interviews').update({ status: 'completed', score: input.score, report: input, finished_at: new Date().toISOString() }).eq('id', ctx.interviewId!));
        return { summary: `Cerró la entrevista con ${input.score}/100`, content: 'Reporte guardado.' };
      },
    });
  }
  return tools;
}
