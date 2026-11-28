import { useEffect, useRef, useState } from "react";
import { CalendarDays, Mail, MoreVertical, Pencil, Phone, UserCheck, UserX, UsersRound } from "lucide-react";
import { CardListSkeleton } from "../../components/LoadingSkeletons";
import SortControl from "../../components/SortControl";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "../../components/ui/alert-dialog";
import { Button } from "../../components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "../../components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "../../components/ui/dropdown-menu";
import { FieldError } from "../../components/ui/field-error";
import { Input } from "../../components/ui/input";
import { Label } from "../../components/ui/label";
import { adminService } from "../../services/adminService";
import type { AdminUser, AdminUserSort } from "../../types/admin";

const errorMessage = (error: unknown) => error instanceof Error ? error.message : "No se pudo completar la operación.";
const roleLabels: Record<AdminUser["role"], string> = { interested: "Interesado", publisher: "Publicador" };
const dateFormat = new Intl.DateTimeFormat("es-AR", { day: "2-digit", month: "short", year: "numeric" });
const sortOptions = [["recent", "Más recientes"], ["oldest", "Más antiguas"], ["alphabetical", "Apellido de A a Z"]] as const;

function initials(user: AdminUser) {
  return `${user.firstName.charAt(0)}${user.lastName.charAt(0)}`.toUpperCase();
}

