import { useCallback, useEffect, useRef, useState } from 'react';
import { sendToAgent, type LiveToolEvent } from '../lib/agent';
import { supabase } from '../lib/supabase';
import type { Message, Mode } from '../lib/types';

export interface ChatMessage extends Message {
  pending?: boolean;
  liveTools?: LiveToolEvent[];
  notice?: string;
}

interface Options {
  conversationId: string | null;
  mode: Mode;
  onConversationCreated?: (id: string, interviewId: string | null) => void;
  onTurnDone?: () => void;
}

export function useChat({ conversationId, mode, onConversationCreated, onTurnDone }: Options) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const activeConv = useRef<string | null>(conversationId);

  useEffect(() => {
    // Si el id cambió porque lo acabamos de crear en este mismo turno, no recargar (perderíamos el stream).
    if (conversationId && conversationId === activeConv.current && messages.length) return;
    activeConv.current = conversationId;
    setError(null);
    if (!conversationId) {
      setMessages([]);
      return;
    }
    setLoading(true);
    supabase
      .from('messages')
      .select('id, role, content, tool_events, created_at')
      .eq('conversation_id', conversationId)
      .order('created_at')
      .then(({ data, error: err }) => {
        if (err) setError(err.message);
        else setMessages((data ?? []) as ChatMessage[]);
        setLoading(false);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversationId]);

  const send = useCallback(
    async (text: string, extra?: { attachments?: { name: string; content: string }[]; topicHint?: string; interview?: { role_type: string; difficulty: string; timer_minutes?: number | null } }) => {
      if (streaming) return;
      setError(null);
      const now = new Date().toISOString();
      const display = text + (extra?.attachments?.length ? `\n\n${extra.attachments.map((a) => `📎 ${a.name}`).join('\n')}` : '');
      const userMsg: ChatMessage = { id: `u-${now}`, role: 'user', content: display, tool_events: [], created_at: now };
      const asstId = `a-${now}`;
      setMessages((m) => [...m, userMsg, { id: asstId, role: 'assistant', content: '', tool_events: [], created_at: now, pending: true, liveTools: [] }]);
      setStreaming(true);
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      const patch = (fn: (m: ChatMessage) => ChatMessage) => setMessages((all) => all.map((m) => (m.id === asstId ? fn(m) : m)));

      try {
        await sendToAgent({
          conversationId: activeConv.current,
          mode,
          message: text,
          attachments: extra?.attachments,
          topicHint: extra?.topicHint,
          interview: extra?.interview,
          signal: ctrl.signal,
          onEvent: (e) => {
            if (e.type === 'meta') {
              if (!activeConv.current) {
                activeConv.current = e.conversation_id;
                onConversationCreated?.(e.conversation_id, e.interview_id);
              }
            } else if (e.type === 'text') patch((m) => ({ ...m, content: m.content + e.delta }));
            else if (e.type === 'tool_start') patch((m) => ({ ...m, liveTools: [...(m.liveTools ?? []), { id: e.id, name: e.name, ok: true, summary: '', running: true }] }));
            else if (e.type === 'tool_end')
              patch((m) => ({ ...m, liveTools: (m.liveTools ?? []).map((t) => (t.id === e.id ? { ...t, ok: e.ok, summary: e.summary, running: false } : t)) }));
            else if (e.type === 'notice') patch((m) => ({ ...m, notice: e.message }));
            else if (e.type === 'error') setError(e.message);
            else if (e.type === 'done') patch((m) => ({ ...m, id: e.message_id ?? m.id, pending: false }));
          },
        });
      } catch (e) {
        if ((e as Error).name !== 'AbortError') setError((e as Error).message);
      } finally {
        patch((m) => ({ ...m, pending: false }));
        setMessages((all) => all.filter((m) => !(m.id === asstId && !m.content && !(m.liveTools ?? []).length)));
        setStreaming(false);
        abortRef.current = null;
        onTurnDone?.();
      }
    },
    [mode, streaming, onConversationCreated, onTurnDone],
  );

  const stop = () => abortRef.current?.abort();

  return { messages, loading, streaming, error, send, stop, setError };
}
