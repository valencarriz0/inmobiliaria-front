import { Link } from "react-router-dom";
import { Check, ExternalLink, LoaderCircle, Mail, MessageCircleMore } from "lucide-react";
import type { Consultation } from "../types/consultation";
import { getConsultationContactLinks } from "../lib/consultation";
import { formatDate } from "../lib/formatters";
import { cn } from "../lib/utils";
import { Button } from "./ui/button";
import "../pages/Publisher/HomePublisher.css";

type ConsultationCardProps = {
  consultation: Consultation;
  publisher?: boolean;
  variant?: "full" | "property";
  isNew?: boolean;
  onMarkSeen?: () => void;
  markingSeen?: boolean;
};

function Initials({ name }: { name: string }) {
  const initials = name
    .split(" ")
    .filter(Boolean)
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return <span className="publisher-avatar" aria-hidden="true">{initials}</span>;
}

function timeAgo(date: string) {
  const elapsed = Math.max(0, Date.now() - new Date(date).getTime());
  const hours = Math.floor(elapsed / 3_600_000);
  if (hours < 1) return "Hace unos minutos";
  if (hours < 24) return `Hace ${hours} h`;
  return `Hace ${Math.floor(hours / 24)} d`;
}

export default function ConsultationCard({
  consultation, publisher = false, variant = "full", isNew = false, onMarkSeen, markingSeen = false,
}: ConsultationCardProps) {
  const message = consultation.message?.trim();
  const { emailHref, whatsappHref } = getConsultationContactLinks(consultation);
  const isPropertyDetail = variant === "property";
  const name = `${consultation.firstName} ${consultation.lastName}`;
  const cardClassName = cn("publisher-consultation-card", isNew && "is-new", isPropertyDetail && "is-property-detail");
  const badge = isNew && <span className="publisher-new-badge"><span className="publisher-new-dot" />Nueva</span>;
  const contactActions = <>
    <a className="publisher-consultation-action" href={emailHref}><Mail size={14} /> {isPropertyDetail ? "Correo" : "Responder por correo"}</a>
    {whatsappHref && <a className="publisher-consultation-action is-whatsapp" href={whatsappHref} target="_blank" rel="noreferrer"><MessageCircleMore size={14} /> WhatsApp</a>}
  </>;

  if (isPropertyDetail) {
    return (
      <article className={cardClassName}>
        <div className="publisher-consultation-topline">
          <Initials name={name} />
          <div className="min-w-0">
            <div className="publisher-consultation-heading">
              <strong>{name}</strong>
              {isNew && (
                <span className="inline-flex items-center gap-1.5">
                  {badge}
                  {onMarkSeen && (
                    <Button
                      type="button"
                      variant="outline"
                      size="icon-sm"
                      className="size-7 rounded-full"
                      aria-label={`Marcar como vista la consulta de ${name}`}
                      title="Marcar como vista"
                      onClick={onMarkSeen}
                      disabled={markingSeen}
                    >
                      {markingSeen ? <LoaderCircle aria-hidden="true" className="animate-spin motion-reduce:animate-none" /> : <Check aria-hidden="true" />}
                    </Button>
                  )}
                </span>
              )}
            </div>
            <div className="publisher-consultation-body">
              <p>{message || "Sin mensaje adicional"}</p>
            </div>
          </div>
        </div>
        <div className="publisher-consultation-actions">{contactActions}</div>
      </article>
    );
  }

  const details = publisher
    ? [["Mensaje", message || "No hay mensaje."], ["Correo electrónico", consultation.email], ["Teléfono", consultation.phone || "No informado"]]
    : [["Mensaje enviado", message || "Sin mensaje adicional"], ["Correo utilizado", consultation.email], ["Teléfono utilizado", consultation.phone || "No informado"]];

  return (
    <article className={cardClassName}>
      <div className="publisher-consultation-topline">
        <Initials name={name} />
        <div className="publisher-consultation-heading">
          <strong>{name}</strong>
          <time dateTime={consultation.createdAt} title={formatDate(consultation.createdAt)}>{timeAgo(consultation.createdAt)}</time>
        </div>
        {badge}
      </div>

      <div className="publisher-consultation-body">
        <img src={consultation.property.images[0]} alt="" />
        <div><strong>Consulta por {consultation.property.title}</strong></div>
      </div>

      <dl className="publisher-consultation-contact-details" aria-label={publisher ? "Datos del interesado" : "Datos de contacto utilizados"}>
        {details.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
      </dl>

      <div className="publisher-consultation-actions">
        <Link className="publisher-consultation-action is-subtle" to={`${publisher ? "/detailPublisher" : "/detail"}/${consultation.propertyId}`}>
          <ExternalLink size={14} /> Ver propiedad
        </Link>
        {publisher && contactActions}
        {isNew && onMarkSeen && <button className="publisher-mark-seen" type="button" onClick={onMarkSeen}>Marcar como vista</button>}
      </div>
    </article>
  );
}
