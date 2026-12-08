import { useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { localDate } from '../lib/levels';

const IDLE_LIMIT_MS = 5 * 60 * 1000;

/**
 * Registra tiempo de estudio real: suma 1 minuto por cada minuto con la pestaña visible
 * y actividad del usuario (teclado, ratón o toque) en los últimos 5 minutos.
 */
export function useStudyTimer(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    let lastActivity = Date.now();
    const mark = () => (lastActivity = Date.now());
    const events = ['keydown', 'pointerdown', 'pointermove', 'wheel', 'touchstart'];
    events.forEach((e) => window.addEventListener(e, mark, { passive: true }));
    const id = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      if (Date.now() - lastActivity > IDLE_LIMIT_MS) return;
      supabase.rpc('log_study_minute', { p_day: localDate() }).then(({ error }) => {
        if (error) console.warn('No se pudo registrar el minuto de estudio', error.message);
      });
    }, 60_000);
    return () => {
      window.clearInterval(id);
      events.forEach((e) => window.removeEventListener(e, mark));
    };
  }, [enabled]);
}
