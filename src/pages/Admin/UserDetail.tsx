import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import BotonVolver from "../../components/BotonVolver";
import HeaderUser from "../../components/HeaderUser";
import { CardListSkeleton } from "../../components/LoadingSkeletons";
import { PublicationPagination } from "../../components/PublicationSearchControls";
import { Button } from "../../components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "../../components/ui/dialog";
import { FieldError } from "../../components/ui/field-error";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../../components/ui/select";
import { PUBLICATION_STATUSES } from "../../constants/property";
import { adminUserError, profileCorrectionLabels, publisherRevocationHistoryLabels, publisherRevocationReasonLabels } from "../../lib/admin-user";
import { adminService } from "../../services/adminService";
import type { AdminUserDetailResponse, AdminUserHistoryEntry, Pagination, ProfileCorrectionField, PublisherRevocationReason } from "../../types/admin";
import { AdminUserBadges, AdminUserDetails } from "./AdminSections";
import "../Publisher/HomePublisher.css";
import "./AdminDashboard.css";

const historyLabels = {
  disabled: "Deshabilitación de cuenta",
  reactivated: "Reactivación de cuenta",
  password_reset_requested: "Solicitud de recuperación de contraseña",
  correction_requested: "Solicitud de corrección de datos",
  publishing_revoked: "Retiro de permisos de publicación",
} satisfies Record<AdminUserHistoryEntry["action"], string>;
const userActions = {
  recovery: { title: "Enviar enlace de recuperación", submit: "Enviar enlace" },
  correction: { title: "Solicitar corrección de datos", submit: "Solicitar corrección" },
  revoke: { title: "Quitar permiso de publicador", submit: "Confirmar retiro" },
};
type UserAction = keyof typeof userActions;
const dateAndTime = new Intl.DateTimeFormat("es-AR", {
  dateStyle: "medium", timeStyle: "short", timeZone: "America/Argentina/Buenos_Aires",
});
const formatNumber = new Intl.NumberFormat("es-AR");
const usersPath = "/admin?tab=users";
const publicationsPerPage = 10;

function ErrorWithRetry({ message, retry }: { message: string; retry: () => void }) {
  return <div className="flex flex-wrap items-center gap-3">
    <p role="alert" className="text-sm text-destructive">{message}</p>
    <Button variant="outline" size="sm" onClick={retry}>Reintentar</Button>
  </div>;
}

function UserHistory({ id }: { id: string }) {
  const [page, setPage] = useState(1);
  const [retry, setRetry] = useState(0);
  const [result, setResult] = useState<{
    page: number;
    retry: number;
    data?: { history: AdminUserHistoryEntry[]; pagination: Pagination };
    error?: string;
  }>();
  const current = result?.page === page && result.retry === retry ? result : undefined;

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    void adminService.userHistory(id, page, signal).then(
      (data) => { if (!signal.aborted) setResult({ page, retry, data }); },
      (error: unknown) => { if (!signal.aborted) setResult({ page, retry, error: adminUserError(error) }); },
    );
    return () => controller.abort();
  }, [id, page, retry]);

  return <section className="space-y-3 rounded-xl border bg-background p-5" aria-labelledby="user-history-title">
    <h2 id="user-history-title" className="text-lg font-semibold">Historial administrativo</h2>
    {!current ? <CardListSkeleton label="Cargando historial administrativo..." variant="alerts" count={1} />
      : current.error ? <ErrorWithRetry message={current.error} retry={() => setRetry((value) => value + 1)} />
      : current.data && (current.data.history.length ? <>
        <ol className="divide-y border-y">
          {current.data.history.map((entry) => <li key={entry.id} className="space-y-1 py-3">
            <p className="font-medium">{historyLabels[entry.action]}</p>
            <p className="text-sm text-muted-foreground">
              {entry.admin.firstName} {entry.admin.lastName} · <time dateTime={entry.createdAt}>{dateAndTime.format(new Date(entry.createdAt))}</time>
            </p>
            {entry.action === "correction_requested" && entry.details && <>
              <p className="text-sm">{entry.details.fields.map((field) => profileCorrectionLabels[field]).join(", ")}</p>
              <p className="text-sm whitespace-pre-wrap wrap-anywhere">{entry.details.reason}</p>
            </>}
            {entry.action === "publishing_revoked" && entry.details && <dl className="space-y-1 text-sm">
              <div><dt className="font-medium">Motivo</dt><dd>{publisherRevocationHistoryLabels[entry.details.reason]}</dd></div>
              {entry.details.otherReason && <div><dt className="font-medium">Detalle del motivo</dt>
                <dd className="whitespace-pre-wrap wrap-anywhere">{entry.details.otherReason}</dd></div>}
              {entry.details.observations && <div><dt className="font-medium">Observaciones internas</dt>
                <dd className="whitespace-pre-wrap wrap-anywhere">{entry.details.observations}</dd></div>}
            </dl>}
          </li>)}
        </ol>
        <PublicationPagination label="Paginación del historial administrativo" page={page} totalPages={current.data.pagination.totalPages} onPageChange={setPage} />
      </> : <p className="text-sm text-muted-foreground">Todavía no hay acciones administrativas registradas.</p>)}
  </section>;
}

