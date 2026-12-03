import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Building2, CalendarDays, Eye, Mail, Phone, Shield, ShieldCheck, UserCheck, UserRound, UserX, UsersRound } from "lucide-react";
import ActivityCard from "../../components/ActivityCard";
import { CardListSkeleton } from "../../components/LoadingSkeletons";
import { PublicationPagination, PublicationSearchForm, PublicationSearchSelect } from "../../components/PublicationSearchControls";
import { SearchTextInput } from "../../components/SearchTextInput";
import SortControl from "../../components/SortControl";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "../../components/ui/alert-dialog";
import { Button } from "../../components/ui/button";
import { FieldError } from "../../components/ui/field-error";
import { Input } from "../../components/ui/input";
import { useLiveSearchText } from "../../hooks/use-live-search-text";
import { adminService } from "../../services/adminService";
import { adminRoleLabels, adminUserError } from "../../lib/admin-user";
import type { AdminListedUser, AdminUser, AdminUserSort, Pagination } from "../../types/admin";

const dateFormat = new Intl.DateTimeFormat("es-AR", { dateStyle: "medium", timeZone: "America/Argentina/Buenos_Aires" });
const roleOptions = Object.entries(adminRoleLabels) as [AdminUser["role"], string][];
const statusOptions = [["active", "Activo"], ["disabled", "Deshabilitado"]] as const;
const sortOptions = [["recent", "Más recientes"], ["oldest", "Más antiguos"], ["alphabetical", "Apellido de A a Z"]] as const;
const dateFilterClass = "h-12 border-border bg-background px-3.5 text-sm text-foreground shadow-none dark:scheme-dark";
type UserFilters = { role: AdminUser["role"] | ""; status: AdminUser["accountStatus"] | ""; registeredFrom: string; registeredTo: string };
const emptyFilters: UserFilters = { role: "", status: "", registeredFrom: "", registeredTo: "" };
type UsersRequest = UserFilters & { q: string; sort: AdminUserSort; page: number };
type UsersResult = { request: UsersRequest; users: AdminListedUser[]; pagination?: Pagination; error?: string };

function initials(user: AdminUser) {
  return `${user.firstName.charAt(0)}${user.lastName.charAt(0)}`.toUpperCase();
}

export function AdminUserDetails({ user, taxId }: { user: AdminListedUser; taxId?: string }) {
  const profile = user.role === "publisher" ? user.publisherProfile : null;
  return <dl className="admin-card-details">
    <div>
      <dt><Mail size={14} aria-hidden="true" />Correo electrónico</dt>
      <dd>{user.email}</dd>
    </div>
    <div>
      <dt><Phone size={14} aria-hidden="true" />Teléfono</dt>
      <dd>{user.phone || "Sin teléfono"}</dd>
    </div>
    <div>
      <dt><CalendarDays size={14} aria-hidden="true" />Fecha de registro</dt>
      <dd><time dateTime={user.createdAt}>{dateFormat.format(new Date(user.createdAt))}</time></dd>
    </div>
    <div>
      <dt>{user.emailVerifiedAt ? <ShieldCheck size={14} aria-hidden="true" /> : <Shield size={14} aria-hidden="true" />}Verificación del correo</dt>
      <dd>{user.emailVerifiedAt ? "Verificado" : "Sin verificar"}</dd>
    </div>
    {profile && <div>
      <dt>{profile.publisherType === "agency" ? <Building2 size={14} aria-hidden="true" /> : <UserRound size={14} aria-hidden="true" />}{profile.publisherType === "agency" ? "Inmobiliaria" : "Tipo de publicador"}</dt>
      <dd>{profile.publisherType === "agency" ? profile.agencyName || "Sin nombre registrado" : "Propietario particular"}</dd>
    </div>}
    {taxId && <div><dt>CUIT/CUIL</dt><dd>{taxId}</dd></div>}
  </dl>;
}

export function AdminUserBadges({ user }: { user: AdminUser }) {
  return <div className="flex flex-wrap gap-2 max-[420px]:basis-full">
    <span className={`publisher-operation-badge admin-role-badge is-${user.role}`}>{adminRoleLabels[user.role]}</span>
    <span className={`publisher-status is-${user.accountStatus}`}>{user.accountStatus === "active" ? "Activo" : "Deshabilitado"}</span>
  </div>;
}

