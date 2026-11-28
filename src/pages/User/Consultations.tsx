import { useEffect, useState } from "react";
import ConsultationList from "../../components/ConsultationList";
import { consultationService } from "../../services/consultationService";
import type { Consultation } from "../../types/consultation";

export default function Consultations() {
  const [consultations, setConsultations] = useState<Consultation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const result = await consultationService.mine(controller.signal);
        if (active) setConsultations(result);
      } catch {
        if (active) setError("No se pudieron cargar tus consultas.");
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
      controller.abort();
    };
  }, [retry]);

  return <section aria-labelledby="my-consultations-title">
    <div className="publisher-panel-heading">
      <div>
        <h1 id="my-consultations-title">Mis consultas</h1>
        <p>Solicitudes de información que enviaste a otros publicadores</p>
      </div>
    </div>

    <ConsultationList
      consultations={consultations}
      loading={loading}
      error={error}
      onRetry={() => setRetry((value) => value + 1)}
    />
  </section>;
}