function PublisherPublications({ detail }: { detail: AdminUserDetailResponse }) {
  const [page, setPage] = useState(1);
  const { publisherStats, publications, user } = detail;
  if (!publisherStats) return null;
  const metrics = [
    ["Publicaciones activas", publisherStats.activeProperties],
    ["Publicaciones pausadas", publisherStats.pausedProperties],
    ["Vistas", publisherStats.totalViews],
    ["Consultas", publisherStats.totalConsultations],
    ["Favoritos", publisherStats.totalFavorites],
  ] as const;
  const start = (page - 1) * publicationsPerPage;
  const publicationsPath = `/admin?${new URLSearchParams({ tab: "publications", publisherId: user.id })}`;

  return <section className="space-y-4 rounded-xl border bg-background p-5" aria-labelledby="publisher-publications-title">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h2 id="publisher-publications-title" className="text-lg font-semibold">Publicaciones y estadísticas</h2>
        <p className="text-sm text-muted-foreground">Actividad histórica de las publicaciones activas y pausadas.</p>
      </div>
      <Button asChild variant="outline" size="sm"><Link to={publicationsPath}>Ver todas las publicaciones</Link></Button>
    </div>
    <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
      {metrics.map(([label, value]) => <div key={label} className="rounded-lg border p-3">
        <dt className="text-sm text-muted-foreground">{label}</dt>
        <dd className="text-lg font-semibold tabular-nums">{formatNumber.format(value)}</dd>
      </div>)}
    </dl>
    {publications.length ? <>
      <ul className="divide-y border-y">
        {publications.slice(start, start + publicationsPerPage).map((publication) => <li key={publication.id} className="flex flex-wrap justify-between gap-2 py-3">
          <div className="min-w-0">
            <Link className="font-medium wrap-anywhere underline-offset-4 hover:underline focus-visible:underline"
              to={`/admin/properties/${publication.id}`}>{publication.title}</Link>
            <p className="text-sm text-muted-foreground">{[publication.city, publication.province].filter(Boolean).join(", ")}</p>
            <p className="text-sm text-muted-foreground">
              {formatNumber.format(publication.views)} vistas · {formatNumber.format(publication.consultations)} consultas · {formatNumber.format(publication.favorites)} favoritos
            </p>
          </div>
          <span className={`publisher-status self-start is-${publication.publicationStatus}`}>{PUBLICATION_STATUSES[publication.publicationStatus]}</span>
        </li>)}
      </ul>
      <PublicationPagination label="Paginación de publicaciones del usuario" page={page}
        totalPages={Math.ceil(publications.length / publicationsPerPage)} onPageChange={setPage} />
    </> : <p className="text-sm text-muted-foreground">Este publicador no tiene publicaciones activas o pausadas.</p>}
  </section>;
}

