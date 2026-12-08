import { useEffect, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { getLLMStatus, type LLMStatus } from '../lib/agent';

/** Muestra un aviso honesto si el LLM no está configurado o la función no responde. */
export function useLLMStatus() {
  const [status, setStatus] = useState<LLMStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    getLLMStatus().then(setStatus).catch((e) => setError(e.message));
  }, []);
  return { status, error };
}

export function LLMStatusBanner({ status, error }: { status: LLMStatus | null; error: string | null }) {
  if (error)
    return (
      <div className="flex items-start gap-2 border-b border-warning/30 bg-warning/10 px-4 py-2 text-xs text-warning">
        <AlertTriangle className="mt-0.5 size-3.5 shrink-0" /> {error} Consulta el README, sección «Desplegar la función del agente».
      </div>
    );
  if (status && !status.configured)
    return (
      <div className="flex items-start gap-2 border-b border-warning/30 bg-warning/10 px-4 py-2 text-xs text-warning">
        <AlertTriangle className="mt-0.5 size-3.5 shrink-0" /> El agente no puede responder: falta {status.missing}. Configúralo como secreto de la función (README, «Configurar el LLM»).
      </div>
    );
  return null;
}
