import { memo, useState, type ReactNode } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeHighlight from 'rehype-highlight';
import { Check, Copy, FlaskConical } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';

const LAB_LANGS: Record<string, string> = { js: 'javascript', javascript: 'javascript', jsx: 'javascript', ts: 'typescript', typescript: 'typescript', py: 'python', python: 'python', sql: 'sql' };

function textOf(node: ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textOf).join('');
  if (node && typeof node === 'object' && 'props' in node) return textOf((node as { props: { children?: ReactNode } }).props.children);
  return '';
}

function CodeBlock({ children }: { children?: ReactNode }) {
  const [copied, setCopied] = useState(false);
  const navigate = useNavigate();
  const child = Array.isArray(children) ? children[0] : children;
  const className: string = (child as { props?: { className?: string } })?.props?.className ?? '';
  const lang = /language-(\w+)/.exec(className)?.[1] ?? '';
  const code = textOf(children).replace(/\n$/, '');
  const labLang = LAB_LANGS[lang];

  return (
    <div className="group not-prose my-4 overflow-hidden rounded-lg border border-border bg-surface-2">
      <div className="flex items-center justify-between border-b border-border px-3 py-1.5 text-[11px] text-muted">
        <span className="font-mono">{lang || 'código'}</span>
        <div className="flex items-center gap-1">
          {labLang && (
            <button
              onClick={() => navigate('/lab/playground', { state: { code, language: labLang } })}
              className="flex items-center gap-1 rounded px-1.5 py-0.5 hover:bg-surface hover:text-fg"
              title="Abrir y ejecutar en el Coding Lab"
            >
              <FlaskConical className="size-3.5" /> Ejecutar
            </button>
          )}
          <button
            onClick={async () => {
              await navigator.clipboard.writeText(code);
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            }}
            className="flex items-center gap-1 rounded px-1.5 py-0.5 hover:bg-surface hover:text-fg"
          >
            {copied ? <Check className="size-3.5 text-success" /> : <Copy className="size-3.5" />} {copied ? 'Copiado' : 'Copiar'}
          </button>
        </div>
      </div>
      <pre className="overflow-x-auto p-3 text-[13px] leading-relaxed">{children}</pre>
    </div>
  );
}

export const Markdown = memo(function Markdown({ content }: { content: string }) {
  return (
    <div className="prose prose-sm prose-tm max-w-none dark:prose-invert prose-headings:font-semibold prose-headings:tracking-tight prose-p:leading-relaxed prose-pre:m-0 prose-pre:bg-transparent prose-pre:p-0">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[[rehypeHighlight, { detect: false, ignoreMissing: true }]]}
        components={{
          pre: ({ children }) => <CodeBlock>{children}</CodeBlock>,
          a: ({ href, children }) =>
            href?.startsWith('/') ? (
              <Link to={href} className="font-medium">
                {children}
              </Link>
            ) : (
              <a href={href} target="_blank" rel="noreferrer">
                {children}
              </a>
            ),
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
});
