import { Bell } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { notificationService, type AppNotification } from "../services/notificationService";
import { notificationDestination, notifyNotificationsUpdated } from "../lib/notification";
import { useAuth } from "../hooks/use-auth";
import { useNotificationRefresh } from "../hooks/use-notification-refresh";
import { usePageRequest } from "../hooks/use-page-request";
import { formatDate } from "../lib/formatters";
import PaginationControls from "./PaginationControls";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "./ui/dropdown-menu";
import { Skeleton, SkeletonStatus } from "./ui/skeleton";

export default function NotificationsMenu() {
  const { user, refreshUser } = useAuth();
  if (!user) return null;
  return <NotificationInbox key={user.id} publisher={user.role === "publisher"} refreshUser={refreshUser} />;
}

function NotificationInbox({ publisher, refreshUser }: { publisher: boolean; refreshUser: () => Promise<unknown> }) {
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [updating, setUpdating] = useState(false);
  const [actionError, setActionError] = useState("");
  const fetchedAt = useRef(0);
  const load = useCallback(async (signal: AbortSignal) => {
    const response = await notificationService.list({ page }, signal);
    if (!signal.aborted) fetchedAt.current = Date.now();
    return response;
  }, [page]);
  const { data, previousData, loading, error, refresh } = usePageRequest(load, {
    page, onPageChange: setPage, errorMessage: "No se pudieron cargar las notificaciones.",
  });
  const unreadCount = (data ?? previousData)?.unreadCount ?? 0;
  useNotificationRefresh(refresh, { onFocus: true });

  useEffect(() => {
    if (publisher && data?.latestPermissionChange === "publishing_revoked") void refreshUser();
  }, [data?.latestPermissionChange, publisher, refreshUser]);

  const updateReadStatus = async (action: () => Promise<void>) => {
    setUpdating(true);
    setActionError("");
    try {
      await action();
      notifyNotificationsUpdated();
      return true;
    } catch {
      setActionError("No se pudieron actualizar las notificaciones.");
      return false;
    } finally {
      setUpdating(false);
    }
  };

  const open = async (notification: AppNotification) => {
    if (!notification.readAt && notification.type !== "new_consultation") {
      if (!(await updateReadStatus(() => notificationService.read(notification.id)))) return;
    }
    navigate(notificationDestination(notification));
  };

  return <DropdownMenu onOpenChange={(isOpen) => {
    if (isOpen && !loading && Date.now() - fetchedAt.current > 30_000) refresh();
  }}>
    <DropdownMenuTrigger asChild>
      <Button variant="ghost" size="icon" className="relative" aria-label={`Notificaciones${unreadCount ? `: ${unreadCount} sin leer` : ""}`}>
        <Bell className="h-5 w-5 text-muted-foreground" />
        {unreadCount > 0 && <Badge aria-hidden="true" className="absolute -top-1 -right-1 h-4 min-w-4 rounded-full bg-primary px-1 text-[10px] text-primary-foreground">{unreadCount}</Badge>}
      </Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end" className="w-80 max-w-[calc(100vw-2rem)]">
      <div className="flex items-center justify-between px-2">
        <DropdownMenuLabel>Notificaciones</DropdownMenuLabel>
        {unreadCount > 0 && <DropdownMenuItem asChild disabled={updating} onSelect={(event) => {
          event.preventDefault();
          void updateReadStatus(notificationService.readAll);
        }}><Button variant="ghost" size="sm" disabled={updating}>Marcar todas</Button></DropdownMenuItem>}
      </div>
      <DropdownMenuSeparator />
      {actionError && <p role="alert" className="p-3 text-sm">{actionError}</p>}
      {loading ? <SkeletonStatus label="Cargando notificaciones..." className="space-y-3 p-3">
        {[0, 1, 2].map((item) => <div key={item} className="space-y-2"><Skeleton className="h-4 w-2/3" /><Skeleton className="h-3 w-full" /></div>)}
      </SkeletonStatus> : error ? <div className="p-3 text-sm">
        <p role="alert">{error}</p>
        <DropdownMenuItem asChild onSelect={(event) => { event.preventDefault(); refresh(); }}>
          <Button variant="link" size="sm">Reintentar</Button>
        </DropdownMenuItem>
      </div> : data?.notifications.length ? <>
        {data.notifications.map((notification) => {
          const isUnread = !notification.readAt;
          return <DropdownMenuItem key={notification.id} disabled={updating} onSelect={(event) => {
            if (isUnread && notification.type !== "new_consultation") event.preventDefault();
            void open(notification);
          }} className={`flex flex-col items-start gap-1 whitespace-normal py-3 ${isUnread ? "bg-accent/60" : ""}`}>
            <span className="flex w-full items-start justify-between gap-2">
              <span className={`min-w-0 wrap-anywhere ${isUnread ? "font-semibold" : "font-medium"}`}>{notification.title}</span>
              {isUnread && <Badge className="rounded-full">Nueva</Badge>}
            </span>
            {notification.message && <span className="text-xs whitespace-pre-line wrap-anywhere text-muted-foreground">{notification.message}</span>}
            <time className="text-xs text-muted-foreground">{formatDate(notification.createdAt)}</time>
          </DropdownMenuItem>;
        })}
        <PaginationControls inMenu label="Paginación de notificaciones" page={page} totalPages={data.pagination.totalPages} onPageChange={setPage} />
      </> : <p className="p-3 text-sm text-muted-foreground">No tenés notificaciones.</p>}
    </DropdownMenuContent>
  </DropdownMenu>;
}