export function AdminUsersSection() {
  const [request, setRequest] = useState<UsersRequest>({ ...emptyFilters, q: "", sort: "recent", page: 1 });
  const [result, setResult] = useState<UsersResult>();
  const [disabling, setDisabling] = useState<AdminUser | null>(null);
  const [statusError, setStatusError] = useState("");
  const [disableError, setDisableError] = useState("");
  const [saving, setSaving] = useState(false);
  const searchInput = useRef<HTMLInputElement>(null);
  const disableTrigger = useRef<HTMLButtonElement>(null);
  const applySearch = useCallback((q: string) => {
    setRequest((current) => current.q === q ? current : { ...current, q, page: 1 });
    setStatusError("");
  }, []);
  const searchText = useLiveSearchText(request.q, applySearch);
  const waitingForText = searchText.pending;
  const { role, status, registeredFrom, registeredTo } = request;
  const invalidDates = Boolean(registeredFrom && registeredTo && registeredFrom > registeredTo);
  const hasFilters = Boolean(role || status || registeredFrom || registeredTo);
  const current = !waitingForText && result?.request === request ? result : undefined;
  const total = current?.pagination?.total;

  useEffect(() => {
    if (waitingForText || invalidDates) return;
    const controller = new AbortController();
    const { signal } = controller;
    const { q, page, sort, role, status, registeredFrom, registeredTo } = request;
    void adminService.users({
      ...(q && { q }), ...(role && { role }), ...(status && { status }),
      ...(registeredFrom && { registeredFrom }), ...(registeredTo && { registeredTo }), page: String(page), limit: "20", sort,
    }, signal).then((response) => {
      if (signal.aborted) return;
      const lastPage = Math.max(1, response.pagination.totalPages || 0);
      if (page > lastPage && response.users.length === 0) {
        setRequest((previous) => previous === request ? { ...previous, page: lastPage } : previous);
        return;
      }
      setResult({ ...response, request });
    }).catch((reason: unknown) => { if (!signal.aborted) setResult({ request, users: [], error: adminUserError(reason) }); });
    return () => controller.abort();
  }, [request, waitingForText, invalidDates]);

  const clearSearch = () => {
    searchText.reset();
    setRequest((previous) => ({ ...previous, ...emptyFilters, q: "", page: 1 }));
    setStatusError("");
    searchInput.current?.focus();
  };

  const updateFilters = (filters: Partial<UserFilters>) => {
    setRequest((previous) => ({ ...previous, ...filters, page: 1 }));
    setStatusError("");
  };

  const changeStatus = async (userId: string, status: AdminUser["accountStatus"]) => {
    if (saving) return;
    const isDisabling = status === "disabled";
    setSaving(true);
    setStatusError("");
    setDisableError("");
    try {
      const { user } = isDisabling
        ? await adminService.disableUser(userId)
        : await adminService.reactivateUser(userId);
      setResult((previous) => previous?.request === request ? {
        ...previous,
        users: previous.users.map((item) => item.id === user.id ? { ...item, accountStatus: user.accountStatus } : item),
      } : previous);
      setRequest((current) => current === request && (!current.status || current.status === user.accountStatus) ? current : { ...current });
      if (isDisabling) setDisabling(null);
    } catch (reason) {
      const showError = isDisabling ? setDisableError : setStatusError;
      showError(adminUserError(reason));
    } finally {
      setSaving(false);
    }
  };

  return <section className="admin-management-panel admin-users-panel" aria-labelledby="admin-users-title">
    <div className="publisher-panel-heading">
      <div><h2 id="admin-users-title">Gestión de cuentas</h2><p>Usuarios registrados en InmuConnect</p></div>
    </div>
    <PublicationSearchForm label="Buscar usuarios" clearLabel="Limpiar búsqueda" clearDisabled={!searchText.text && !hasFilters}
      columns="items-end sm:grid-cols-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(8.75rem,1fr)_minmax(8.75rem,1fr)_minmax(8rem,1fr)_minmax(8rem,1fr)_minmax(9.75rem,1fr)_auto]"
      onClear={clearSearch}
      advanced={invalidDates && <p role="alert" className="mt-3 text-sm text-destructive">La fecha desde debe ser anterior o igual a la fecha hasta.</p>}>
      <div className="col-span-full min-w-0 sm:col-span-2 lg:col-span-1">
        <SearchTextInput ref={searchInput} label="Buscar usuarios por nombre, apellido o correo" placeholder="Nombre o correo"
          maxLength={100} value={searchText.text} onChange={searchText.setText} />
      </div>
      <PublicationSearchSelect label="Rol" emptyLabel="Todos los roles" value={role} options={roleOptions}
        onChange={(role) => updateFilters({ role })} />
      <PublicationSearchSelect label="Estado" emptyLabel="Todos los estados" value={status} options={statusOptions}
        onChange={(status) => updateFilters({ status })} />
      <label className="grid min-w-0 gap-1.5 text-sm text-muted-foreground">
        <span>Registro desde</span>
        <Input type="date" aria-label="Fecha de registro desde" className={dateFilterClass}
          value={registeredFrom} max={registeredTo || "9999-12-31"} aria-invalid={invalidDates || undefined}
          onChange={(event) => updateFilters({ registeredFrom: event.target.value })} />
      </label>
      <label className="grid min-w-0 gap-1.5 text-sm text-muted-foreground">
        <span>Registro hasta</span>
        <Input type="date" aria-label="Fecha de registro hasta" className={dateFilterClass}
          value={registeredTo} min={registeredFrom || undefined} max="9999-12-31" aria-invalid={invalidDates || undefined}
          onChange={(event) => updateFilters({ registeredTo: event.target.value })} />
      </label>
      <SortControl inSearch label="Ordenar usuarios" value={request.sort} options={sortOptions}
        onChange={(sort) => setRequest((previous) => ({ ...previous, sort, page: 1 }))} />
    </PublicationSearchForm>
    <p role="status" className="my-4 text-sm text-muted-foreground">
      {total === undefined ? "" : `${total} ${total === 1 ? "usuario" : "usuarios"}`}
    </p>

    <FieldError>{statusError}</FieldError>
    {invalidDates ? null : !current ? <CardListSkeleton label="Cargando usuarios..." variant="alerts" count={4} /> : current.error ? (
      <div className="publisher-empty-state publisher-consultation-error" role="alert"><span>{current.error}</span><Button variant="outline" onClick={() => setRequest((previous) => ({ ...previous }))}>Reintentar</Button></div>
    ) : current.users.length === 0 ? (
      <div className="publisher-empty-state" role="status"><UsersRound size={22} aria-hidden="true" /><span>{request.q || hasFilters ? "No hay usuarios que coincidan con la búsqueda." : "No hay usuarios para mostrar."}</span></div>
    ) : <div className="grid content-start gap-4">
      {current.users.map((user) => {
        const active = user.accountStatus === "active";
        const name = `${user.firstName} ${user.lastName}`;
        return <ActivityCard
          key={user.id}
          className="admin-user-card"
          heading="h3"
          icon={<span className="text-sm font-semibold">{initials(user)}</span>}
          title={name}
          status={<AdminUserBadges user={user} />}
          actions={<div className="ml-auto flex flex-wrap justify-end gap-2">
            {user.role !== "admin" && <Button type="button" variant="ghost" size="sm" disabled={saving}
              className={active ? "admin-destructive-action text-destructive hover:bg-destructive/10 hover:text-destructive dark:hover:bg-destructive/10" : undefined}
              onClick={(event) => {
                if (!active) {
                  void changeStatus(user.id, "active");
                  return;
                }
                disableTrigger.current = event.currentTarget;
                setDisableError("");
                setDisabling(user);
              }}>
              {active ? <><UserX aria-hidden="true" /> Deshabilitar</> : <><UserCheck aria-hidden="true" /> Reactivar</>}
            </Button>}
            <Button asChild variant="outline" size="sm">
              <Link to={`/admin/users/${user.id}`} aria-label={`Ver detalle de ${name}`}><Eye aria-hidden="true" /> Ver detalle</Link>
            </Button>
          </div>}
        >
          <AdminUserDetails user={user} />
        </ActivityCard>;
      })}
    </div>}
    <PublicationPagination label="Paginación de usuarios" page={request.page} totalPages={current?.pagination?.totalPages ?? 0}
      onPageChange={(page) => setRequest((previous) => ({ ...previous, page }))} />

    <AlertDialog open={Boolean(disabling)} onOpenChange={(open) => { if (!open && !saving) setDisabling(null); }}>
      <AlertDialogContent onCloseAutoFocus={(event) => {
        event.preventDefault();
        const target = disableTrigger.current?.isConnected ? disableTrigger.current : searchInput.current;
        target?.focus({ preventScroll: true });
      }}>
        <AlertDialogHeader>
          <AlertDialogTitle>¿Deshabilitar esta cuenta?</AlertDialogTitle>
          <AlertDialogDescription>
            {disabling ? `${disabling.firstName} ${disabling.lastName}` : "Esta persona"} perderá el acceso a su cuenta hasta que la reactives.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <FieldError>{disableError}</FieldError>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={saving}>Cancelar</AlertDialogCancel>
          <AlertDialogAction
            className="admin-destructive-action bg-destructive text-destructive-foreground hover:bg-destructive/90"
            disabled={saving}
            onClick={(event) => {
              event.preventDefault();
              if (disabling) void changeStatus(disabling.id, "disabled");
            }}
          >
            {saving ? "Procesando..." : "Deshabilitar"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </section>;
}
