// Temario completo de TECH MENTOR AI. Fuente única: scripts/build-seed.mjs genera supabase/seed.sql a partir de aquí.
export const modules = [
  {
    id: 1, slug: 'fundamentos', title: 'Fundamentos de programación',
    description: 'Algoritmos, estructuras de datos, POO, SOLID, Clean Code, complejidad algorítmica, debugging y testing.',
    technologies: [
      { slug: 'programacion', name: 'Programación', topics: ['Algoritmos', 'Estructuras de datos', 'Variables y constantes', 'Tipos de datos', 'Funciones', 'Condicionales', 'Ciclos', 'Recursividad', 'Programación orientada a objetos', 'SOLID', 'Clean Code', 'Patrones de diseño', 'Complejidad algorítmica', 'Big O Notation', 'Manejo de errores', 'Debugging', 'Testing unitario e integración'] },
    ],
  },
  {
    id: 2, slug: 'html-css-js', title: 'HTML, CSS y JavaScript',
    description: 'La base de la web: semántica y accesibilidad, layout moderno con Flexbox y Grid, y JavaScript en profundidad.',
    technologies: [
      { slug: 'html', name: 'HTML', topics: ['HTML5', 'DOM', 'Semántica', 'Formularios', 'Accesibilidad', 'SEO técnico'] },
      { slug: 'css', name: 'CSS', topics: ['Flexbox', 'Grid', 'Responsive Design', 'Media Queries', 'Animaciones', 'Variables CSS', 'Arquitectura CSS'] },
      { slug: 'javascript', name: 'JavaScript', topics: ['ES6+', 'Scope', 'Closures', 'Hoisting', 'Promises', 'Async/Await', 'Event Loop', 'DOM Manipulation', 'Fetch API', 'Modules', 'Destructuring', 'Map, Filter y Reduce', 'Prototipos', 'This', 'Manejo de excepciones'] },
    ],
  },
  {
    id: 3, slug: 'frontend', title: 'Frontend Development',
    description: 'React, Vue.js y Bootstrap: componentes, estado, enrutamiento, rendimiento y arquitectura de proyectos.',
    comparisons: ['React vs Vue: diferencias y cuándo elegir cada uno'],
    technologies: [
      { slug: 'react', name: 'React', topics: ['Componentes', 'Props', 'State', 'Hooks', 'useEffect', 'useMemo', 'useCallback', 'Context API', 'React Router', 'Custom Hooks', 'Gestión de estado', 'Consumo de APIs', 'Performance', 'Arquitectura de proyectos', 'Testing'] },
      { slug: 'vue', name: 'Vue.js', topics: ['Vue 3', 'Composition API', 'Options API', 'Reactivity', 'Computed', 'Watchers', 'Props y Emits', 'Pinia', 'Vue Router', 'Lifecycle Hooks', 'Componentes reutilizables', 'Consumo de APIs', 'Arquitectura'] },
      { slug: 'bootstrap', name: 'Bootstrap', topics: ['Grid System', 'Containers', 'Breakpoints', 'Utilities', 'Components', 'Forms', 'Responsive Design', 'Personalización'] },
    ],
  },
  {
    id: 4, slug: 'backend', title: 'Backend Development',
    description: 'PHP, Python y C#/.NET: APIs REST, autenticación, seguridad y acceso a datos.',
    comparisons: ['PHP vs Python vs C#: casos de uso'],
    technologies: [
      { slug: 'php', name: 'PHP', topics: ['Sintaxis', 'Funciones', 'POO', 'Namespaces', 'Composer', 'APIs REST', 'Autenticación', 'Manejo de sesiones', 'Seguridad', 'Conexión con bases de datos'] },
      { slug: 'python', name: 'Python', topics: ['Sintaxis', 'POO', 'Decoradores', 'Generadores', 'List Comprehensions', 'Tipado', 'Excepciones', 'Virtual Environments', 'Pip', 'APIs', 'FastAPI', 'Flask', 'Automatización', 'Integración con IA'] },
      { slug: 'csharp', name: 'C#', topics: ['.NET', 'Clases e interfaces', 'POO', 'LINQ', 'Async/Await', 'Dependency Injection', 'ASP.NET Core', 'APIs REST', 'Entity Framework', 'Middleware'] },
    ],
  },
  {
    id: 5, slug: 'bases-de-datos', title: 'Bases de datos y SQL',
    description: 'SQL desde consultas básicas hasta window functions, transacciones, índices y optimización en MySQL y PostgreSQL.',
    comparisons: ['MySQL vs PostgreSQL con ejemplos reales'],
    technologies: [
      { slug: 'sql', name: 'SQL', topics: ['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'JOIN', 'GROUP BY', 'HAVING', 'ORDER BY', 'Subqueries', 'CTE', 'Window Functions', 'Índices', 'Transacciones', 'Stored Procedures', 'Triggers', 'Normalización', 'ACID', 'Optimización de consultas'] },
      { slug: 'mysql', name: 'MySQL', topics: ['Arquitectura', 'Motores de almacenamiento', 'Índices', 'Relaciones', 'Constraints', 'Transacciones', 'EXPLAIN', 'Optimización'] },
      { slug: 'postgresql', name: 'PostgreSQL', topics: ['Arquitectura', 'JSONB', 'Indexación', 'CTE', 'Views', 'Functions', 'Triggers', 'Transacciones', 'Concurrencia', 'EXPLAIN ANALYZE', 'Optimización'] },
    ],
  },
  {
    id: 6, slug: 'supabase', title: 'Supabase',
    description: 'Arquitectura de aplicaciones con Supabase: Auth, PostgreSQL, Storage, Realtime, Edge Functions y Row Level Security.',
    technologies: [
      { slug: 'supabase', name: 'Supabase', topics: ['Arquitectura', 'PostgreSQL', 'Authentication', 'Database', 'Storage', 'Realtime', 'Edge Functions', 'Row Level Security', 'Policies', 'Triggers', 'Relaciones', 'API REST', 'Seguridad', 'Integración con React y Vue', 'Arquitectura de aplicaciones con Supabase'] },
    ],
  },
  {
    id: 7, slug: 'aws-cloud', title: 'AWS y Cloud Computing',
    description: 'Conceptos cloud y servicios clave de AWS: cómputo, almacenamiento, redes, seguridad, despliegue, escalabilidad y costos.',
    comparisons: ['AWS vs Supabase: cuándo usar cada uno'],
    technologies: [
      { slug: 'aws', name: 'AWS', topics: ['Conceptos de Cloud Computing', 'IaaS, PaaS y SaaS', 'Regiones y Availability Zones', 'IAM', 'EC2', 'S3', 'RDS', 'Lambda', 'API Gateway', 'CloudFront', 'Route 53', 'VPC', 'Security Groups', 'CloudWatch', 'Deployment', 'Escalabilidad', 'Alta disponibilidad', 'Seguridad', 'Costos', 'Arquitecturas cloud'] },
    ],
  },
  {
    id: 8, slug: 'herramientas', title: 'Git, GitHub y herramientas',
    description: 'Control de versiones, colaboración en GitHub, CI/CD, VS Code, npm y Vite.',
    technologies: [
      { slug: 'git', name: 'Git', topics: ['init', 'clone', 'add', 'commit', 'push', 'pull', 'fetch', 'merge', 'rebase', 'cherry-pick', 'reset', 'revert', 'stash', 'Resolución de conflictos'] },
      { slug: 'github', name: 'GitHub', topics: ['Repositories', 'Branches', 'Pull Requests', 'Issues', 'Code Reviews', 'Actions', 'CI/CD', 'Protección de ramas', 'Releases'] },
      { slug: 'vscode', name: 'VS Code', topics: ['Extensiones', 'Debugger', 'Terminal', 'Workspace', 'Configuración', 'Integración Git', 'Productividad'] },
      { slug: 'npm', name: 'npm', topics: ['package.json', 'package-lock.json', 'Dependencies', 'DevDependencies', 'Scripts', 'Versionado', 'Instalación y gestión de paquetes'] },
      { slug: 'vite', name: 'Vite', topics: ['Arquitectura', 'Dev Server', 'Build', 'HMR', 'Variables de entorno', 'Configuración', 'Plugins', 'Optimización'] },
    ],
  },
  {
    id: 9, slug: 'inteligencia-artificial', title: 'Inteligencia Artificial',
    description: 'Fundamentos de ML y deep learning hasta LLM, embeddings, RAG, evaluación, costos y seguridad de aplicaciones con IA.',
    technologies: [
      { slug: 'ia', name: 'IA y LLM', topics: ['Machine Learning', 'Deep Learning', 'Redes neuronales', 'Transformers', 'LLM', 'Tokens', 'Embeddings', 'Vector Databases', 'RAG', 'Fine-tuning', 'Prompt Engineering', 'Context Windows', 'Function Calling', 'Structured Outputs', 'Multimodal AI', 'Evaluación de modelos', 'Costos y latencia', 'Seguridad de aplicaciones con IA'] },
    ],
  },
  {
    id: 10, slug: 'integracion-llm', title: 'Integración de LLM',
    description: 'Construir aplicaciones reales con OpenAI, Anthropic y modelos locales: streaming, memoria, tool calling, MCP, RAG y costos.',
    technologies: [
      { slug: 'llm-apps', name: 'Aplicaciones con LLM', topics: ['OpenAI API', 'Anthropic API', 'Modelos locales', 'Ollama', 'Qwen', 'Streaming', 'Conversational Memory', 'System Prompts', 'Tool Calling', 'MCP', 'Structured Responses', 'RAG', 'Gestión de contexto', 'Gestión de costos', 'Manejo de errores', 'Arquitectura de aplicaciones con LLM'] },
    ],
  },
  {
    id: 11, slug: 'agentes', title: 'Agentes y desarrollo agéntico', priority: true,
    description: 'Prioridad especial. Arquitectura de agentes: planificación, herramientas, memoria, reflexión, orquestación multiagente, guardrails, observabilidad y evaluación.',
    technologies: [
      { slug: 'agentes', name: 'Agentes de IA', topics: ['Qué es un agente de IA', 'Diferencia entre chatbot y agente', 'Agentic Workflows', 'Autonomous Agents', 'Multi-Agent Systems', 'Planning', 'Reasoning', 'Tool Use', 'Memory', 'Reflection', 'Orchestration', 'Agent Loops', 'Context Engineering', 'MCP', 'Function Calling', 'Human in the Loop', 'Guardrails', 'Observability', 'Evaluación de agentes', 'Seguridad de agentes'] },
      { slug: 'agent-tools', name: 'Herramientas y ecosistemas', topics: ['Claude Code', 'OpenAI API', 'Anthropic API', 'LangChain', 'LangGraph', 'CrewAI', 'AutoGen', 'MCP', 'Ollama'] },
      { slug: 'agent-labs', name: 'Laboratorios de agentes', topics: ['Agente que consulta información', 'Agente que utiliza herramientas', 'Agente que lee y modifica archivos', 'Agente que interactúa con APIs', 'Agente que ejecuta flujos de trabajo', 'Coordinación de múltiples agentes', 'Agente con memoria', 'Agente que valida sus resultados'] },
    ],
  },
  {
    id: 12, slug: 'arquitectura', title: 'Arquitectura de software',
    description: 'Estilos arquitectónicos, DDD, APIs, mensajería, caching, escalabilidad, observabilidad y System Design para entrevistas.',
    technologies: [
      { slug: 'arquitectura', name: 'Arquitectura', topics: ['Arquitectura monolítica', 'Microservicios', 'Serverless', 'MVC', 'Clean Architecture', 'Hexagonal Architecture', 'Domain Driven Design', 'REST', 'GraphQL', 'WebSockets', 'Event Driven Architecture', 'Message Queues', 'Caching', 'Escalabilidad', 'Seguridad', 'Observabilidad', 'Diseño de sistemas', 'Database Design', 'API Design'] },
      { slug: 'system-design', name: 'System Design', topics: ['Acortador de URLs', 'Sistema de chat en tiempo real', 'Feed de noticias', 'Rate limiter', 'Sistema de notificaciones', 'Plataforma de e-commerce', 'Servicio de búsqueda', 'Plataforma RAG multiusuario'] },
    ],
  },
];

export const levels = [
  { level: 1, name: 'Fundamentos', description: 'Entiende qué es y para qué sirve; reconoce la sintaxis y los conceptos básicos.',
    criteria: ['Define el concepto con sus propias palabras, sin recitar', 'Explica qué problema resuelve', 'Lee y explica un ejemplo de código sencillo'], min_assessments: 2, min_competencies: 1, min_average: 70 },
  { level: 2, name: 'Junior', description: 'Lo usa correctamente en casos típicos con algo de guía.',
    criteria: ['Escribe código funcional para un caso típico', 'Identifica errores frecuentes', 'Responde preguntas junior de entrevista con precisión'], min_assessments: 3, min_competencies: 2, min_average: 75 },
  { level: 3, name: 'Mid-Level', description: 'Trabaja de forma autónoma, entiende el funcionamiento interno y depura problemas.',
    criteria: ['Explica cómo funciona internamente', 'Resuelve un ejercicio no trivial sin ayuda', 'Depura un fallo real y justifica la corrección', 'Aplica buenas prácticas y las justifica'], min_assessments: 4, min_competencies: 3, min_average: 75 },
  { level: 4, name: 'Senior', description: 'Toma decisiones de diseño, evalúa trade-offs y optimiza rendimiento y seguridad.',
    criteria: ['Compara alternativas con trade-offs concretos', 'Diseña una solución mantenible y segura', 'Optimiza y mide rendimiento', 'Defiende decisiones bajo preguntas de seguimiento'], min_assessments: 4, min_competencies: 4, min_average: 80 },
  { level: 5, name: 'Expert / Architecture', description: 'Diseña sistemas completos, anticipa fallos a escala y enseña a otros.',
    criteria: ['Diseña la arquitectura de un sistema completo con requisitos no funcionales', 'Anticipa modos de fallo, escalabilidad y costos', 'Resuelve un reto profesional bajo presión de entrevista', 'Explica el tema con claridad a otra persona'], min_assessments: 5, min_competencies: 5, min_average: 85 },
];

export const projects = [
  { id: 1, title: 'API REST con Python y PostgreSQL', stack: ['Python', 'FastAPI', 'PostgreSQL'], summary: 'API de gestión de tareas con autenticación JWT, migraciones, validación y pruebas.', requirements: ['CRUD de tareas y etiquetas', 'Autenticación con JWT', 'Paginación y filtros', 'Migraciones versionadas', 'Pruebas con pytest y base de datos de prueba'], interview_questions: ['¿Cómo evitas el problema N+1 en tu API?', '¿Cómo versionarías esta API sin romper clientes?', '¿Dónde validas los datos y por qué?'] },
  { id: 2, title: 'Aplicación Full Stack con React, Vite y Supabase', stack: ['React', 'TypeScript', 'Vite', 'Supabase'], summary: 'Gestor de hábitos multiusuario con Auth, RLS, Realtime y Storage.', requirements: ['Registro e inicio de sesión', 'Políticas RLS por usuario', 'Actualizaciones en tiempo real', 'Subida de avatar a Storage', 'Pruebas de componentes'], interview_questions: ['¿Qué pasa si olvidas habilitar RLS en una tabla?', '¿Cómo manejas el estado de servidor en React?', '¿Por qué la anon key puede estar en el frontend y la service role no?'] },
  { id: 3, title: 'Aplicación con Vue.js y Bootstrap', stack: ['Vue 3', 'Pinia', 'Vue Router', 'Bootstrap'], summary: 'Catálogo de productos con carrito, filtros y diseño responsive.', requirements: ['Composition API y Pinia', 'Rutas con guards', 'Grid responsive con Bootstrap', 'Formularios validados', 'Consumo de API externa'], interview_questions: ['¿Cuándo usarías computed y cuándo watch?', '¿Cómo personalizas Bootstrap sin pelear con sus estilos?', '¿Options API o Composition API para un proyecto nuevo?'] },
  { id: 4, title: 'Backend con PHP y MySQL', stack: ['PHP', 'Composer', 'MySQL'], summary: 'API de reservas con sesiones seguras, PDO y consultas preparadas.', requirements: ['Estructura con namespaces y autoload de Composer', 'Autenticación con sesiones y contraseñas hasheadas', 'PDO con consultas preparadas', 'Transacciones para reservas', 'Índices y EXPLAIN'], interview_questions: ['¿Cómo previenes SQL injection en PHP?', '¿Qué motor de MySQL usarías y por qué?', '¿Cómo evitas una doble reserva concurrente?'] },
  { id: 5, title: 'API con C# y ASP.NET Core', stack: ['C#', 'ASP.NET Core', 'Entity Framework'], summary: 'API de inventario con inyección de dependencias, middleware y EF Core.', requirements: ['Controladores o Minimal APIs', 'Inyección de dependencias', 'Middleware de errores y logging', 'EF Core con migraciones', 'Pruebas de integración'], interview_questions: ['Explica los ciclos de vida Singleton, Scoped y Transient', '¿Cuándo usar async/await en un controlador?', '¿Qué problemas puede causar el lazy loading de EF?'] },
  { id: 6, title: 'Aplicación desplegada en AWS', stack: ['AWS', 'S3', 'CloudFront', 'Lambda', 'API Gateway', 'RDS'], summary: 'Despliegue de una SPA y su API serverless con CDN, base de datos gestionada y monitoreo.', requirements: ['SPA en S3 + CloudFront', 'API con Lambda + API Gateway', 'RDS en subred privada de una VPC', 'IAM con mínimo privilegio', 'Alarmas en CloudWatch y estimación de costos'], interview_questions: ['¿Por qué RDS en subred privada?', '¿Cómo reduces los cold starts de Lambda?', '¿Qué cambia entre alta disponibilidad y escalabilidad?'] },
  { id: 7, title: 'Aplicación con integración de Anthropic u OpenAI', stack: ['TypeScript', 'Anthropic API', 'OpenAI API'], summary: 'Asistente de revisión de código con streaming, salidas estructuradas y control de costos.', requirements: ['Clave API solo en el servidor', 'Streaming de respuestas', 'Salidas estructuradas validadas', 'Manejo de errores y reintentos', 'Registro de tokens y costos'], interview_questions: ['¿Por qué nunca expones la API key en el frontend?', '¿Cómo validas una salida estructurada?', '¿Cómo reduces costos sin perder calidad?'] },
  { id: 8, title: 'Sistema RAG con embeddings', stack: ['Python o TypeScript', 'pgvector', 'Embeddings', 'LLM'], summary: 'Búsqueda y preguntas sobre documentación técnica propia con citas a la fuente.', requirements: ['Ingesta y chunking de documentos', 'Embeddings en pgvector', 'Búsqueda híbrida', 'Respuestas con citas', 'Conjunto de evaluación de recuperación'], interview_questions: ['¿Cómo eliges el tamaño de chunk?', '¿Cómo mides si la recuperación funciona?', '¿RAG o fine-tuning para este caso?'] },
  { id: 9, title: 'Agente autónomo que utiliza herramientas', stack: ['TypeScript', 'Anthropic API', 'Tool use'], summary: 'Agente que investiga un repositorio, lee y modifica archivos dentro de un directorio permitido y valida con pruebas.', requirements: ['Bucle agéntico con herramientas tipadas', 'Validación de entradas de herramientas', 'Sandbox de rutas', 'Aprobación humana para acciones destructivas', 'Trazas y límites de iteraciones'], interview_questions: ['¿Qué diferencia hay entre un workflow y un agente?', '¿Cómo evitas que el agente escape del directorio permitido?', '¿Cómo evalúas a un agente?'] },
  { id: 10, title: 'Sistema multiagente con orquestación', stack: ['TypeScript o Python', 'LangGraph u orquestación propia', 'MCP'], summary: 'Orquestador que reparte investigación entre agentes especializados y un revisor que valida el resultado.', requirements: ['Orquestador y agentes especializados', 'Estado compartido y memoria', 'Herramientas vía MCP', 'Agente revisor con criterios explícitos', 'Observabilidad y costos por agente'], interview_questions: ['¿Cuándo un sistema multiagente es peor que un solo agente?', '¿Cómo compartes contexto sin saturarlo?', '¿Qué guardrails pondrías?'] },
];
