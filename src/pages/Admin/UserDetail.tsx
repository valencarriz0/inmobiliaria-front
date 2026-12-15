import { useCallback, useRef, useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowRight, ChevronRight, CircleAlert, ClipboardPen, Clock3, Eye, Heart, History, House, ImageIcon, Mail, MessageCircle, Pause, ShieldMinus } from "lucide-react";
import ActivityCard from "../../components/ActivityCard";
import BotonVolver from "../../components/BotonVolver";
import HeaderUser from "../../components/HeaderUser";
import { CardListSkeleton } from "../../components/LoadingSkeletons";
import PaginationControls from "../../components/PaginationControls";
import { Badge } from "../../components/ui/badge";
import { Button } from "../../components/ui/button";
import { neutralButtonHover } from "../../components/ui/button-variants";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "../../components/ui/dialog";
import { FieldError } from "../../components/ui/field-error";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../../components/ui/select";
import { Skeleton, SkeletonStatus } from "../../components/ui/skeleton";
import { SuccessNotice } from "../../components/ui/success-notice";
import { Textarea } from "../../components/ui/textarea";
import { PUBLICATION_STATUSES } from "../../constants/property";
import { adminUserError, profileCorrectionLabels, publisherRevocationHistoryLabels, publisherRevocationReasonLabels } from "../../lib/admin-user";
import { formatPublicLocation } from "../../lib/formatters";
import { publisherApplicationStatusLabels } from "../../lib/publisher-application";
import { usePageRequest } from "../../hooks/use-page-request";
import { adminService } from "../../services/adminService";
import type { AdminUserDetail, AdminUserDetailResponse, AdminUserHistoryEntry, ProfileCorrectionField, PublisherRevocationReason } from "../../types/admin";
import { AdminUserBadges, AdminUserDetails } from "./AdminSections";
import "../Publisher/HomePublisher.css";
import "./AdminDashboard.css";

