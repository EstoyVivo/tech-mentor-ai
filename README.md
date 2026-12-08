# TECH MENTOR AI

Sistema de formación técnica y preparación de entrevistas de ingeniería de software. No es un chatbot genérico: un agente (TECH MENTOR) que evalúa, enseña con una metodología fija, registra tu progreso real y te entrevista como lo haría una empresa.

- **Frontend**: React + TypeScript + Vite + Tailwind CSS + Lucide, CodeMirror, Recharts. Modo claro/oscuro y responsive.
- **Persistencia**: Supabase (PostgreSQL, Auth, Row Level Security en todas las tablas de usuario).
- **Agente**: Supabase Edge Function `agent` (Deno) con proveedores intercambiables (Anthropic u OpenAI), streaming SSE y 12 herramientas reales que leen y escriben tu progreso.
- **Coding Lab**: el código se ejecuta en tu navegador dentro de Web Workers con límite de tiempo: JavaScript/TypeScript, Python (Pyodide) y SQL (PostgreSQL en WebAssembly con PGlite). Nunca se ejecuta en un servidor.

## Arquitectura

```
apps/web/                      Frontend (Vite)
  src/pages/                   Dashboard, Tutor, Academia, Coding Lab, Entrevistas, Progreso, Knowledge Base, Ajustes
  src/hooks/useChat.ts         Conversación con streaming
  src/lib/agent.ts             Cliente SSE de la Edge Function
  src/lib/runner/              Ejecución aislada (js/py/sql workers) y comparación de resultados
supabase/
  migrations/                  Esquema + RLS (…0001) y catálogo generado (…0002)
  functions/agent/
    index.ts                   HTTP: GET estado del LLM · POST turno con streaming
    loop.ts                    Bucle agéntico independiente del proveedor
    providers/                 types.ts (contrato), anthropic.ts, openai.ts, index.ts (selección por env)
    tools.ts                   Herramientas: temario, estado del alumno, evaluaciones, errores, notas, plan, ejercicios, perfil, reporte de entrevista
    context.ts                 Recupera el contexto de aprendizaje antes de cada turno (memoria persistente)
    prompts.ts                 Personalidad, metodología de 12 pasos, modos Tutor/Diagnóstico/Entrevista
    loop_test.ts               Pruebas del bucle con un proveedor simulado
scripts/
  curriculum.mjs, exercises.mjs  Fuente del temario (12 módulos, 330 temas), niveles, 10 proyectos y 22 ejercicios
  build-seed.mjs               Genera la migración del catálogo
  e2e.mjs                      Prueba de extremo a extremo (Auth, agente, persistencia, aislamiento RLS)
```

**Flujo de un mensaje**: el navegador envía el mensaje con el JWT del usuario → la función valida la sesión, guarda el mensaje, carga el historial (40 mensajes) y el contexto del alumno (perfil, dominio y nivel por tecnología, plan activo, temas en curso, errores abiertos, evaluaciones y ejercicios recientes) → el bucle llama al LLM en streaming; cuando el modelo pide una herramienta se valida su entrada contra el esquema y se ejecuta con el cliente de Supabase del usuario (RLS aplica) → se guarda la respuesta con el registro de herramientas.

**Agregar un proveedor o modelo**: implementa `LLMProvider` (`providers/types.ts`) y regístralo en `providers/index.ts`. Cambiar de modelo es solo una variable de entorno. **Agregar una herramienta**: añade un `ToolHandler` en `tools.ts` (esquema JSON + función `run`).

**Evaluación y niveles**: cada respuesta evaluada genera una fila en `assessments` (competencia, nivel 1-5, nota 0-100 y evidencia). El dominio por tecnología es el promedio de las 10 más recientes (`v_technology_mastery`). Un nivel se aprueba con criterios objetivos de la tabla `levels` (número mínimo de evaluaciones, de competencias distintas y promedio), calculados en `v_level_status`. Un tema solo puede marcarse como completado si existe una evaluación ≥ 75 en él.

## Requisitos

- Node.js 20+ y npm
- Una cuenta de Supabase (o Docker para Supabase local)
- Una API key de Anthropic (o de OpenAI)
- Opcional: Deno 2 para ejecutar las pruebas del agente

## Puesta en marcha (Supabase en la nube)

