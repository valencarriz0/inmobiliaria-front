import { useCallback, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { Building2, Check, IdCard, Mail, Phone, UserRound, X } from "lucide-react";
import ActivityCard from "../../components/ActivityCard";
import { CardListSkeleton } from "../../components/LoadingSkeletons";
import PaginationControls from "../../components/PaginationControls";
import { usePageRequest } from "../../hooks/use-page-request";
import SortControl from "../../components/SortControl";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "../../components/ui/alert-dialog";
import { Button } from "../../components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "../../components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../../components/ui/select";
import { Textarea } from "../../components/ui/textarea";
import { formatDate } from "../../lib/formatters";
import { publisherApplicationStatusLabels } from "../../lib/publisher-application";
import { ApiError } from "../../services/api";
import { approvePublisherApplication, getAdminPublisherApplications, rejectPublisherApplication } from "../../services/publisherApplicationService";
import type { PublisherApplicationStatus, PublisherApplicationStatusFilter, PublisherApplicationWithApplicant } from "../../types/publisher-application";

const statuses: PublisherApplicationStatus[] = ["pending", "approved", "rejected", "revoked"];
const sortOptions = [["recent", "Más recientes"], ["oldest", "Más antiguas"]] as const;
type ApplicationSort = typeof sortOptions[number][0];
const emptyStatusLabels: Record<PublisherApplicationStatus, string> = { pending: "pendientes", approved: "aprobadas", rejected: "rechazadas", revoked: "con permiso retirado" };
const message = (error: unknown) => error instanceof ApiError ? error.message : "No se pudo completar la operación. Intentá nuevamente.";

function initials(item: PublisherApplicationWithApplicant) {
  return `${item.applicant.firstName.charAt(0)}${item.applicant.lastName.charAt(0)}`.toUpperCase();
}

export function AdminApplicationsSection({ applicationId, onApplicationResolved }: { applicationId?: string; onApplicationResolved: () => void }) {
  const [status, setStatus] = useState<PublisherApplicationStatusFilter>("all");
  const [sort, setSort] = useState<ApplicationSort>("recent");
  const [page, setPage] = useState(1);
  const [actionError, setActionError] = useState("");
  const [notice, setNotice] = useState("");
  const [resolving, setResolving] = useState<string | null>(null);
  const [approving, setApproving] = useState<PublisherApplicationWithApplicant | null>(null);
  const [rejecting, setRejecting] = useState<PublisherApplicationWithApplicant | null>(null);
  const [reason, setReason] = useState("");

  const load = useCallback((signal: AbortSignal) =>
    getAdminPublisherApplications(status, signal, { sort, page, ...(applicationId && { applicationId }) }), [status, sort, page, applicationId]);
  const { data, previousData, loading, error, refresh } = usePageRequest(load, {
    page, onPageChange: setPage, errorMessage: "No se pudieron cargar las solicitudes.",
  });
  const applications = data?.applications ?? [];
  const emptyMessage = applicationId ? "No se encontró la solicitud."
    : status === "all" ? "No hay solicitudes para mostrar." : `No hay solicitudes ${emptyStatusLabels[status]}.`;

  const approve = async () => {
    if (!approving || resolving) return;
    setResolving(approving.id);
    setNotice("");
    setActionError("");
    try {
      await approvePublisherApplication(approving.id);
      setApproving(null);
      setNotice("Solicitud aprobada correctamente.");
      refresh();
      onApplicationResolved();
    } catch (err) {
      setActionError(message(err));
    } finally {
      setResolving(null);
    }
  };

  const reject = async (event: FormEvent) => {
    event.preventDefault();
    if (!rejecting || resolving) return;
    setResolving(rejecting.id);
    setNotice("");
    setActionError("");
    try {
      await rejectPublisherApplication(rejecting.id, reason);
      setRejecting(null);
      setReason("");
      setNotice("Solicitud rechazada correctamente.");
      refresh();
      onApplicationResolved();
    } catch (err) {
      setActionError(message(err));
    } finally {
      setResolving(null);
    }
  };

  return <section className="admin-management-panel admin-applications-panel" aria-labelledby="admin-applications-title">
    <div className="publisher-panel-heading">
      <div><h2 id="admin-applications-title">Revisión de solicitudes</h2><p>Altas para propietarios e inmobiliarias</p></div>
      {applicationId ? (
        <Button asChild variant="outline"><Link to="/admin?tab=applications">Ver todas las solicitudes</Link></Button>
      ) : <div className="flex flex-wrap items-center gap-3">
        <div className="publisher-listing-sort-control admin-application-filter">
          <label htmlFor="admin-application-status">Estado</label>
          <Select value={status} onValueChange={(value) => { setStatus(value as PublisherApplicationStatusFilter); setPage(1); setNotice(""); setActionError(""); }}>
            <SelectTrigger id="admin-application-status" aria-label="Filtrar solicitudes por estado"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas</SelectItem>
              {statuses.map((value) => <SelectItem key={value} value={value}>{publisherApplicationStatusLabels[value]}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        {Boolean((data ?? previousData)?.pagination.total) && <SortControl label="Ordenar solicitudes" value={sort} options={sortOptions} onChange={(value) => { setSort(value); setPage(1); }} />}
      </div>}
    </div>

    {notice && <p className="admin-success-notice" role="status">{notice}</p>}
    {actionError && <p role="alert" className="admin-inline-error">{actionError}</p>}
    {error && <div className="publisher-empty-state publisher-consultation-error" role="alert"><span>{error}</span><Button variant="outline" onClick={refresh}>Reintentar</Button></div>}
    {loading ? <CardListSkeleton label="Cargando solicitudes..." count={3} /> : !error && applications.length === 0 ? (
      <div className="publisher-empty-state" role="status"><UserRound size={22} /><span>{emptyMessage}</span></div>
    ) : !error && <div className="grid content-start gap-4">
      {applications.map((item) => <ActivityCard
        key={item.id}
        className={`admin-application-card${item.status === "pending" ? " is-pending" : ""}`}
        heading="h3"
        icon={<span className="text-sm font-semibold">{initials(item)}</span>}
        title={`${item.applicant.firstName} ${item.applicant.lastName}`}
        summary={<p className="mt-1 text-sm text-muted-foreground"><time dateTime={item.createdAt}>{formatDate(item.createdAt)}</time></p>}
        status={<span className={`publisher-status admin-application-status is-${item.status}`}>{publisherApplicationStatusLabels[item.status]}</span>}
        actions={item.status === "pending" && (
          <div className="ml-auto flex flex-wrap justify-end gap-2">
            <Button type="button" variant="outline" disabled={resolving === item.id} onClick={() => { setRejecting(item); setReason(""); }}><X aria-hidden="true" /> Rechazar</Button>
            <Button type="button" disabled={resolving === item.id} onClick={() => setApproving(item)}><Check aria-hidden="true" /> Aprobar</Button>
          </div>
        )}
      >
        <dl className="admin-card-details">
          <div><dt><Mail size={14} aria-hidden="true" />Email</dt><dd>{item.applicant.email}</dd></div>
          <div><dt><Phone size={14} aria-hidden="true" />Teléfono</dt><dd>{item.phone}</dd></div>
          <div>
            <dt>{item.publisherType === "agency" ? <Building2 size={14} aria-hidden="true" /> : <UserRound size={14} aria-hidden="true" />}Tipo</dt>
            <dd>{item.publisherType === "agency" ? item.agencyName ?? "Inmobiliaria" : "Propietario particular"}</dd>
          </div>
          <div><dt><IdCard size={14} aria-hidden="true" />CUIT/CUIL</dt><dd>{item.taxId}</dd></div>
        </dl>
        {item.rejectionReason && <dl className="admin-card-details"><div><dt>Motivo del rechazo</dt><dd className="whitespace-pre-wrap">{item.rejectionReason}</dd></div></dl>}
      </ActivityCard>)}
    </div>}

    {data && <PaginationControls label="Paginación de solicitudes" page={page} totalPages={data.pagination.totalPages} onPageChange={setPage} />}

    <AlertDialog open={Boolean(approving)} onOpenChange={(open) => { if (!open && !resolving) setApproving(null); }}>
      <AlertDialogContent>
        <AlertDialogHeader><AlertDialogTitle>¿Aprobar solicitud?</AlertDialogTitle><AlertDialogDescription>{approving ? `${approving.applicant.firstName} ${approving.applicant.lastName} pasará a tener una cuenta de publicador.` : "La cuenta será habilitada como publicador."}</AlertDialogDescription></AlertDialogHeader>
        <AlertDialogFooter><AlertDialogCancel disabled={Boolean(resolving)}>Cancelar</AlertDialogCancel><AlertDialogAction disabled={Boolean(resolving)} onClick={(event) => { event.preventDefault(); void approve(); }}>{resolving ? "Procesando..." : "Aprobar"}</AlertDialogAction></AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>

    <Dialog open={Boolean(rejecting)} onOpenChange={(open) => { if (!open && !resolving) setRejecting(null); }}>
      <DialogContent>
        <DialogHeader><DialogTitle>Rechazar solicitud</DialogTitle><DialogDescription>El motivo es opcional y será visible para la persona solicitante.</DialogDescription></DialogHeader>
        <form className="space-y-4" onSubmit={reject}>
          <Textarea value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Motivo del rechazo (opcional)" disabled={Boolean(resolving)} />
          <DialogFooter><Button type="button" variant="outline" onClick={() => setRejecting(null)} disabled={Boolean(resolving)}>Cancelar</Button><Button type="submit" disabled={Boolean(resolving)}>{resolving ? "Procesando..." : "Confirmar rechazo"}</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  </section>;
}
