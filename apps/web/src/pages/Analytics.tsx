import { useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { LineChart as LineIcon, Table2 } from 'lucide-react';
import { useAsync } from '../hooks/useAsync';
import { loadAssessments, loadProgress, loadStudyDays } from '../lib/data';
import { COMPETENCY_LABELS, LEVEL_NAMES, localDate, masteryBand } from '../lib/levels';
import { supabase, unwrap } from '../lib/supabase';
import { Card, EmptyState, ErrorBox, PageHeader, ProgressBar, Spinner } from '../components/ui';
import type { Competency, Interview, Level, Mistake } from '../lib/types';
import { roleLabel } from './Interview';

const axis = { stroke: 'var(--subtle)', fontSize: 11, tickLine: false, axisLine: false } as const;
const tooltipStyle = { background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 8, fontSize: 12, color: 'var(--fg)', boxShadow: 'var(--shadow-lg)' };

function weekKey(iso: string) {
  const d = new Date(iso);
  const day = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - day);
  return localDate(d);
}

function ChartCard({ title, subtitle, children, table }: { title: string; subtitle?: string; children: React.ReactNode; table?: React.ReactNode }) {
  const [showTable, setShowTable] = useState(false);
  return (
    <Card className="p-5">
      <div className="mb-4 flex items-start justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold">{title}</h2>
          {subtitle && <p className="mt-0.5 text-xs text-muted">{subtitle}</p>}
        </div>
        {table && (
          <button onClick={() => setShowTable(!showTable)} className="flex items-center gap-1 text-xs text-muted hover:text-fg" aria-label="Alternar vista de tabla">
            {showTable ? <LineIcon className="size-3.5" /> : <Table2 className="size-3.5" />} {showTable ? 'Gráfica' : 'Tabla'}
          </button>
        )}
      </div>
      {showTable ? <div className="max-h-72 overflow-auto">{table}</div> : children}
    </Card>
  );
}

function SimpleTable({ head, rows }: { head: string[]; rows: (string | number)[][] }) {
  return (
    <table className="w-full text-left text-[12.5px]">
      <thead><tr className="text-muted">{head.map((h) => <th key={h} className="pb-1.5 font-medium">{h}</th>)}</tr></thead>
      <tbody>{rows.map((r, i) => <tr key={i} className="border-t border-border">{r.map((c, j) => <td key={j} className="py-1.5">{c}</td>)}</tr>)}</tbody>
    </table>
  );
}

