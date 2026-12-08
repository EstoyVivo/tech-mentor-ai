import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useTheme, type Theme } from '../context/ThemeContext';
import { supabase } from '../lib/supabase';
import { ROLE_OPTIONS } from '../lib/levels';
import { Button, Card, ErrorBox, PageHeader, inputClass } from '../components/ui';
import { useLLMStatus } from '../components/LLMStatusBanner';
import clsx from 'clsx';

export default function Settings() {
  const { profile, session, refreshProfile } = useAuth();
  const { theme, setTheme } = useTheme();
  const llm = useLLMStatus();
  const [name, setName] = useState('');
  const [roles, setRoles] = useState<string[]>([]);
  const [background, setBackground] = useState('');
  const [style, setStyle] = useState('balanced');
  const [goal, setGoal] = useState(60);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!profile) return;
    setName(profile.display_name);
    setRoles(profile.target_roles);
    setBackground(profile.background);
    supabase.from('preferences').select('*').maybeSingle().then(({ data }) => {
      if (data) {
        setStyle(data.explanation_style);
        setGoal(data.daily_goal_minutes);
      }
    });
  }, [profile]);

  const save = async () => {
    setSaving(true);
    setMsg(null);
    setError(null);
    const uid = session!.user.id;
    const [a, b] = await Promise.all([
      supabase.from('profiles').update({ display_name: name, target_roles: roles, background }).eq('id', uid),
      supabase.from('preferences').update({ explanation_style: style, daily_goal_minutes: goal, theme }).eq('user_id', uid),
    ]);
    setSaving(false);
    if (a.error || b.error) return setError((a.error ?? b.error)!.message);
    await refreshProfile();
    setMsg('Guardado. El tutor usará estos datos en tu próxima conversación.');
  };

  const roleLabels = ROLE_OPTIONS.map((r) => r.label);

  return (
    <div className="animate-fade-up max-w-2xl">
      <PageHeader title="Ajustes" subtitle={session?.user.email} />
      <Card className="space-y-5 p-5">
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium">Nombre</span>
          <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <div>
          <span className="mb-1.5 block text-sm font-medium">Roles objetivo</span>
          <div className="flex flex-wrap gap-1.5">
            {roleLabels.map((r) => (
              <button key={r} onClick={() => setRoles(roles.includes(r) ? roles.filter((x) => x !== r) : [...roles, r])}
                className={clsx('rounded-full border px-3 py-1 text-xs', roles.includes(r) ? 'border-accent bg-accent-soft text-accent' : 'border-border text-muted')}>{r}</button>
            ))}
          </div>
        </div>
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium">Experiencia previa</span>
          <textarea className={inputClass} rows={3} value={background} onChange={(e) => setBackground(e.target.value)} placeholder="Ej.: 1 año con React y Laravel, nunca he usado AWS…" />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium">Estilo de explicación</span>
            <select className={inputClass} value={style} onChange={(e) => setStyle(e.target.value)}>
              <option value="concise">Conciso</option>
              <option value="balanced">Equilibrado</option>
              <option value="deep">Profundo</option>
            </select>
          </label>
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium">Meta diaria (minutos)</span>
            <input className={inputClass} type="number" min={10} max={600} value={goal} onChange={(e) => setGoal(Number(e.target.value))} />
          </label>
        </div>
        <div>
          <span className="mb-1.5 block text-sm font-medium">Tema</span>
          <div className="flex gap-2">
            {(['light', 'dark', 'system'] as Theme[]).map((t) => (
              <button key={t} onClick={() => setTheme(t)} className={clsx('flex-1 rounded-lg border py-2 text-sm', theme === t ? 'border-accent bg-accent-soft text-accent' : 'border-border text-muted')}>
                {t === 'light' ? 'Claro' : t === 'dark' ? 'Oscuro' : 'Sistema'}
              </button>
            ))}
          </div>
        </div>
        {error && <ErrorBox message={error} />}
        {msg && <div className="rounded-lg bg-success/10 p-3 text-sm text-success">{msg}</div>}
        <div className="flex justify-end"><Button onClick={save} loading={saving}>Guardar cambios</Button></div>
      </Card>
      <Card className="mt-4 p-5 text-sm">
        <div className="font-medium">Modelo de lenguaje</div>
        <p className="mt-1 text-muted">
          {llm.error ? llm.error : llm.status ? (llm.status.configured ? `Conectado: ${llm.status.provider} · ${llm.status.model}` : `No configurado (falta ${llm.status.missing}).`) : 'Comprobando…'}
        </p>
        <p className="mt-2 text-xs text-subtle">Las claves de API viven solo como secretos de la Edge Function; nunca llegan al navegador.</p>
      </Card>
    </div>
  );
}