1. **Crea un proyecto** en [supabase.com](https://supabase.com/dashboard) y anota la *Project URL* y la clave pública (*anon* / *publishable*).
2. **Aplica el esquema y el catálogo**:
   ```bash
   npx supabase login
   npx supabase link --project-ref <tu-project-ref>
   npx supabase db push
   ```
3. **Configura el LLM** (secretos de la función, nunca en el frontend):
   ```bash
   cp supabase/functions/.env.example supabase/functions/.env
   # edita supabase/functions/.env y pon ANTHROPIC_API_KEY (o LLM_PROVIDER=openai + OPENAI_API_KEY + OPENAI_MODEL)
   npx supabase secrets set --env-file supabase/functions/.env
   ```
   Obtén la clave de Anthropic en [console.anthropic.com](https://console.anthropic.com/settings/keys). El modelo por defecto es `claude-opus-5-5` con `effort=medium`; se envía `fallbacks: "default"` para que, si el modelo declina una solicitud por política, el servidor reintente con su modelo de respaldo.
4. **Despliega la función del agente**:
   ```bash
   npx supabase functions deploy agent
   ```
5. **Configura y arranca el frontend**:
   ```bash
   cd apps/web
   cp .env.example .env.local     # VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY
   npm install
   npm run dev                    # http://127.0.0.1:5173
   ```
6. En Supabase → Authentication → URL Configuration, añade la URL de tu frontend. Si mantienes la confirmación por email activada, confirma el correo antes de iniciar sesión.

## Desarrollo local con Docker

```bash
npx supabase start                       # Postgres, Auth, API y Edge Runtime locales; aplica las migraciones
cp supabase/functions/.env.example supabase/functions/.env   # pon tu API key
npx supabase functions serve agent --env-file supabase/functions/.env
cd apps/web && cp .env.example .env.local   # URL http://127.0.0.1:54321 y la anon key que imprime `supabase start`
npm install && npm run dev
```

## Pruebas

```bash
npm run test:agent    # Deno: bucle agéntico, validación de herramientas, regla de niveles
npm run check:agent   # Deno: verificación de tipos de la función
npm run build         # TypeScript + build de producción del frontend
SUPABASE_URL=... SUPABASE_ANON_KEY=... npm run e2e   # requiere apps/web/node_modules y la función desplegada
```

`e2e.mjs` crea dos usuarios de prueba y comprueba: trigger de perfil, catálogo protegido, autenticación de la función, streaming SSE, ejecución de herramientas, persistencia de mensajes/evaluaciones/progreso, cálculo de dominio, continuidad de la conversación, creación de entrevistas y aislamiento RLS entre usuarios. Ejecútalo contra un proyecto de pruebas: genera una evaluación real con el LLM y deja usuarios `e2e-*@example.com`.

## Uso

1. Regístrate e inicia la **evaluación diagnóstica** desde el Dashboard: preguntas progresivas, una a la vez, en 13 áreas. Al terminar, el agente crea tu plan.
2. Estudia desde **AI Tutor** o desde **Academia** (cada tema abre una lección con la metodología de 12 pasos). Botones rápidos: continuar, otro ejemplo, iniciar ejercicio, evalúame. Puedes adjuntar archivos de código.
3. Practica en **Coding Lab**: los ejercicios del catálogo y los que crea tu tutor se evalúan con tests automáticos; «Revisión del tutor» envía tu código para una revisión tipo entrevista.
4. Simula entrevistas en **Entrevistas** (rol, dificultad, cronómetro opcional) y recibe el reporte final.
5. Revisa **Progreso** (dominio, evolución semanal, tiempo, comparación entre evaluaciones, áreas débiles) y tu **Knowledge Base**.

## Mantenimiento

- **Temario y ejercicios**: edita `scripts/curriculum.mjs` o `scripts/exercises.mjs`. Para una instalación nueva, regenera con `npm run catalog`. Para una base ya desplegada, copia la migración generada a un archivo nuevo con fecha posterior (las sentencias son idempotentes con `on conflict`) y aplica `supabase db push`.
- **Cambiar de modelo**: `npx supabase secrets set ANTHROPIC_MODEL=<id>` o `LLM_PROVIDER=openai`. No requiere redeploy del frontend.
- **Costos**: el prompt estable se cachea (prompt caching de Anthropic). El historial enviado se limita a 40 mensajes; el contexto del alumno es un resumen compacto.
- **Seguridad**: las claves de API solo existen como secretos de la función. La función usa el JWT del usuario (no la service role), así que RLS protege cada lectura y escritura del agente. Restringe CORS con `ALLOWED_ORIGIN` en producción.
- **Pyodide** se sirve desde la propia app (`public/pyodide`, copiado en `predev`/`prebuild`), sin CDN externo.

## Límites conocidos

- PHP y C# no se ejecutan en el navegador: el tutor revisa ese código pero no hay tests automáticos.
- El tiempo de estudio cuenta minutos con la pestaña visible y actividad reciente (sin actividad en 5 minutos no suma).
- La calidad de la enseñanza y de las calificaciones depende del modelo configurado.
