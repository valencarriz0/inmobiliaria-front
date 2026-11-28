import type { ReactNode } from "react";
import { FileText } from "lucide-react";
import { publisherApplicationStatusLabels } from "../lib/publisher-application";
import ActivityCard from "./ActivityCard";
import "../pages/Publisher/HomePublisher.css";

export default function PublisherApplicationRejectionCard({ reason, action }: { reason: string | null; action: ReactNode }) {
  return (
    <ActivityCard
      icon={<FileText size={20} />}
      title="Solicitud de publicador"
      status={<span className="publisher-status is-rejected">{publisherApplicationStatusLabels.rejected}</span>}
      actions={action}
    >
      {reason && (
        <dl className="mt-3 ml-[3.25rem] text-sm">
          <dt className="text-foreground/70">Motivo del rechazo</dt>
          <dd className="mt-1 whitespace-pre-wrap wrap-anywhere">{reason}</dd>
        </dl>
      )}
    </ActivityCard>
  );
}