export function AdminUsersSection() {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [sort, setSort] = useState<AdminUserSort>("recent");
  const [retry, setRetry] = useState(0);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<AdminUser | null>(null);
  const [disabling, setDisabling] = useState<AdminUser | null>(null);
  const [error, setError] = useState("");
  const [editError, setEditError] = useState("");
  const [disableError, setDisableError] = useState("");
  const [savingUserId, setSavingUserId] = useState<string | null>(null);
  const menuTriggers = useRef(new Map<string, HTMLButtonElement>());
  const disableMenuTrigger = useRef<HTMLButtonElement | undefined>(undefined);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    setLoading(true);
    setError("");
    void adminService.users({ page: "1", limit: "20", sort }, signal)
      .then((result) => { if (!signal.aborted) setUsers(result.users); })
      .catch((reason: unknown) => { if (!signal.aborted) setError(errorMessage(reason)); })
      .finally(() => { if (!signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [sort, retry]);

  const openEditor = (user: AdminUser) => {
    setEditError("");
    setEditing({ ...user });
  };

  const save = async () => {
    if (!editing || savingUserId) return;
    setSavingUserId(editing.id);
    setEditError("");
    try {
      const result = await adminService.updateUser(editing.id, {
        firstName: editing.firstName,
        lastName: editing.lastName,
        phone: editing.phone,
      });
      setUsers((items) => items.map((item) => item.id === result.user.id ? result.user : item));
      setEditing(null);
      if (sort === "alphabetical") setRetry((value) => value + 1);
    } catch (reason) {
      setEditError(errorMessage(reason));
    } finally {
      setSavingUserId(null);
    }
  };

  const changeStatus = async (userId: string, status: AdminUser["accountStatus"]) => {
    if (savingUserId) return;
    const isDisabling = status === "disabled";
    const setStatusError = isDisabling ? setDisableError : setError;
    setSavingUserId(userId);
    setStatusError("");
    try {
      const result = isDisabling
        ? await adminService.disableUser(userId)
        : await adminService.reactivateUser(userId);
      setUsers((items) => items.map((item) => item.id === result.user.id ? result.user : item));
      if (isDisabling) setDisabling(null);
    } catch (reason) {
      setStatusError(errorMessage(reason));
    } finally {
      setSavingUserId(null);
    }
  };

  return <section className="admin-management-panel admin-users-panel" aria-labelledby="admin-users-title">
    <div className="publisher-panel-heading">
      <div><h2 id="admin-users-title">Gestión de cuentas</h2><p>Usuarios interesados y publicadores registrados</p></div>
      {users.length > 0 && <SortControl label="Ordenar usuarios" value={sort} options={sortOptions} onChange={setSort} />}
    </div>

    {error && <div className="publisher-empty-state publisher-consultation-error" role="alert"><span>{error}</span><Button variant="outline" onClick={() => setRetry((value) => value + 1)}>Reintentar</Button></div>}
    {loading ? <CardListSkeleton label="Cargando usuarios..." variant="listings" count={4} /> : !error && users.length === 0 ? (
      <div className="publisher-empty-state" role="status"><UsersRound size={22} /><span>No hay usuarios para mostrar.</span></div>
    ) : !error && <div className="publisher-listing-list admin-user-list">
      {users.map((user) => <article className="publisher-listing-card admin-user-card" key={user.id}>
        <span className="publisher-avatar admin-user-avatar" aria-hidden="true">{initials(user)}</span>
        <div className="publisher-listing-copy admin-user-copy">
          <strong>{user.firstName} {user.lastName}</strong>
          <div className="admin-user-details">
            <span><Mail size={14} aria-hidden="true" />{user.email}</span>
            <span><Phone size={14} aria-hidden="true" />{user.phone || "Sin teléfono"}</span>
            <span><CalendarDays size={14} aria-hidden="true" />Desde {dateFormat.format(new Date(user.createdAt))}</span>
          </div>
        </div>
        <div className="publisher-listing-meta admin-user-meta">
          <span className={`publisher-operation-badge admin-role-badge is-${user.role}`}>{roleLabels[user.role]}</span>
          <span className={`publisher-status ${user.accountStatus === "active" ? "is-active" : "is-disabled"}`}>{user.accountStatus === "active" ? "Activo" : "Deshabilitado"}</span>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                className="publisher-listing-menu-trigger"
                type="button"
                aria-label={`Acciones para ${user.firstName} ${user.lastName}`}
                disabled={savingUserId === user.id}
                ref={(button) => {
                  if (button) menuTriggers.current.set(user.id, button);
                  else menuTriggers.current.delete(user.id);
                }}
              >
                <MoreVertical size={19} aria-hidden="true" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={() => openEditor(user)}><Pencil />Editar datos</DropdownMenuItem>
              {user.accountStatus === "active" ? (
                <DropdownMenuItem variant="destructive" className="admin-disable-user-action" onSelect={() => {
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
          </DropdownMenu>
        </div>
      </article>)}
    </div>}

    <AlertDialog open={Boolean(disabling)} onOpenChange={(open) => { if (!open && !savingUserId) setDisabling(null); }}>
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
          <AlertDialogCancel disabled={Boolean(savingUserId)}>Cancelar</AlertDialogCancel>
          <AlertDialogAction
            className="admin-disable-user-action bg-destructive text-destructive-foreground hover:bg-destructive/90"
            disabled={Boolean(savingUserId)}
            onClick={(event) => {
              event.preventDefault();
              if (disabling) void changeStatus(disabling.id, "disabled");
            }}
          >
            {savingUserId ? "Procesando..." : "Deshabilitar"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>

    <Dialog open={Boolean(editing)} onOpenChange={(open) => { if (!open && !savingUserId) setEditing(null); }}>
      <DialogContent className="admin-user-dialog">
        <DialogHeader><DialogTitle>Editar usuario</DialogTitle><DialogDescription>Actualizá los datos personales de la cuenta.</DialogDescription></DialogHeader>
        {editing && <form className="admin-user-form" onSubmit={(event) => { event.preventDefault(); void save(); }}>
          <div><Label htmlFor="admin-user-first-name">Nombre</Label><Input id="admin-user-first-name" value={editing.firstName} onChange={(event) => setEditing({ ...editing, firstName: event.target.value })} disabled={Boolean(savingUserId)} /></div>
          <div><Label htmlFor="admin-user-last-name">Apellido</Label><Input id="admin-user-last-name" value={editing.lastName} onChange={(event) => setEditing({ ...editing, lastName: event.target.value })} disabled={Boolean(savingUserId)} /></div>
          <div><Label htmlFor="admin-user-phone">Teléfono</Label><Input id="admin-user-phone" value={editing.phone ?? ""} onChange={(event) => setEditing({ ...editing, phone: event.target.value || null })} disabled={Boolean(savingUserId)} /></div>
          <FieldError>{editError}</FieldError>
          <DialogFooter><Button type="button" variant="outline" onClick={() => setEditing(null)} disabled={Boolean(savingUserId)}>Cancelar</Button><Button type="submit" disabled={Boolean(savingUserId)}>{savingUserId ? "Guardando..." : "Guardar cambios"}</Button></DialogFooter>
        </form>}
      </DialogContent>
    </Dialog>
  </section>;
}
