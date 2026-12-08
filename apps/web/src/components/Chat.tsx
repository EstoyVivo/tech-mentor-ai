import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import clsx from 'clsx';
import { ArrowUp, Bot, Check, CircleAlert, Loader2, Paperclip, Square, X } from 'lucide-react';
import { Markdown } from './Markdown';
import { TOOL_LABELS } from '../lib/agent';
import type { ChatMessage } from '../hooks/useChat';
import type { ToolEvent } from '../lib/types';

const MAX_FILE_BYTES = 200_000;
const CODE_EXT = /\.(js|jsx|ts|tsx|py|sql|php|cs|java|go|rb|rs|vue|html|css|scss|json|md|yml|yaml|sh|txt|c|cpp|h|kt|swift)$/i;

function ToolChips({ tools, live }: { tools: (ToolEvent & { running?: boolean })[]; live?: boolean }) {
  if (!tools.length) return null;
  return (
    <div className="mb-2 flex flex-wrap gap-1.5">
      {tools.map((t, i) => (
        <span key={i} className={clsx('inline-flex items-center gap-1.5 rounded-md border border-border bg-surface-2 px-2 py-1 text-[11.5px]', t.ok ? 'text-muted' : 'text-danger')}>
          {t.running ? <Loader2 className="size-3 animate-spin text-accent" /> : t.ok ? <Check className="size-3 text-success" /> : <CircleAlert className="size-3" />}
          {t.running || (live && !t.summary) ? TOOL_LABELS[t.name] ?? t.name : t.summary}
        </span>
      ))}
    </div>
  );
}

export function MessageList({ messages, emptyState }: { messages: ChatMessage[]; emptyState?: React.ReactNode }) {
  const endRef = useRef<HTMLDivElement>(null);
  const last = messages[messages.length - 1];
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [messages.length, last?.content.length, last?.liveTools?.length]);

  if (!messages.length) return <>{emptyState}</>;
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-6">
      {messages.map((m) =>
        m.role === 'user' ? (
          <div key={m.id} className="animate-fade-up flex justify-end">
            <div className="max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-md bg-accent px-4 py-2.5 text-sm text-accent-fg">{m.content}</div>
          </div>
        ) : (
          <div key={m.id} className="animate-fade-up flex gap-3">
            <div className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent">
              <Bot className="size-4" />
            </div>
            <div className="min-w-0 flex-1">
              <ToolChips tools={m.liveTools ?? m.tool_events ?? []} live={m.pending} />
              {m.content ? <Markdown content={m.content} /> : null}
              {m.pending && (
                <div className="mt-1 flex items-center gap-1 text-xs text-muted" aria-live="polite">
                  <span className="typing-dot size-1.5 rounded-full bg-accent" />
                  <span className="typing-dot size-1.5 rounded-full bg-accent" />
                  <span className="typing-dot size-1.5 rounded-full bg-accent" />
                  <span className="ml-1.5">{(m.liveTools ?? []).some((t) => t.running) ? 'Usando herramientas…' : m.content ? 'Escribiendo…' : 'Pensando…'}</span>
                </div>
              )}
              {m.notice && <div className="mt-2 text-xs text-warning">{m.notice}</div>}
            </div>
          </div>
        ),
      )}
      <div ref={endRef} />
    </div>
  );
}

export interface Attachment {
  name: string;
  content: string;
}

export function Composer({ onSend, onStop, streaming, disabled, placeholder, allowAttachments = true, quickActions }: {
  onSend: (text: string, attachments: Attachment[]) => void;
  onStop?: () => void;
  streaming: boolean;
  disabled?: boolean;
  placeholder?: string;
  allowAttachments?: boolean;
  quickActions?: { label: string; prompt: string; icon?: React.ReactNode }[];
}) {
  const [text, setText] = useState('');
  const [files, setFiles] = useState<Attachment[]>([]);
  const [fileError, setFileError] = useState<string | null>(null);
  const ref = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 240)}px`;
  }, [text]);

  const submit = () => {
    const t = text.trim();
    if ((!t && !files.length) || streaming || disabled) return;
    onSend(t || 'Analiza el archivo adjunto.', files);
    setText('');
    setFiles([]);
  };

  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      submit();
    }
  };

  const addFiles = async (list: FileList | null) => {
    setFileError(null);
    for (const f of Array.from(list ?? [])) {
      if (!CODE_EXT.test(f.name)) {
        setFileError(`${f.name}: solo archivos de texto o código.`);
        continue;
      }
      if (f.size > MAX_FILE_BYTES) {
        setFileError(`${f.name}: supera ${MAX_FILE_BYTES / 1000} KB.`);
        continue;
      }
      const content = await f.text();
      setFiles((prev) => [...prev.filter((p) => p.name !== f.name), { name: f.name, content }]);
    }
    if (fileRef.current) fileRef.current.value = '';
  };

  return (
    <div className="mx-auto w-full max-w-3xl px-4 pb-4">
      {quickActions && !streaming && (
        <div className="mb-2 flex flex-wrap gap-1.5">
          {quickActions.map((q) => (
            <button key={q.label} disabled={disabled} onClick={() => onSend(q.prompt, [])}
              className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-3 py-1 text-xs text-muted transition-colors hover:border-accent/40 hover:text-fg disabled:opacity-50">
              {q.icon} {q.label}
            </button>
          ))}
        </div>
      )}
      <div className="rounded-2xl border border-border bg-surface shadow-float focus-within:border-accent/50">
        {files.length > 0 && (
          <div className="flex flex-wrap gap-1.5 px-3 pt-3">
            {files.map((f) => (
              <span key={f.name} className="inline-flex items-center gap-1 rounded-md bg-surface-2 px-2 py-1 font-mono text-xs">
                {f.name}
                <button onClick={() => setFiles(files.filter((x) => x.name !== f.name))} aria-label={`Quitar ${f.name}`}><X className="size-3" /></button>
              </span>
            ))}
          </div>
        )}
        <textarea ref={ref} rows={1} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={onKey} disabled={disabled}
          placeholder={placeholder ?? 'Escribe tu respuesta o pregunta…  (Shift+Enter para nueva línea)'}
          className="block max-h-60 w-full resize-none bg-transparent px-4 pt-3 pb-1 text-sm placeholder:text-subtle focus:outline-none" />
        <div className="flex items-center justify-between px-2 pb-2">
          <div>
            {allowAttachments && (
              <>
                <input ref={fileRef} type="file" multiple className="hidden" onChange={(e) => addFiles(e.target.files)} />
                <button onClick={() => fileRef.current?.click()} disabled={disabled} className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs text-muted hover:bg-surface-2 hover:text-fg" title="Adjuntar código para analizar">
                  <Paperclip className="size-4" /> Adjuntar código
                </button>
              </>
            )}
          </div>
          {streaming ? (
            <button onClick={onStop} className="flex size-8 items-center justify-center rounded-lg bg-fg text-bg" aria-label="Detener">
              <Square className="size-3.5 fill-current" />
            </button>
          ) : (
            <button onClick={submit} disabled={disabled || (!text.trim() && !files.length)} className="flex size-8 items-center justify-center rounded-lg bg-accent text-accent-fg disabled:opacity-40" aria-label="Enviar">
              <ArrowUp className="size-4" />
            </button>
          )}
        </div>
      </div>
      {fileError && <div className="mt-1.5 text-xs text-danger">{fileError}</div>}
    </div>
  );
}
