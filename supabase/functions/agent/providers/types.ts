// Contrato común para cualquier proveedor de LLM. Agregar un proveedor = implementar LLMProvider
// y registrarlo en providers/index.ts. El resto del agente (bucle, herramientas, memoria) no cambia.

export type JSONSchema = {
  type: 'object' | 'string' | 'integer' | 'number' | 'boolean' | 'array';
  description?: string;
  properties?: Record<string, JSONSchema>;
  required?: string[];
  items?: JSONSchema;
  enum?: (string | number)[];
  minimum?: number;
  maximum?: number;
  additionalProperties?: boolean;
};

export interface ToolSpec {
  name: string;
  description: string;
  parameters: JSONSchema & { type: 'object' };
}

export interface ToolCall {
  id: string;
  name: string;
  input: unknown;
}

export type ChatMessage =
  | { role: 'user'; text: string }
  | {
      role: 'assistant';
      text: string;
      toolCalls: ToolCall[];
      /** Contenido original del proveedor, para reenviarlo sin cambios dentro del mismo turno. */
      raw?: unknown;
      rawProvider?: string;
    }
  | { role: 'tool'; results: { id: string; content: string; isError?: boolean }[] };

export interface SystemPrompt {
  /** Parte estable (personalidad, metodología, reglas): se cachea. */
  stable: string;
  /** Parte variable (contexto del alumno, modo, fecha). */
  dynamic: string;
}

export type StopReason = 'end' | 'tool_use' | 'max_tokens' | 'refusal' | 'other';

export interface TurnResult {
  text: string;
  toolCalls: ToolCall[];
  stop: StopReason;
  raw: unknown;
  model: string;
  usage?: { input_tokens?: number; output_tokens?: number };
}

export interface TurnRequest {
  system: SystemPrompt;
  messages: ChatMessage[];
  tools: ToolSpec[];
  signal?: AbortSignal;
}

export interface LLMProvider {
  readonly id: string;
  readonly model: string;
  streamTurn(req: TurnRequest, onText: (delta: string) => void): Promise<TurnResult>;
}

/** Error de configuración o del proveedor con un mensaje seguro para mostrar al usuario. */
export class ProviderError extends Error {
  constructor(message: string, readonly status = 502) {
    super(message);
  }
}
