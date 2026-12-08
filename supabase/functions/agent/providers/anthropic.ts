import Anthropic from '@anthropic-ai/sdk';
import type { ChatMessage, LLMProvider, StopReason, ToolCall, TurnRequest, TurnResult } from './types.ts';
import { ProviderError } from './types.ts';

type Effort = 'low' | 'medium' | 'high' | 'xhigh' | 'max';

export class AnthropicProvider implements LLMProvider {
  readonly id = 'anthropic';
  private client: Anthropic;

  constructor(apiKey: string, readonly model: string, private effort: Effort) {
    this.client = new Anthropic({ apiKey });
  }

  private toMessages(messages: ChatMessage[]): Anthropic.Beta.BetaMessageParam[] {
    const out: Anthropic.Beta.BetaMessageParam[] = [];
    for (const m of messages) {
      if (m.role === 'user') out.push({ role: 'user', content: m.text });
      else if (m.role === 'assistant') {
        if (m.rawProvider === this.id && Array.isArray(m.raw)) {
          // Reenviar el contenido sin modificar (incluye bloques de thinking y fallback).
          out.push({ role: 'assistant', content: m.raw as Anthropic.Beta.BetaContentBlockParam[] });
        } else {
          const content: Anthropic.Beta.BetaContentBlockParam[] = [];
          if (m.text) content.push({ type: 'text', text: m.text });
          for (const c of m.toolCalls) content.push({ type: 'tool_use', id: c.id, name: c.name, input: c.input as Record<string, unknown> });
          if (content.length) out.push({ role: 'assistant', content });
        }
      } else {
        out.push({
          role: 'user',
          content: m.results.map((r) => ({ type: 'tool_result' as const, tool_use_id: r.id, content: r.content, is_error: r.isError ?? false })),
        });
      }
    }
    return out;
  }

  async streamTurn(req: TurnRequest, onText: (d: string) => void): Promise<TurnResult> {
    try {
      const stream = this.client.beta.messages.stream(
        {
          model: this.model,
          max_tokens: 32000,
          betas: ['server-side-fallback-2026-07-01'],
          fallbacks: 'default',
          output_config: { effort: this.effort },
          system: [
            { type: 'text', text: req.system.stable, cache_control: { type: 'ephemeral' } },
            { type: 'text', text: req.system.dynamic },
          ],
          tools: req.tools.map((t) => ({
            name: t.name,
            description: t.description,
            input_schema: t.parameters as Anthropic.Beta.BetaTool.InputSchema,
            eager_input_streaming: true,
          })),
          messages: this.toMessages(req.messages),
        },
        { signal: req.signal },
      );
      stream.on('text', (delta) => onText(delta));
      const msg = await stream.finalMessage();

      const toolCalls: ToolCall[] = [];
      let text = '';
      for (const b of msg.content) {
        if (b.type === 'text') text += b.text;
        else if (b.type === 'tool_use') toolCalls.push({ id: b.id, name: b.name, input: b.input });
      }
      const map: Record<string, StopReason> = { end_turn: 'end', tool_use: 'tool_use', max_tokens: 'max_tokens', refusal: 'refusal' };
      return {
        text,
        toolCalls,
        stop: map[msg.stop_reason ?? ''] ?? (toolCalls.length ? 'tool_use' : 'other'),
        raw: msg.content,
        model: msg.model,
        usage: { input_tokens: msg.usage.input_tokens, output_tokens: msg.usage.output_tokens },
      };
    } catch (err) {
      if (err instanceof Anthropic.AuthenticationError) throw new ProviderError('ANTHROPIC_API_KEY inválida o revocada. Revisa los secretos de la función.', 500);
      if (err instanceof Anthropic.PermissionDeniedError) throw new ProviderError('La API key de Anthropic no tiene permiso para este modelo.', 500);
      if (err instanceof Anthropic.NotFoundError) throw new ProviderError(`Modelo de Anthropic no encontrado: ${this.model}.`, 500);
      if (err instanceof Anthropic.RateLimitError) throw new ProviderError('Límite de uso de Anthropic alcanzado. Intenta de nuevo en unos segundos.', 429);
      if (err instanceof Anthropic.BadRequestError) throw new ProviderError(`Anthropic rechazó la solicitud: ${err.message}`, 400);
      if (err instanceof Anthropic.APIError) throw new ProviderError(`Error de Anthropic (${err.status ?? 'red'}): ${err.message}`, 502);
      throw err;
    }
  }
}