const historyLabels = {
  disabled: "Deshabilitación de cuenta",
  reactivated: "Reactivación de cuenta",
  password_reset_requested: "Solicitud de recuperación de contraseña",
  correction_requested: "Solicitud de corrección de datos",
  publishing_revoked: "Retiro de permisos de publicación",
  publisher_application_rejected: "Solicitud de publicador rechazada",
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
const sectionTitleClass = "font-grotesk text-lg leading-tight font-semibold tracking-tight";
const sectionIconClass = "grid size-10 shrink-0 place-items-center rounded-xl bg-accent text-accent-foreground";
const emptyStateClass = "rounded-lg border border-dashed border-border px-4 py-5 text-sm text-foreground/70";
const actionButtonClass = "max-[460px]:w-full max-[460px]:justify-start";
const outlineButtonClass = `dark:border-border/60 ${neutralButtonHover}`;
const outlineActionButtonClass = `${actionButtonClass} ${outlineButtonClass}`;

function ErrorWithRetry({ message, retry }: { message: string; retry: () => void }) {
  return <div className="flex flex-wrap items-center gap-3">
    <FieldError variant="banner" className="mt-0 min-w-0 flex-1 basis-52 wrap-anywhere">{message}</FieldError>
    <Button variant="outline" size="sm" className={outlineButtonClass} onClick={retry}>Reintentar</Button>
  </div>;
}

function UserHistory({ id, version }: { id: string; version: number }) {
  const [page, setPage] = useState(1);
  const load = useCallback((signal: AbortSignal) => adminService.userHistory(id, page, signal), [id, page]);
  const { data, loading, error, refresh } = usePageRequest(load, {
    page, onPageChange: setPage, errorMessage: adminUserError, version,
  });

  return <section className="admin-user-detail-panel space-y-4" aria-labelledby="user-history-title">
    <header className="flex items-center gap-3">
      <span className={sectionIconClass}><History size={18} aria-hidden="true" /></span>
      <h2 id="user-history-title" className={sectionTitleClass}>Historial administrativo</h2>
    </header>
    {loading ? <SkeletonStatus label="Cargando historial administrativo..." className="space-y-2 border-t pt-4">
      <Skeleton className="h-4 w-56 max-w-full" />
      <Skeleton className="h-3 w-40 max-w-full" />
    </SkeletonStatus>
      : error ? <ErrorWithRetry message={error} retry={refresh} />
      : data && (data.history.length ? <>
        <ol className="divide-y border-y border-border">
          {data.history.map((entry) => <li key={`${entry.action}-${entry.id}`} className="space-y-3 py-4">
            <div className="space-y-1">
              <p className="text-sm font-semibold">{historyLabels[entry.action]}</p>
              <p className="text-xs text-foreground/70 wrap-anywhere">
                {entry.admin.firstName} {entry.admin.lastName} · <time dateTime={entry.createdAt}>{dateAndTime.format(new Date(entry.createdAt))}</time>
              </p>
            </div>
            {entry.action === "correction_requested" && entry.details && <div className="space-y-2 rounded-lg bg-foreground/5 px-3 py-2.5 text-sm">
              <ul aria-label="Datos que requieren corrección" className="flex flex-wrap gap-1.5">
                {entry.details.fields.map((field) => <li key={field}>
                  <Badge variant="outline" className="bg-background">{profileCorrectionLabels[field]}</Badge>
                </li>)}
              </ul>
              <p className="whitespace-pre-wrap wrap-anywhere">{entry.details.reason}</p>
            </div>}
            {entry.action === "publishing_revoked" && entry.details && <dl className="space-y-2 rounded-lg bg-foreground/5 px-3 py-2.5 text-sm">
              <div><dt className="text-xs font-medium text-foreground/70">Motivo</dt><dd>{publisherRevocationHistoryLabels[entry.details.reason]}</dd></div>
              {entry.details.otherReason && <div><dt className="text-xs font-medium text-foreground/70">Detalle del motivo</dt>
                <dd className="whitespace-pre-wrap wrap-anywhere">{entry.details.otherReason}</dd></div>}
              {entry.details.observations && <div><dt className="text-xs font-medium text-foreground/70">Observaciones internas</dt>
                <dd className="whitespace-pre-wrap wrap-anywhere">{entry.details.observations}</dd></div>}
            </dl>}
            {entry.action === "publisher_application_rejected" && entry.details.rejectionReason && <dl className="rounded-lg bg-foreground/5 px-3 py-2.5 text-sm">
              <dt className="text-xs font-medium text-foreground/70">Motivo del rechazo</dt>
              <dd className="whitespace-pre-wrap wrap-anywhere">{entry.details.rejectionReason}</dd>
            </dl>}
          </li>)}
        </ol>
        <PaginationControls label="Paginación del historial administrativo" page={page} totalPages={data.pagination.totalPages}
          onPageChange={setPage} buttonClassName={neutralButtonHover} />
      </> : <p className={emptyStateClass}>Todavía no hay acciones administrativas registradas.</p>)}
  </section>;
}

function PublisherPublications({ detail, page, onPageChange, loading, error, retry }: {
  detail: AdminUserDetailResponse;
  page: number;
  onPageChange: (page: number) => void;
  loading: boolean;
  error?: string;
  retry: () => void;
}) {
  const { publisherStats, publications, user } = detail;
  if (!publisherStats) return null;
  const metrics = [
    ["Publicaciones activas", publisherStats.activeProperties, House, "active"],
    ["Publicaciones pausadas", publisherStats.pausedProperties, Pause, "paused"],
    ["Vistas", publisherStats.totalViews, Eye],
    ["Consultas", publisherStats.totalConsultations, MessageCircle],
    ["Favoritos", publisherStats.totalFavorites, Heart],
  ] as const;
  const publicationsPath = `/admin?${new URLSearchParams({ tab: "publications", publisherId: user.id })}`;

  return <section className="admin-user-detail-panel admin-user-publications space-y-4" aria-labelledby="publisher-publications-title">
    <header className="flex flex-wrap items-start justify-between gap-3">
      <div className="flex min-w-0 items-start gap-3">
        <span className={sectionIconClass}><House size={18} aria-hidden="true" /></span>
        <div className="min-w-0 space-y-1">
          <h2 id="publisher-publications-title" className={sectionTitleClass}>Publicaciones y estadísticas</h2>
          <p className="text-sm text-foreground/70">Actividad histórica de las publicaciones activas y pausadas.</p>
        </div>
      </div>
      <Button asChild variant="outline" size="sm" className={outlineActionButtonClass}>
        <Link to={publicationsPath}>Ver todas las publicaciones <ArrowRight aria-hidden="true" /></Link>
      </Button>
    </header>
    <dl className="admin-user-metrics">
      {metrics.map(([label, value, Icon, status]) => <div key={label} className="admin-user-metric" data-status={status}>
        <dt>
          <span className="admin-user-metric-icon" aria-hidden="true"><Icon size={13} /></span>
          {label}
        </dt>
        <dd>{formatNumber.format(value)}</dd>
      </div>)}
    </dl>
    {loading ? <CardListSkeleton label="Cargando publicaciones del usuario..." variant="listings" count={2} />
      : error ? <ErrorWithRetry message={error} retry={retry} />
      : publications.length ? <>
      <ul className="grid gap-2">
        {publications.map(({ id, title, city, province, publicationStatus }) => {
          const location = formatPublicLocation({ city: city ?? undefined, province: province ?? undefined });
          return (
            <li key={id}>
              <Link
                to={`/admin/properties/${id}`}
                state={{ adminUserId: user.id }}
                aria-label={title}
                className="group block rounded-[var(--tab-card-radius)] outline-none focus-visible:ring-[3px] focus-visible:ring-ring/60"
              >
                <ActivityCard
                  compact
                  className="p-3 transition-colors group-hover:border-foreground/30 group-hover:bg-foreground/5 [&_h3]:line-clamp-2 [&_h3]:leading-snug"
                  icon={<ImageIcon size={18} />}
                  iconClassName="bg-foreground/5 text-foreground/70"
                  title={title}
                  summary={<div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className={`publisher-status is-${publicationStatus}`}>{PUBLICATION_STATUSES[publicationStatus]}</span>
                    {location && <span className="min-w-0 text-xs text-foreground/70 wrap-anywhere">{location}</span>}
                  </div>}
                  status={<ChevronRight className="size-4 shrink-0 self-center text-foreground/60" aria-hidden="true" />}
                />
              </Link>
            </li>
          );
        })}
      </ul>
      <PaginationControls label="Paginación de publicaciones del usuario" page={page}
        totalPages={detail.pagination.totalPages} onPageChange={onPageChange} buttonClassName={neutralButtonHover} />
    </> : <p className={emptyStateClass}>Este publicador no tiene publicaciones activas o pausadas.</p>}
  </section>;
}

function UserDetailContent({ id }: { id: string }) {
  const [page, setPage] = useState(1);
  const [revokedUser, setRevokedUser] = useState<AdminUserDetail>();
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

  const load = useCallback((signal: AbortSignal) => adminService.user(id, signal, page === 1 ? undefined : page), [id, page]);
  const { data, previousData, loading, error, refresh } = usePageRequest(load, {
    page, onPageChange: setPage, errorMessage: adminUserError,
  });
  const detail = data ?? previousData;

  if (!detail && loading) return <CardListSkeleton label="Cargando detalle del usuario..." variant="alerts" count={2} />;
  if (!detail) return <div className="admin-user-detail-panel">
    <ErrorWithRetry message={error ?? "No se pudo cargar el usuario."} retry={refresh} />
  </div>;

  const user = revokedUser ?? detail.user;
  const pendingApplication = detail.pendingPublisherApplication;
  const name = `${user.firstName} ${user.lastName}`;
  const initials = `${user.firstName.trim().charAt(0)}${user.lastName.trim().charAt(0)}`.toLocaleUpperCase("es-AR");
  const correction = action === "correction";
  const revocation = action === "revoke";
  const dialog = action && userActions[action];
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
        setRevokedUser({ ...response.user, publisherProfile: null });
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
    <section className="admin-user-detail admin-user-detail-panel space-y-4" aria-labelledby="user-detail-title">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-[1_1_12rem] items-center gap-3">
          <span aria-hidden="true" className={`${sectionIconClass} text-sm font-semibold`}>{initials}</span>
          <div className="min-w-0 space-y-1">
            <h1 id="user-detail-title" ref={titleRef} tabIndex={-1} className="font-grotesk text-2xl leading-tight font-semibold wrap-anywhere tracking-tight">{name}</h1>
            <p className="text-sm text-foreground/70">Detalle de la cuenta</p>
          </div>
        </div>
        <AdminUserBadges user={user} />
      </header>
      <AdminUserDetails user={user} taxId={user.publisherProfile?.taxId} />
      <div className="flex flex-wrap gap-2 border-t border-border pt-4">
        <Button variant="outline" size="sm" className={outlineActionButtonClass} onClick={(event) => openAction("correction", event.currentTarget)}>
          <ClipboardPen aria-hidden="true" /> Solicitar corrección de datos
        </Button>
        {user.accountStatus === "active" && <Button variant="outline" size="sm" className={outlineActionButtonClass} onClick={(event) => openAction("recovery", event.currentTarget)}>
          <Mail aria-hidden="true" /> Enviar enlace de recuperación
        </Button>}
        {user.role === "publisher" && <Button variant="ghost-destructive" size="sm"
          className={actionButtonClass}
          onClick={(event) => openAction("revoke", event.currentTarget)}>
          <ShieldMinus aria-hidden="true" /> Quitar permiso de publicador
        </Button>}
      </div>
      {notice && <div className="space-y-2">
        <SuccessNotice>{notice.message}</SuccessNotice>
        {notice.emailWarning && <p role="alert" className="flex items-start gap-2 rounded-md border border-border bg-foreground/5 px-3 py-2 text-sm wrap-anywhere">
          <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" /><span>{notice.emailWarning}</span>
        </p>}
      </div>}
    </section>
    {pendingApplication && <ActivityCard
      compact
      heading="h2"
      className="admin-application-card is-pending"
      icon={<Clock3 size={18} aria-hidden="true" />}
      title="Solicitud de publicador"
      status={<span className="publisher-status admin-application-status is-pending">{publisherApplicationStatusLabels.pending}</span>}
      summary={<p className="mt-1 text-sm text-muted-foreground">
        Enviada el <time dateTime={pendingApplication.createdAt}>{dateAndTime.format(new Date(pendingApplication.createdAt))}</time>
      </p>}
      actions={<Button asChild variant="outline" size="sm" className={`ml-auto ${outlineButtonClass}`}>
        <Link to={`/admin?${new URLSearchParams({ tab: "applications", applicationId: pendingApplication.id })}`}>
          Ver solicitud <ArrowRight aria-hidden="true" />
        </Link>
      </Button>}
    />}
    {!revokedUser && <PublisherPublications detail={detail} page={page} onPageChange={setPage} loading={loading} error={error} retry={refresh} />}
    <UserHistory version={historyRevision} id={id} />
    <Dialog open={Boolean(action)} onOpenChange={(open) => { if (!open && !saving) setAction(undefined); }}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto rounded-xl p-4 sm:p-6" showCloseButton={false} onCloseAutoFocus={(event) => {
        event.preventDefault();
        const target = actionTrigger.current?.isConnected ? actionTrigger.current : titleRef.current;
        target?.focus({ preventScroll: true });
      }}>
        <DialogHeader className="text-left">
          <DialogTitle className={sectionTitleClass}>{dialog?.title}</DialogTitle>
          <DialogDescription className="text-foreground/70 wrap-anywhere">{revocation
            ? `${name} pasará a ser usuario interesado. Sus publicaciones activas quedarán pausadas.`
            : correction
              ? `La solicitud se enviará a ${user.publisherProfile?.agencyName || name} en sus notificaciones.`
              : `El enlace se enviará al correo registrado ${user.email}.`}</DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={(event) => void submit(event)}>
          {correction && <>
            <fieldset disabled={saving} className="min-w-0">
              <legend className="mb-2 text-sm font-medium">Datos que requieren corrección</legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {availableFields.map((field) => <label key={field} className="flex min-w-0 cursor-pointer items-center gap-2 rounded-md border border-border px-3 py-2 text-sm has-checked:bg-accent/25 has-disabled:cursor-not-allowed has-disabled:opacity-50">
                  <input type="checkbox" className="size-4 shrink-0 accent-primary" checked={fields.includes(field)}
                    onChange={(event) => setFields((current) => event.target.checked ? [...current, field] : current.filter((value) => value !== field))} />
                  {profileCorrectionLabels[field]}
                </label>)}
              </div>
            </fieldset>
            <label className="grid gap-1.5 text-sm font-medium">
              Motivo de la solicitud
              <Textarea required maxLength={1000} rows={4} value={reason} disabled={saving}
                className="field-sizing-fixed border-border font-normal"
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
                <SelectTrigger id="publisher-revocation-reason" className="w-full min-w-0 border-border">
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
              <Textarea required maxLength={1000} rows={3} value={reason} disabled={saving}
                className="field-sizing-fixed border-border font-normal"
                onChange={(event) => setReason(event.target.value)} />
            </label>}
            <label className="grid gap-1.5 text-sm font-medium">
              Observaciones internas (opcional)
              <Textarea maxLength={1000} rows={3} value={observations} disabled={saving}
                className="field-sizing-fixed border-border font-normal"
                onChange={(event) => setObservations(event.target.value)} />
            </label>
          </>}
          <FieldError variant="banner">{actionError}</FieldError>
          <DialogFooter className="border-t border-border pt-4">
            <Button type="button" variant="outline" className={outlineButtonClass} onClick={() => setAction(undefined)} disabled={saving}>Cancelar</Button>
            <Button type="submit" variant={revocation ? "destructive" : "default"}
              className={revocation ? "destructive-action dark:bg-destructive" : neutralButtonHover}
              disabled={saving}>{saving ? (revocation ? "Retirando permiso..." : "Enviando...") : dialog?.submit}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  </>;
}

export default function AdminUserDetail() {
  const { id } = useParams();
  return <div className="publisher-dashboard-page admin-dashboard-page admin-user-detail-page">
    <HeaderUser />
    <BotonVolver fallbackTo={usersPath} buttonClassName={neutralButtonHover} />
    <main className="page-content space-y-4">
      {id && <UserDetailContent key={id} id={id} />}
    </main>
  </div>;
}