function UserDetailContent({ id }: { id: string }) {
  const [result, setResult] = useState<{ detail?: AdminUserDetailResponse; error?: string }>();
  const [retry, setRetry] = useState(0);
  const [historyRevision, setHistoryRevision] = useState(0);
  const [action, setAction] = useState<UserAction>();
  const [fields, setFields] = useState<ProfileCorrectionField[]>([]);
  const [reason, setReason] = useState("");
  const [revocationReason, setRevocationReason] = useState<PublisherRevocationReason | "">("");
  const [observations, setObservations] = useState("");
  const [saving, setSaving] = useState(false);
  const [actionError, setActionError] = useState("");
  const [notice, setNotice] = useState<{ message: string; emailWarning?: string }>();
  const actionTrigger = useRef<HTMLButtonElement | null>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    void adminService.user(id, signal).then(
      (detail) => { if (!signal.aborted) setResult({ detail }); },
      (error: unknown) => { if (!signal.aborted) setResult({ error: adminUserError(error) }); },
    );
    return () => controller.abort();
  }, [id, retry]);

  if (!result) return <CardListSkeleton label="Cargando detalle del usuario..." variant="alerts" count={2} />;
  if (!result.detail) return <ErrorWithRetry message={result.error ?? "No se pudo cargar el usuario."} retry={() => { setResult(undefined); setRetry((value) => value + 1); }} />;

  const { user } = result.detail;
  const name = `${user.firstName} ${user.lastName}`;
  const correction = action === "correction";
  const revocation = action === "revoke";
  const dialog = action && userActions[action];
  const detail = result.detail;
  const availableFields: ProfileCorrectionField[] = ["name", "email", "phone"];
  if (user.publisherProfile) availableFields.push("taxId");
  if (user.publisherProfile?.publisherType === "agency") availableFields.push("agencyName");

  function openAction(next: UserAction, trigger: HTMLButtonElement) {
    actionTrigger.current = trigger;
    setFields([]);
    setReason("");
    setRevocationReason("");
    setObservations("");
    setActionError("");
    setNotice(undefined);
    setAction(next);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!action || saving) return;
    if (correction && (!fields.length || !reason.trim())) {
      setActionError("Seleccioná al menos un dato e ingresá el motivo de la solicitud.");
      return;
    }
    if (revocation && (!revocationReason || (revocationReason === "other" && !reason.trim()))) {
      setActionError(revocationReason ? "Especificá el motivo del retiro." : "Seleccioná un motivo.");
      return;
    }
    setSaving(true);
    setActionError("");
    try {
      if (revocation && revocationReason) {
        const response = await adminService.revokeUserPublishing(id, {
          reason: revocationReason,
          ...(revocationReason === "other" && { otherReason: reason.trim() }),
          ...(observations.trim() && { observations: observations.trim() }),
        });
        setResult({ detail: { ...detail, user: { ...response.user, publisherProfile: null }, publisherStats: null, publications: [] } });
        setNotice(response);
      } else {
        const response = correction
          ? await adminService.requestUserCorrection(id, { fields, reason: reason.trim() })
          : await adminService.sendUserPasswordReset(id);
        setNotice(response);
      }
      setAction(undefined);
      setHistoryRevision((value) => value + 1);
    } catch (error) {
      setActionError(adminUserError(error));
      if (action === "recovery") setHistoryRevision((value) => value + 1);
    } finally {
      setSaving(false);
    }
  }

  return <>
    <section className="admin-user-detail space-y-4 rounded-xl border bg-background p-5" aria-labelledby="user-detail-title">
      <div className="flex flex-wrap justify-between gap-3">
        <div>
          <h1 id="user-detail-title" ref={titleRef} tabIndex={-1} className="text-2xl font-semibold wrap-anywhere">{name}</h1>
          <p className="text-sm text-muted-foreground">Detalle de la cuenta</p>
        </div>
        <AdminUserBadges user={user} />
      </div>
      <AdminUserDetails user={user} taxId={user.publisherProfile?.taxId} />
      <div className="flex flex-wrap gap-2 border-t pt-4">
        <Button variant="outline" onClick={(event) => openAction("correction", event.currentTarget)}>Solicitar corrección de datos</Button>
        {user.accountStatus === "active" && <Button variant="outline" onClick={(event) => openAction("recovery", event.currentTarget)}>
          Enviar enlace de recuperación
        </Button>}
        {user.role === "publisher" && <Button variant="outline" onClick={(event) => openAction("revoke", event.currentTarget)}>
          Quitar permiso de publicador
        </Button>}
      </div>
      {notice && <p role="status" className="admin-success-notice">{notice.message}</p>}
      {notice?.emailWarning && <p role="alert" className="text-sm">{notice.emailWarning}</p>}
    </section>
    <PublisherPublications detail={result.detail} />
    <UserHistory key={historyRevision} id={id} />
    <Dialog open={Boolean(action)} onOpenChange={(open) => { if (!open && !saving) setAction(undefined); }}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto" showCloseButton={false} onCloseAutoFocus={(event) => {
        event.preventDefault();
        const target = actionTrigger.current?.isConnected ? actionTrigger.current : titleRef.current;
        target?.focus({ preventScroll: true });
      }}>
        <DialogHeader>
          <DialogTitle>{dialog?.title}</DialogTitle>
          <DialogDescription className="wrap-anywhere">{revocation
            ? `${name} pasará a ser usuario interesado. Sus publicaciones activas quedarán pausadas.`
            : correction
              ? `La solicitud se enviará a ${user.publisherProfile?.agencyName || name} en sus notificaciones.`
              : `El enlace se enviará al correo registrado ${user.email}.`}</DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={(event) => void submit(event)}>
          {correction && <>
            <fieldset disabled={saving} className="space-y-2">
              <legend className="mb-2 text-sm font-medium">Datos que requieren corrección</legend>
              {availableFields.map((field) => <label key={field} className="flex w-fit cursor-pointer items-center gap-2 text-sm">
                <input type="checkbox" className="size-4 accent-primary" checked={fields.includes(field)}
                  onChange={(event) => setFields((current) => event.target.checked ? [...current, field] : current.filter((value) => value !== field))} />
                {profileCorrectionLabels[field]}
              </label>)}
            </fieldset>
            <label className="grid gap-1.5 text-sm font-medium">
              Motivo de la solicitud
              <textarea required maxLength={1000} rows={4} value={reason} disabled={saving}
                className="rounded-md border bg-transparent p-3 font-normal focus-visible:outline-primary"
                onChange={(event) => setReason(event.target.value)} />
            </label>
          </>}
          {revocation && <>
            <div className="grid min-w-0 gap-1.5 text-sm font-medium">
              <label htmlFor="publisher-revocation-reason">Motivo del retiro</label>
              <Select required value={revocationReason} disabled={saving} onValueChange={(value) => {
                setRevocationReason(value as PublisherRevocationReason);
                setReason("");
              }}>
                <SelectTrigger id="publisher-revocation-reason" className="w-full min-w-0">
                  <SelectValue placeholder="Seleccioná un motivo" />
                </SelectTrigger>
                <SelectContent className="max-w-[var(--radix-select-trigger-width)]">
                  {Object.entries(publisherRevocationReasonLabels).map(([value, label]) =>
                    <SelectItem key={value} value={value}>{label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            {revocationReason === "other" && <label className="grid gap-1.5 text-sm font-medium">
              Especificá el motivo
              <textarea required maxLength={1000} rows={3} value={reason} disabled={saving}
                className="rounded-md border bg-transparent p-3 font-normal focus-visible:outline-primary"
                onChange={(event) => setReason(event.target.value)} />
            </label>}
            <label className="grid gap-1.5 text-sm font-medium">
              Observaciones internas (opcional)
              <textarea maxLength={1000} rows={3} value={observations} disabled={saving}
                className="rounded-md border bg-transparent p-3 font-normal focus-visible:outline-primary"
                onChange={(event) => setObservations(event.target.value)} />
            </label>
          </>}
          <FieldError>{actionError}</FieldError>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setAction(undefined)} disabled={saving}>Cancelar</Button>
            <Button type="submit" disabled={saving}>{saving ? (revocation ? "Retirando permiso..." : "Enviando...") : dialog?.submit}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  </>;
}

export default function AdminUserDetail() {
  const { id } = useParams();
  return <div className="publisher-dashboard-page admin-dashboard-page">
    <HeaderUser />
    <BotonVolver fallbackTo={usersPath} />
    <main className="page-content admin-dashboard space-y-4">
      {id && <UserDetailContent key={id} id={id} />}
    </main>
  </div>;
}
