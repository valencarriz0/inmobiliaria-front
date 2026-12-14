import type { ReactNode } from "react";
import { Eye, ImageIcon, MessageCircle, MoreVertical } from "lucide-react";
import { Link } from "react-router-dom";
import { OPERATION_TYPES, PUBLICATION_STATUSES } from "../constants/property";
import { formatPrice } from "../lib/formatters";
import type { Currency, OperationType, PublicationStatus } from "../types/property";
import type { PublicationActivity } from "../types/publisher-property";
import { Button } from "./ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "./ui/dropdown-menu";
import { Skeleton } from "./ui/skeleton";

const numberFormat = new Intl.NumberFormat("es-AR");

interface PublicationCardProps {
  property: {
    title: string;
    images: readonly string[];
    price: number | string;
    currency: Currency;
    operationType: OperationType;
    publicationStatus: PublicationStatus;
  };
  detailTo: string;
  detailState: { publicationsSearch: string };
  activity?: PublicationActivity;
  activityLoading?: boolean;
  mostViewed?: boolean;
  actionsDisabled?: boolean;
  actions?: ReactNode;
  children?: ReactNode;
}

export default function PublicationCard({
  property, detailTo, detailState, activity, activityLoading, mostViewed, actionsDisabled, actions, children,
}: PublicationCardProps) {
  const { title, images, price, currency, operationType, publicationStatus } = property;

  return (
    <article className="publisher-listing-card">
      {images[0]
        ? <img src={images[0]} alt="" loading="lazy" />
        : <div className="publisher-listing-placeholder" aria-hidden="true"><ImageIcon size={20} /></div>}
      <div className="publisher-listing-copy">
        <h3 className="publisher-listing-title-row">
          <Link className="publisher-listing-title-link stretched-link" to={detailTo} state={detailState}><strong>{title}</strong></Link>
        </h3>
        <span>{formatPrice(Number(price), currency)}</span>
        <div className="publisher-listing-metrics">
          <span><Eye size={15} aria-hidden="true" /> Vistas {activityLoading ? <Skeleton className="inline-block h-4 w-7" /> : <strong>{activity ? numberFormat.format(activity.views) : "—"}</strong>}</span>
          <span><MessageCircle size={15} aria-hidden="true" /> Consultas {activityLoading ? <Skeleton className="inline-block h-4 w-7" /> : <strong>{activity ? numberFormat.format(activity.consultations) : "—"}</strong>}</span>
        </div>
        {children}
      </div>
      <div className="publisher-listing-badges">
        {mostViewed && <span className="publisher-most-viewed-badge"><Eye size={13} aria-hidden="true" />Más Vista</span>}
        <span className={`publisher-operation-badge is-${operationType}`}>{OPERATION_TYPES[operationType]}</span>
        <span className={`publisher-status is-${publicationStatus}`}>{PUBLICATION_STATUSES[publicationStatus]}</span>
      </div>
      <div className="publisher-listing-actions">
        <Button asChild variant="outline" size="sm" className="pointer-events-auto">
          <Link to={detailTo} state={detailState} aria-label={`Ver detalle de ${title}`}>
            <Eye aria-hidden="true" /> Ver detalle
          </Link>
        </Button>
        {actions && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="publisher-listing-menu-trigger" type="button" aria-label={`Acciones para ${title}`} disabled={actionsDisabled}>
                <MoreVertical size={19} aria-hidden="true" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">{actions}</DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
    </article>
  );
}