export default function Analytics() {
  const { data, loading, error } = useAsync(async () => {
    const [progress, assessments, days, interviews, mistakes, levels] = await Promise.all([
      loadProgress(),
      loadAssessments(),
      loadStudyDays(),
      supabase.from('interviews').select('*').eq('status', 'completed').order('finished_at'),
      supabase.from('mistakes').select('*').order('occurrences', { ascending: false }),
      supabase.from('levels').select('*').order('level'),
    ]);
    return { progress, assessments, days, interviews: unwrap(interviews) as Interview[], mistakes: unwrap(mistakes) as Mistake[], levels: unwrap(levels) as Level[] };
  }, []);

  const derived = useMemo(() => {
    if (!data) return null;
    const techName = (id: number) => data.progress.techStates.get(id)?.tech.name ?? '?';
    const mastery = [...data.progress.techStates.values()].filter((s) => s.mastery !== null).sort((a, b) => (b.mastery ?? 0) - (a.mastery ?? 0)).map((s) => ({ name: s.tech.name, mastery: s.mastery!, level: LEVEL_NAMES[s.level], n: s.assessments }));

    const weeks = new Map<string, { sum: number; n: number }>();
    for (const a of data.assessments) {
      const k = weekKey(a.created_at);
      const w = weeks.get(k) ?? { sum: 0, n: 0 };
      w.sum += a.score;
      w.n++;
      weeks.set(k, w);
    }
    const weekly = [...weeks.entries()].sort().map(([week, w]) => ({ week: week.slice(5), promedio: Math.round(w.sum / w.n), evaluaciones: w.n }));

    const last30: { day: string; minutos: number }[] = [];
    const byDay = new Map(data.days.map((d) => [d.day, d.minutes]));
    for (let i = 29; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const k = localDate(d);
      last30.push({ day: k.slice(5), minutos: byDay.get(k) ?? 0 });
    }

    const comp = new Map<Competency, { sum: number; n: number }>();
    for (const a of data.assessments) {
      const c = comp.get(a.competency) ?? { sum: 0, n: 0 };
      c.sum += a.score;
      c.n++;
      comp.set(a.competency, c);
    }
    const competencies = (Object.keys(COMPETENCY_LABELS) as Competency[]).map((k) => ({ key: k, name: COMPETENCY_LABELS[k], avg: comp.get(k) ? Math.round(comp.get(k)!.sum / comp.get(k)!.n) : null, n: comp.get(k)?.n ?? 0 }));

    // Comparación: primera evaluación diagnóstica vs promedio de las 3 más recientes por tecnología.
    const comparison: { name: string; inicial: number; actual: number }[] = [];
    const byTech = new Map<number, typeof data.assessments>();
    for (const a of data.assessments) byTech.set(a.technology_id, [...(byTech.get(a.technology_id) ?? []), a]);
    for (const [tid, list] of byTech) {
      if (list.length < 2) continue;
      const first = list.filter((a) => a.kind === 'diagnostic');
      const base = first.length ? first : list.slice(0, 1);
      const baseAvg = Math.round(base.reduce((s, a) => s + a.score, 0) / base.length);
      const recent = list.slice(-3);
      comparison.push({ name: techName(tid), inicial: baseAvg, actual: Math.round(recent.reduce((s, a) => s + a.score, 0) / recent.length) });
    }
    const weak = mastery.filter((m) => m.mastery < 60).sort((a, b) => a.mastery - b.mastery);
    const interviewSeries = data.interviews.map((iv) => ({ fecha: new Date(iv.finished_at ?? iv.started_at).toLocaleDateString(), score: iv.score ?? 0, rol: roleLabel(iv.role_type) }));
    return { mastery, weekly, last30, competencies, comparison, weak, interviewSeries, techName };
  }, [data]);

  if (loading) return <Spinner />;
  if (error || !data || !derived) return <ErrorBox message={error ?? 'Error'} />;
  const { mastery, weekly, last30, competencies, comparison, weak, interviewSeries, techName } = derived;
  const noData = data.assessments.length === 0;

  return (
    <div className="animate-fade-up">
      <PageHeader title="Progress Analytics" subtitle="Todo se calcula a partir de tus evaluaciones reales, ejercicios y tiempo registrado." />
      {noData && (
        <Card className="mb-4"><EmptyState icon={<LineIcon className="size-5" />} title="Aún no hay evaluaciones">Completa la evaluación diagnóstica o responde preguntas del tutor: cada respuesta evaluada aparecerá aquí.</EmptyState></Card>
      )}
      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard title="Dominio por tecnología" subtitle="Promedio de las 10 evaluaciones más recientes (0-100)"
          table={<SimpleTable head={['Tecnología', 'Dominio', 'Nivel', 'Evaluaciones']} rows={mastery.map((m) => [m.name, m.mastery, m.level, m.n])} />}>
          {mastery.length ? (
            <ResponsiveContainer width="100%" height={Math.max(160, mastery.length * 30)}>
              <BarChart data={mastery} layout="vertical" margin={{ left: 8, right: 16 }}>
                <CartesianGrid horizontal={false} stroke="var(--border)" />
                <XAxis type="number" domain={[0, 100]} {...axis} />
                <YAxis type="category" dataKey="name" width={110} {...axis} />
                <Tooltip contentStyle={tooltipStyle} cursor={{ fill: 'var(--surface-2)' }} formatter={(v) => [`${v}/100`, 'Dominio']} />
                <Bar dataKey="mastery" fill="var(--accent)" radius={[0, 4, 4, 0]} barSize={14} />
              </BarChart>
            </ResponsiveContainer>
          ) : <p className="text-sm text-muted">Sin datos.</p>}
        </ChartCard>

        <ChartCard title="Evolución semanal" subtitle="Nota promedio de las evaluaciones de cada semana"
          table={<SimpleTable head={['Semana (lunes)', 'Promedio', 'Evaluaciones']} rows={weekly.map((w) => [w.week, w.promedio, w.evaluaciones])} />}>
          {weekly.length ? (
            <ResponsiveContainer width="100%" height={220}>
              <LineChart data={weekly} margin={{ right: 16, top: 8 }}>
                <CartesianGrid vertical={false} stroke="var(--border)" />
                <XAxis dataKey="week" {...axis} />
                <YAxis domain={[0, 100]} {...axis} width={32} />
                <Tooltip contentStyle={tooltipStyle} cursor={{ stroke: 'var(--subtle)' }} />
                <Line type="monotone" dataKey="promedio" stroke="var(--accent)" strokeWidth={2} dot={{ r: 4, strokeWidth: 2, fill: 'var(--surface)' }} activeDot={{ r: 5 }} />
              </LineChart>
            </ResponsiveContainer>
          ) : <p className="text-sm text-muted">Sin datos.</p>}
        </ChartCard>

        <ChartCard title="Tiempo invertido" subtitle={`Últimos 30 días · total ${last30.reduce((a, d) => a + d.minutos, 0)} min`}
          table={<SimpleTable head={['Día', 'Minutos']} rows={last30.filter((d) => d.minutos).map((d) => [d.day, d.minutos])} />}>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={last30} margin={{ right: 8 }}>
              <CartesianGrid vertical={false} stroke="var(--border)" />
              <XAxis dataKey="day" {...axis} interval={4} />
              <YAxis {...axis} width={32} allowDecimals={false} />
              <Tooltip contentStyle={tooltipStyle} cursor={{ fill: 'var(--surface-2)' }} formatter={(v) => [`${v} min`, 'Estudio']} />
              <Bar dataKey="minutos" fill="var(--accent)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Comparación entre evaluaciones" subtitle="Evaluación inicial (diagnóstico) frente al promedio de tus 3 evaluaciones más recientes"
          table={<SimpleTable head={['Tecnología', 'Inicial', 'Actual', 'Cambio']} rows={comparison.map((c) => [c.name, c.inicial, c.actual, `${c.actual - c.inicial >= 0 ? '+' : ''}${c.actual - c.inicial}`])} />}>
          {comparison.length ? (
            <div className="space-y-2">
              {comparison.map((c) => {
                const diff = c.actual - c.inicial;
                return (
                  <div key={c.name} className="flex items-center gap-3 text-[13px]">
                    <span className="w-28 truncate">{c.name}</span>
                    <span className="w-8 text-right text-muted">{c.inicial}</span>
                    <div className="relative h-1.5 flex-1 rounded-full bg-surface-2">
                      <div className="absolute top-1/2 size-2 -translate-y-1/2 rounded-full bg-subtle" style={{ left: `calc(${c.inicial}% - 4px)` }} />
                      <div className="absolute top-1/2 size-2.5 -translate-y-1/2 rounded-full bg-accent ring-2 ring-surface" style={{ left: `calc(${c.actual}% - 5px)` }} />
                    </div>
                    <span className="w-8 text-right font-medium">{c.actual}</span>
                    <span className={diff >= 0 ? 'w-10 text-right text-success' : 'w-10 text-right text-danger'}>{diff >= 0 ? '▲' : '▼'}{Math.abs(diff)}</span>
                  </div>
                );
              })}
              <p className="pt-1 text-[11px] text-subtle">● gris: inicial · ● azul: actual</p>
            </div>
          ) : <p className="text-sm text-muted">Necesitas al menos 2 evaluaciones en una tecnología.</p>}
        </ChartCard>

        <ChartCard title="Entrevistas simuladas" subtitle="Calificación de cada entrevista completada"
          table={<SimpleTable head={['Fecha', 'Rol', 'Calificación']} rows={interviewSeries.map((i) => [i.fecha, i.rol, i.score])} />}>
          {interviewSeries.length ? (
            <ResponsiveContainer width="100%" height={200}>
              <LineChart data={interviewSeries} margin={{ right: 16, top: 8 }}>
                <CartesianGrid vertical={false} stroke="var(--border)" />
                <XAxis dataKey="fecha" {...axis} />
                <YAxis domain={[0, 100]} {...axis} width={32} />
                <Tooltip contentStyle={tooltipStyle} formatter={(v, _n, p) => [`${v}/100`, (p.payload as { rol: string }).rol]} />
                <Line dataKey="score" stroke="var(--accent)" strokeWidth={2} dot={{ r: 4, strokeWidth: 2, fill: 'var(--surface)' }} />
              </LineChart>
            </ResponsiveContainer>
          ) : <p className="text-sm text-muted">Completa una entrevista en el Interview Simulator.</p>}
        </ChartCard>

        <Card className="p-5">
          <h2 className="text-sm font-semibold">Áreas débiles</h2>
          <p className="mt-0.5 mb-4 text-xs text-muted">Competencias y tecnologías por debajo de 60, y errores que se repiten.</p>
          <div className="space-y-2.5">
            {competencies.map((c) => (
              <div key={c.key}>
                <div className="mb-1 flex justify-between text-[13px]"><span>{c.name}</span><span className={masteryBand(c.avg).tone}>{c.avg ?? '—'} <span className="text-subtle">({c.n})</span></span></div>
                <ProgressBar value={c.avg ?? 0} colorByScore />
              </div>
            ))}
          </div>
          {weak.length > 0 && <p className="mt-4 text-[13px]"><span className="font-medium">Tecnologías a reforzar:</span> <span className="text-muted">{weak.map((w) => `${w.name} (${w.mastery})`).join(', ')}</span></p>}
          {data.mistakes.filter((m) => !m.resolved).length > 0 && (
            <div className="mt-3 space-y-1">
              {data.mistakes.filter((m) => !m.resolved).slice(0, 6).map((m) => (
                <div key={m.id} className="text-[13px] text-muted">• {m.description} {m.technology_id && <span className="text-subtle">[{techName(m.technology_id)}]</span>} {m.occurrences > 1 && <span className="text-danger">×{m.occurrences}</span>}</div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <Card className="mt-4 p-5">
        <h2 className="mb-3 text-sm font-semibold">Evaluaciones registradas</h2>
        {data.assessments.length ? (
          <div className="max-h-96 overflow-auto">
            <table className="w-full text-left text-[12.5px]">
              <thead className="sticky top-0 bg-surface text-muted"><tr><th className="pb-2 font-medium">Fecha</th><th className="font-medium">Tecnología</th><th className="font-medium">Competencia</th><th className="font-medium">Nivel</th><th className="font-medium">Nota</th><th className="font-medium">Evidencia</th></tr></thead>
              <tbody>
                {[...data.assessments].reverse().slice(0, 100).map((a) => (
                  <tr key={a.id} className="border-t border-border align-top">
                    <td className="py-2 pr-2 whitespace-nowrap text-muted">{new Date(a.created_at).toLocaleDateString()}</td>
                    <td className="pr-2">{techName(a.technology_id)}</td>
                    <td className="pr-2">{COMPETENCY_LABELS[a.competency]}</td>
                    <td className="pr-2">N{a.level}</td>
                    <td className={`pr-2 font-medium ${masteryBand(a.score).tone}`}>{a.score}</td>
                    <td className="text-muted"><div className="font-medium text-fg">{a.question}</div>{a.evidence}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p className="text-sm text-muted">Sin evaluaciones.</p>}
      </Card>

      <Card className="mt-4 p-5">
        <h2 className="mb-1 text-sm font-semibold">Criterios objetivos de aprobación</h2>
        <p className="mb-3 text-xs text-muted">Escala de dominio: 0-39 Insuficiente · 40-59 Básico · 60-74 Intermedio · 75-89 Avanzado · 90-100 Dominio sólido. Un nivel se aprueba por tecnología cuando se cumplen todos sus requisitos, en orden.</p>
        <SimpleTable head={['Nivel', 'Requisito', 'Qué debes demostrar']} rows={data.levels.map((l) => [`${l.level}. ${l.name}`, `${l.min_assessments} evaluaciones · ${l.min_competencies} competencias · promedio ≥ ${l.min_average}`, l.criteria.join('; ')])} />
      </Card>
    </div>
  );
}
