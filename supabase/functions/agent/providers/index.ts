import { AnthropicProvider } from './anthropic.ts';
import { OpenAIProvider } from './openai.ts';
import type { LLMProvider } from './types.ts';
import { ProviderError } from './types.ts';

export interface ProviderStatus {
  provider: string;
  model: string;
  configured: boolean;
  missing?: string;
}

const env = (k: string) => Deno.env.get(k)?.trim() || undefined;

/** Lee LLM_PROVIDER (anthropic | openai) y las variables de cada proveedor. Nunca devuelve claves. */
export function providerStatus(): ProviderStatus {
  const provider = (env('LLM_PROVIDER') ?? 'anthropic').toLowerCase();
  if (provider === 'openai') {
    const model = env('OPENAI_MODEL') ?? '';
    if (!env('OPENAI_API_KEY')) return { provider, model, configured: false, missing: 'OPENAI_API_KEY' };
    if (!model) return { provider, model, configured: false, missing: 'OPENAI_MODEL' };
    return { provider, model, configured: true };
  }
  const model = env('ANTHROPIC_MODEL') ?? 'claude-opus-5-5';
  if (provider !== 'anthropic') return { provider, model: '', configured: false, missing: `LLM_PROVIDER desconocido: ${provider}` };
  if (!env('ANTHROPIC_API_KEY')) return { provider, model, configured: false, missing: 'ANTHROPIC_API_KEY' };
  return { provider, model, configured: true };
}

export function createProvider(): LLMProvider {
  const s = providerStatus();
  if (!s.configured) throw new ProviderError(`El LLM no está configurado: falta ${s.missing}. Consulta el README (sección "Configurar el LLM").`, 503);
  if (s.provider === 'openai') return new OpenAIProvider(env('OPENAI_API_KEY')!, s.model);
  const effort = (env('ANTHROPIC_EFFORT') ?? 'medium') as 'low' | 'medium' | 'high' | 'xhigh' | 'max';
  return new AnthropicProvider(env('ANTHROPIC_API_KEY')!, s.model, effort);
}
