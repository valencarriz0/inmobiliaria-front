import { Link } from "react-router-dom";
import { ArrowUpRight, Check, LoaderCircle, Mail, MessageCircle, MessageCircleMore } from "lucide-react";
import type { Consultation } from "../types/consultation";
import { getConsultationContactLinks } from "../lib/consultation";
import { formatDate } from "../lib/formatters";
import ActivityCard from "./ActivityCard";
import { Button } from "./ui/button";
import { accentOutlineButtonClass, neutralButtonHover } from "./ui/button-variants";
import "../pages/Publisher/HomePublisher.css";

type ConsultationCardProps = {
  consultation: Consultation;
  publisher?: boolean;
  variant?: "full" | "property";
  isNew?: boolean;
  onMarkSeen?: () => void;
  markingSeen?: boolean;
};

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
  const canContact = publisher || isPropertyDetail;
  const contactButtonHover = isPropertyDetail ? undefined : neutralButtonHover;
  const name = `${consultation.firstName} ${consultation.lastName}`;
  const details = publisher
    ? [["Mensaje", message || "No hay mensaje."], ["Correo electrónico", consultation.email], ["Teléfono", consultation.phone || "No informado"]]
    : [["Mensaje enviado", message || "Sin mensaje adicional"], ["Correo utilizado", consultation.email], ["Teléfono utilizado", consultation.phone || "No informado"]];
  const markSeenAction = isNew && onMarkSeen && (
    <Button
      type="button"
      variant="ghost"
      aria-label={isPropertyDetail ? `Marcar como vista la consulta de ${name}` : undefined}
      onClick={onMarkSeen}
      disabled={markingSeen}
    >
      {markingSeen ? <LoaderCircle aria-hidden="true" className="animate-spin motion-reduce:animate-none" /> : <Check aria-hidden="true" />}
      Marcar como vista
    </Button>
  );

  return (
    <ActivityCard
      compact={isPropertyDetail}
      icon={isPropertyDetail ? <MessageCircle size={20} /> : <img className="size-full object-cover" src={consultation.property.images[0]} alt="" loading="lazy" />}
      title={isPropertyDetail ? name : `Consulta por ${consultation.property.title}`}
      summary={isPropertyDetail ? (
        <p className="mt-1 text-sm whitespace-pre-wrap wrap-anywhere">{message || "Sin mensaje adicional"}</p>
      ) : (
        <p className="mt-1 flex flex-wrap items-baseline gap-x-2 text-sm text-muted-foreground">
          <span className="min-w-0 wrap-anywhere">{name}</span>
          <span aria-hidden="true">·</span>
          <time className="whitespace-nowrap" dateTime={consultation.createdAt} title={formatDate(consultation.createdAt)}>{timeAgo(consultation.createdAt)}</time>
        </p>
      )}
      status={isNew && <span className="publisher-status bg-accent text-accent-foreground">Nueva</span>}
      actions={
        <div className={`flex flex-wrap items-center ${isPropertyDetail ? "gap-1" : "ml-auto justify-end gap-2"}`}>
          {!isPropertyDetail && markSeenAction}
          {canContact && (
            <Button asChild variant={isPropertyDetail ? "default" : "ghost"} className={contactButtonHover}>
              <a href={emailHref}><Mail aria-hidden="true" /> {isPropertyDetail ? "Correo" : "Responder por correo"}</a>
            </Button>
          )}
          {canContact && whatsappHref && (
            <Button asChild variant="ghost" className={contactButtonHover}>
              <a href={whatsappHref} target="_blank" rel="noreferrer"><MessageCircleMore aria-hidden="true" /> WhatsApp</a>
            </Button>
          )}
          {isPropertyDetail ? markSeenAction : (
            <Button asChild variant="outline" size="sm" className={accentOutlineButtonClass}>
              <Link to={`${publisher ? "/detailPublisher" : "/detail"}/${consultation.propertyId}`}>
                Ver propiedad <ArrowUpRight aria-hidden="true" />
              </Link>
            </Button>
          )}
        </div>
      }
    >
      {!isPropertyDetail && (
        <dl
          className="mt-4 grid gap-x-5 gap-y-3 text-sm sm:ml-[3.25rem] md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,0.8fr)]"
          aria-label={publisher ? "Datos del interesado" : "Datos de contacto utilizados"}
        >
          {details.map(([label, value]) => (
            <div key={label}>
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="mt-1 whitespace-pre-wrap wrap-anywhere">{value}</dd>
            </div>
          ))}
        </dl>
      )}
    </ActivityCard>
  );
}
