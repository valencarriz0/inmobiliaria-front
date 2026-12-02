import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Building2, CalendarDays, Mail, MoreVertical, Phone, Shield, ShieldCheck, UserCheck, UserRound, UserX, UsersRound } from "lucide-react";
import ActivityCard from "../../components/ActivityCard";
import { CardListSkeleton } from "../../components/LoadingSkeletons";
import { PublicationPagination } from "../../components/PublicationSearchControls";
import { SearchTextInput } from "../../components/SearchTextInput";
import SortControl from "../../components/SortControl";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "../../components/ui/alert-dialog";
import { Button } from "../../components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "../../components/ui/dropdown-menu";
import { FieldError } from "../../components/ui/field-error";
import { Input } from "../../components/ui/input";
import { useLiveSearchText } from "../../hooks/use-live-search-text";
import { adminService } from "../../services/adminService";
import { adminRoleLabels, adminUserError } from "../../lib/admin-user";
import type { AdminListedUser, AdminUser, AdminUserSort, Pagination } from "../../types/admin";

const dateFormat = new Intl.DateTimeFormat("es-AR", { dateStyle: "medium", timeZone: "America/Argentina/Buenos_Aires" });
const sortOptions = [["recent", "Más recientes"], ["oldest", "Más antiguos"], ["alphabetical", "Apellido de A a Z"]] as const;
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
  const menuTriggers = useRef(new Map<string, HTMLButtonElement>());
  const disableMenuTrigger = useRef<HTMLButtonElement | undefined>(undefined);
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
    <div role="search" aria-label="Buscar usuarios" className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 border-b pb-6">
      <SearchTextInput ref={searchInput} label="Buscar usuarios por nombre, apellido o correo" placeholder="Nombre o correo"
        maxLength={100} value={searchText.text} onChange={searchText.setText} />
      <Button type="button" variant="outline" aria-label="Limpiar búsqueda" className="h-12 bg-background font-normal shadow-none"
        disabled={!searchText.text && !hasFilters} onClick={clearSearch}>Limpiar</Button>
      <div className="col-span-full grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <label className="grid min-w-0 gap-1.5 text-sm font-medium">
          Rol
          <select className="h-9 rounded-md border bg-background px-3" value={role}
            onChange={(event) => updateFilters({ role: event.target.value as UserFilters["role"] })}>
            <option value="">Todos los roles</option>
            {Object.entries(adminRoleLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <label className="grid min-w-0 gap-1.5 text-sm font-medium">
          Estado de la cuenta
          <select className="h-9 rounded-md border bg-background px-3" value={status}
            onChange={(event) => updateFilters({ status: event.target.value as UserFilters["status"] })}>
            <option value="">Todos los estados</option>
            <option value="active">Activo</option>
            <option value="disabled">Deshabilitado</option>
          </select>
        </label>
        <label className="grid min-w-0 gap-1.5 text-sm font-medium">
          Fecha de registro desde
          <Input type="date" value={registeredFrom} max={registeredTo || "9999-12-31"} aria-invalid={invalidDates || undefined}
            onChange={(event) => updateFilters({ registeredFrom: event.target.value })} />
        </label>
        <label className="grid min-w-0 gap-1.5 text-sm font-medium">
          Fecha de registro hasta
          <Input type="date" value={registeredTo} min={registeredFrom || undefined} max="9999-12-31" aria-invalid={invalidDates || undefined}
            onChange={(event) => updateFilters({ registeredTo: event.target.value })} />
        </label>
      </div>
      {invalidDates && <p role="alert" className="col-span-full text-sm text-destructive">La fecha desde debe ser anterior o igual a la fecha hasta.</p>}
    </div>
    <div className="my-4 flex flex-wrap items-center justify-between gap-3">
      <p role="status" className="text-sm text-muted-foreground">
        {total === undefined ? "" : `${total} ${total === 1 ? "usuario" : "usuarios"}`}
      </p>
      <SortControl label="Ordenar usuarios" value={request.sort} options={sortOptions}
        onChange={(sort) => setRequest((previous) => ({ ...previous, sort, page: 1 }))} />
    </div>

    <FieldError>{statusError}</FieldError>
    {invalidDates ? null : !current ? <CardListSkeleton label="Cargando usuarios..." variant="alerts" count={4} /> : current.error ? (
      <div className="publisher-empty-state publisher-consultation-error" role="alert"><span>{current.error}</span><Button variant="outline" onClick={() => setRequest((previous) => ({ ...previous }))}>Reintentar</Button></div>
    ) : current.users.length === 0 ? (
      <div className="publisher-empty-state" role="status"><UsersRound size={22} aria-hidden="true" /><span>{request.q || hasFilters ? "No hay usuarios que coincidan con la búsqueda." : "No hay usuarios para mostrar."}</span></div>
    ) : <div className="grid content-start gap-4">
      {current.users.map((user) => <ActivityCard
        key={user.id}
        className="admin-user-card"
        heading="h3"
        icon={<span className="text-sm font-semibold">{initials(user)}</span>}
        title={`${user.firstName} ${user.lastName}`}
        status={<AdminUserBadges user={user} />}
        actions={<>
          <Button asChild variant="outline" size="sm"><Link to={`/admin/users/${user.id}`} aria-label={`Ver detalle de ${user.firstName} ${user.lastName}`}>Ver detalle</Link></Button>
          {user.role !== "admin" && <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              className="ml-auto"
              type="button"
              variant="ghost"
              aria-label={`Acciones para ${user.firstName} ${user.lastName}`}
              disabled={saving}
              ref={(button) => {
                if (button) menuTriggers.current.set(user.id, button);
                else menuTriggers.current.delete(user.id);
              }}
            >
              <MoreVertical aria-hidden="true" /> Acciones
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {user.accountStatus === "active" ? (
              <DropdownMenuItem variant="destructive" className="admin-destructive-action" onSelect={() => {
                disableMenuTrigger.current = menuTriggers.current.get(user.id);
                setDisableError("");
                setDisabling(user);
              }}>
                <UserX aria-hidden="true" />Deshabilitar
              </DropdownMenuItem>
            ) : (
              <DropdownMenuItem onSelect={() => void changeStatus(user.id, "active")}>
                <UserCheck aria-hidden="true" />Reactivar
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
          </DropdownMenu>}
        </>}
      >
        <AdminUserDetails user={user} />
      </ActivityCard>)}
    </div>}
    <PublicationPagination label="Paginación de usuarios" page={request.page} totalPages={current?.pagination?.totalPages ?? 0}
      onPageChange={(page) => setRequest((previous) => ({ ...previous, page }))} />

    <AlertDialog open={Boolean(disabling)} onOpenChange={(open) => { if (!open && !saving) setDisabling(null); }}>
      <AlertDialogContent onCloseAutoFocus={(event) => {
        event.preventDefault();
        disableMenuTrigger.current?.focus({ preventScroll: true });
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
