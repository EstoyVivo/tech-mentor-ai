import { useMemo, useState } from 'react';
import clsx from 'clsx';
import { BookMarked, Bot, Library, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { useAsync } from '../hooks/useAsync';
import { loadCatalog } from '../lib/data';
import { supabase, unwrap } from '../lib/supabase';
import { Markdown } from '../components/Markdown';
import { Badge, Button, Card, EmptyState, ErrorBox, PageHeader, Spinner, inputClass } from '../components/ui';
import type { Mistake, Note } from '../lib/types';
import { useAuth } from '../context/AuthContext';

const KINDS: { value: Note['kind'] | 'all' | 'mistakes'; label: string }[] = [
  { value: 'all', label: 'Todo' },
  { value: 'concept', label: 'Conceptos' },
  { value: 'note', label: 'Notas' },
  { value: 'snippet', label: 'Fragmentos de código' },
  { value: 'faq', label: 'Preguntas frecuentes' },
  { value: 'corrected_error', label: 'Errores corregidos' },
  { value: 'glossary', label: 'Glosario' },
  { value: 'mistakes', label: 'Errores en seguimiento' },
];
const KIND_LABEL = Object.fromEntries(KINDS.map((k) => [k.value, k.label]));

type Draft = { id?: string; kind: Note['kind']; title: string; content: string; technology_id: number | null; tags: string };

export default function Knowledge() {
  const { session } = useAuth();
  const [kind, setKind] = useState<(typeof KINDS)[number]['value']>('all');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<Note | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const { data, loading, error, reload } = useAsync(async () => {
    const [catalog, notes, mistakes] = await Promise.all([
      loadCatalog(),
      supabase.from('notes').select('*').order('updated_at', { ascending: false }),
      supabase.from('mistakes').select('*').order('last_seen_at', { ascending: false }),
    ]);
    return { catalog, notes: unwrap(notes) as Note[], mistakes: unwrap(mistakes) as Mistake[] };
  }, []);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return (data?.notes ?? []).filter((n) => (kind === 'all' || n.kind === kind) && (!term || `${n.title} ${n.content} ${n.tags.join(' ')}`.toLowerCase().includes(term)));
  }, [data, kind, q]);

  if (loading) return <Spinner />;
  if (error || !data) return <ErrorBox message={error ?? 'Error'} />;
  const techName = (id: number | null) => data.catalog.technologies.find((t) => t.id === id)?.name;

  const save = async () => {
    if (!draft || !draft.title.trim() || !draft.content.trim()) return;
    setSaving(true);
    setSaveError(null);
    const row = { kind: draft.kind, title: draft.title.trim(), content: draft.content, technology_id: draft.technology_id, tags: draft.tags.split(',').map((t) => t.trim()).filter(Boolean) };
    const res = draft.id ? await supabase.from('notes').update(row).eq('id', draft.id) : await supabase.from('notes').insert({ ...row, user_id: session!.user.id });
    setSaving(false);
    if (res.error) return setSaveError(res.error.message);
    setDraft(null);
    setOpen(null);
    reload();
  };

  const remove = async (n: Note) => {
    if (!window.confirm(`¿Eliminar «${n.title}»?`)) return;
    await supabase.from('notes').delete().eq('id', n.id);
    setOpen(null);
    reload();
  };

  return (
    <div className="animate-fade-up">
      <PageHeader title="Knowledge Base" subtitle="Tu biblioteca: lo que guardas tú y lo que el tutor consolida al enseñarte."
        actions={<Button onClick={() => setDraft({ kind: 'note', title: '', content: '', technology_id: null, tags: '' })}><Plus className="size-4" /> Nueva entrada</Button>} />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative w-full max-w-xs">
          <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-subtle" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar…" className={clsx(inputClass, 'pl-9')} />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {KINDS.map((k) => (
            <button key={k.value} onClick={() => setKind(k.value)} className={clsx('rounded-full border px-3 py-1 text-xs', kind === k.value ? 'border-accent bg-accent-soft text-accent' : 'border-border text-muted hover:text-fg')}>{k.label}</button>
          ))}
        </div>
      </div>

      {kind === 'mistakes' ? (
        data.mistakes.length ? (
          <div className="grid gap-3 md:grid-cols-2">
            {data.mistakes.map((m) => (
              <Card key={m.id} className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="font-medium">{m.description}</div>
                  {m.resolved ? <Badge tone="success">Superado</Badge> : <Badge tone="danger">×{m.occurrences}</Badge>}
                </div>
                <div className="mt-2 text-[13px] text-muted"><Markdown content={m.correction} /></div>
                <div className="mt-2 text-[11px] text-subtle">{techName(m.technology_id)} · visto {new Date(m.last_seen_at).toLocaleDateString()}</div>
              </Card>
            ))}
          </div>
        ) : <Card><EmptyState icon={<BookMarked className="size-5" />} title="Sin errores registrados">El tutor registra aquí los errores conceptuales que detecta para darles seguimiento.</EmptyState></Card>
      ) : filtered.length ? (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((n) => (
            <Card key={n.id} className="cursor-pointer p-4 transition-shadow hover:shadow-float" onClick={() => setOpen(n)}>
              <div className="mb-1.5 flex items-center gap-1.5">
                <Badge tone="accent">{KIND_LABEL[n.kind]}</Badge>
                {techName(n.technology_id) && <Badge>{techName(n.technology_id)}</Badge>}
                {n.source === 'agent' && <Bot className="ml-auto size-3.5 text-subtle" aria-label="Creada por el tutor" />}
              </div>
              <div className="font-medium">{n.title}</div>
              <p className="mt-1 line-clamp-3 text-[13px] text-muted">{n.content.replace(/[#*`>_]/g, '')}</p>
            </Card>
          ))}
        </div>
      ) : (
        <Card><EmptyState icon={<Library className="size-5" />} title="Nada por aquí todavía">Crea una entrada o pide al tutor: «Guarda este concepto en mi Knowledge Base».</EmptyState></Card>
      )}

      {(open || draft) && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/30 p-0 sm:items-center sm:p-6" onClick={() => { setOpen(null); setDraft(null); }}>
          <div className="animate-fade-up flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl border border-border bg-surface shadow-float sm:rounded-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center gap-2 border-b border-border px-5 py-3">
              <div className="flex-1 truncate font-medium">{draft ? (draft.id ? 'Editar entrada' : 'Nueva entrada') : open!.title}</div>
              {open && !draft && (
                <>
                  <Button size="sm" variant="ghost" onClick={() => setDraft({ id: open.id, kind: open.kind, title: open.title, content: open.content, technology_id: open.technology_id, tags: open.tags.join(', ') })}><Pencil className="size-3.5" /></Button>
                  <Button size="sm" variant="ghost" onClick={() => remove(open)}><Trash2 className="size-3.5" /></Button>
                </>
              )}
              <button onClick={() => { setOpen(null); setDraft(null); }} aria-label="Cerrar"><X className="size-4" /></button>
            </div>
            <div className="overflow-y-auto p-5">
              {draft ? (
                <div className="space-y-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <select value={draft.kind} onChange={(e) => setDraft({ ...draft, kind: e.target.value as Note['kind'] })} className={inputClass}>
                      {KINDS.filter((k) => !['all', 'mistakes'].includes(k.value)).map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
                    </select>
                    <select value={draft.technology_id ?? ''} onChange={(e) => setDraft({ ...draft, technology_id: e.target.value ? Number(e.target.value) : null })} className={inputClass}>
                      <option value="">Sin tecnología</option>
                      {data.catalog.technologies.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                    </select>
                  </div>
                  <input value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} placeholder="Título" className={inputClass} />
                  <textarea value={draft.content} onChange={(e) => setDraft({ ...draft, content: e.target.value })} placeholder="Contenido (Markdown, admite bloques de código)" rows={12} className={clsx(inputClass, 'font-mono text-[13px]')} />
                  <input value={draft.tags} onChange={(e) => setDraft({ ...draft, tags: e.target.value })} placeholder="Etiquetas separadas por comas" className={inputClass} />
                  {saveError && <ErrorBox message={saveError} />}
                  <div className="flex justify-end gap-2">
                    <Button variant="secondary" onClick={() => setDraft(null)}>Cancelar</Button>
                    <Button onClick={save} loading={saving} disabled={!draft.title.trim() || !draft.content.trim()}>Guardar</Button>
                  </div>
                </div>
              ) : (
                <>
                  <Markdown content={open!.content} />
                  {open!.tags.length > 0 && <div className="mt-4 flex flex-wrap gap-1">{open!.tags.map((t) => <Badge key={t}>#{t}</Badge>)}</div>}
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
