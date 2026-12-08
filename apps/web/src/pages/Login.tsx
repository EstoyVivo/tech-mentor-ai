import { useState, type FormEvent } from 'react';
import { supabase, supabaseConfigured } from '../lib/supabase';
import { Button, ErrorBox, inputClass } from '../components/ui';
import { Bot, Code2, MessagesSquare, LineChart } from 'lucide-react';

export default function Login() {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setInfo(null);
    if (mode === 'signin') {
      const { error: err } = await supabase.auth.signInWithPassword({ email, password });
      if (err) setError(err.message === 'Invalid login credentials' ? 'Email o contraseña incorrectos.' : err.message);
    } else {
      const { data, error: err } = await supabase.auth.signUp({ email, password, options: { data: { display_name: name } } });
      if (err) setError(err.message);
      else if (!data.session) setInfo('Te enviamos un correo para confirmar tu cuenta. Después inicia sesión.');
    }
    setLoading(false);
  };

  return (
    <div className="grid min-h-full lg:grid-cols-2">
      <div className="hidden flex-col justify-between border-r border-border bg-surface p-10 lg:flex">
        <div className="flex items-center gap-2.5">
          <div className="flex size-8 items-center justify-center rounded-lg bg-accent text-sm font-bold text-accent-fg">TM</div>
          <span className="font-semibold tracking-tight">TECH MENTOR AI</span>
        </div>
        <div>
          <h1 className="max-w-md text-3xl font-semibold tracking-tight">Prepárate para la entrevista técnica demostrando, no memorizando.</h1>
          <div className="mt-8 space-y-4 text-sm text-muted">
            {[
              [Bot, 'Un mentor que recuerda tu plan, tus notas y tus errores'],
              [Code2, 'Coding Lab con tests automáticos en JavaScript, Python y SQL'],
              [MessagesSquare, 'Entrevistas simuladas con reporte y nivel estimado'],
              [LineChart, 'Dominio por tecnología con criterios objetivos'],
            ].map(([Icon, t], i) => {
              const I = Icon as typeof Bot;
              return <div key={i} className="flex items-center gap-3"><I className="size-4 text-accent" /> {t as string}</div>;
            })}
          </div>
        </div>
        <div className="text-xs text-subtle">12 módulos · 330 temas · 5 niveles por tecnología</div>
      </div>
      <div className="flex items-center justify-center p-6">
        <form onSubmit={submit} className="w-full max-w-sm">
          <h2 className="text-xl font-semibold tracking-tight">{mode === 'signin' ? 'Inicia sesión' : 'Crea tu cuenta'}</h2>
          <p className="mt-1 mb-6 text-sm text-muted">{mode === 'signin' ? 'Continúa tu formación donde la dejaste.' : 'Tu progreso se guarda de forma privada en tu cuenta.'}</p>
          {!supabaseConfigured && <div className="mb-4"><ErrorBox message="Faltan VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY en apps/web/.env.local (ver README)." /></div>}
          <div className="space-y-3">
            {mode === 'signup' && <input className={inputClass} placeholder="Tu nombre" value={name} onChange={(e) => setName(e.target.value)} required />}
            <input className={inputClass} type="email" placeholder="email@ejemplo.com" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
            <input className={inputClass} type="password" placeholder="Contraseña (mín. 8 caracteres)" minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete={mode === 'signin' ? 'current-password' : 'new-password'} />
          </div>
          {error && <div className="mt-3"><ErrorBox message={error} /></div>}
          {info && <div className="mt-3 rounded-lg bg-success/10 p-3 text-sm text-success">{info}</div>}
          <Button className="mt-4 w-full" loading={loading} disabled={!supabaseConfigured}>{mode === 'signin' ? 'Entrar' : 'Crear cuenta'}</Button>
          <button type="button" onClick={() => setMode(mode === 'signin' ? 'signup' : 'signin')} className="mt-4 w-full text-center text-sm text-muted hover:text-fg">
            {mode === 'signin' ? '¿No tienes cuenta? Regístrate' : '¿Ya tienes cuenta? Inicia sesión'}
          </button>
        </form>
      </div>
    </div>
  );
}
