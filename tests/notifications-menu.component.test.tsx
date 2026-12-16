import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { paginationFor } from "./pagination-fixtures";
import NotificationsMenu from "../src/components/NotificationsMenu";

const useAuthMock = vi.hoisted(() => vi.fn());
const listMock = vi.hoisted(() => vi.fn());
const readMock = vi.hoisted(() => vi.fn());
const readAllMock = vi.hoisted(() => vi.fn());
const navigateMock = vi.hoisted(() => vi.fn());

vi.mock("../src/hooks/use-auth", () => ({ useAuth: useAuthMock }));
vi.mock("../src/services/notificationService", () => ({
  notificationService: { list: listMock, read: readMock, readAll: readAllMock },
}));
vi.mock("react-router-dom", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react-router-dom")>()),
  useNavigate: () => navigateMock,
}));

const notification = {
  id: "notification-1",
  type: "new_publisher_application",
  title: "Nueva solicitud de publicador",
  message: "Hay una solicitud pendiente de revisión.",
  consultationId: null,
  publisherApplicationId: "application-1",
  searchAlertId: null,
  propertyId: null,
  readAt: null,
  createdAt: "2026-10-21T10:00:00.000Z",
};

describe("NotificationsMenu del administrador", () => {
  afterEach(() => vi.clearAllMocks());

  it("reutiliza la página recién cargada al abrir y marca como leída una solicitud antes de ir al panel", async () => {
    useAuthMock.mockReturnValue({ user: { id: "admin-1", role: "admin" } });
    listMock.mockResolvedValue({ notifications: [notification], unreadCount: 1, pagination: paginationFor(1, 1, 8) });
    readMock.mockResolvedValue({ notification: { ...notification, readAt: "2026-10-21T11:00:00.000Z" } });
    const user = userEvent.setup();

    render(<MemoryRouter><NotificationsMenu /></MemoryRouter>);
    expect(await screen.findByRole("button", { name: "Notificaciones: 1 sin leer" })).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Notificaciones: 1 sin leer" }));
    expect(listMock).toHaveBeenCalledOnce();
    await user.click(await screen.findByRole("menuitem", { name: /Nueva solicitud de publicador/ }));

    await waitFor(() => expect(readMock).toHaveBeenCalledWith("notification-1"));
    expect(navigateMock).toHaveBeenCalledWith("/admin?tab=applications");
  });

  it("muestra la etiqueta Nueva solo mientras la notificación está sin leer", async () => {
    useAuthMock.mockReturnValue({ user: { id: "admin-1", role: "admin" } });
    const readAt = "2026-10-21T11:00:00.000Z";
    const earlier = { ...notification, id: "notification-2", title: "Aviso anterior", readAt };
    const pagination = paginationFor(2, 1, 8);
    listMock.mockResolvedValue({ notifications: [notification, earlier], unreadCount: 1, pagination });
    readAllMock.mockImplementationOnce(async () => {
      listMock.mockResolvedValue({ notifications: [{ ...notification, readAt }, earlier], unreadCount: 0, pagination });
    });
    const user = userEvent.setup();
    render(<MemoryRouter><NotificationsMenu /></MemoryRouter>);

    await user.click(await screen.findByRole("button", { name: "Notificaciones: 1 sin leer" }));
    const unreadItem = await screen.findByRole("menuitem", { name: /Nueva solicitud de publicador/ });
    expect(within(unreadItem).getByText("Nueva", { exact: true })).toBeTruthy();
    expect(within(screen.getByRole("menuitem", { name: /Aviso anterior/ })).queryByText("Nueva", { exact: true })).toBeNull();

    await user.click(screen.getByRole("menuitem", { name: "Marcar todas" }));
    const updatedItem = await screen.findByRole("menuitem", { name: /Nueva solicitud de publicador/ });
    expect(within(updatedItem).queryByText("Nueva", { exact: true })).toBeNull();
    expect(readAllMock).toHaveBeenCalledOnce();
  });
});

it("actualiza el rol de la sesión al recibir el aviso de retiro y abre el perfil", async () => {
  const refreshUser = vi.fn();
  useAuthMock.mockReturnValue({ user: { id: "publisher-1", role: "publisher" }, refreshUser });
  const revocation = {
    ...notification, type: "publishing_revoked", title: "Permisos de publicación retirados",
    message: "Tu cuenta ahora es de interesado.", publisherApplicationId: null,
  };
  listMock.mockResolvedValue({ notifications: [revocation], unreadCount: 9, pagination: paginationFor(9, 1, 8), latestPermissionChange: "publishing_revoked" });
  readMock.mockResolvedValue({ notification: revocation });
  const user = userEvent.setup();
  render(<MemoryRouter><NotificationsMenu /></MemoryRouter>);

  const menu = await screen.findByRole("button", { name: "Notificaciones: 9 sin leer" });
  expect(refreshUser).toHaveBeenCalled();
  await user.click(menu);
  await user.click(await screen.findByRole("menuitem", { name: /Permisos de publicación retirados/ }));
  await waitFor(() => expect(navigateMock).toHaveBeenCalledWith("/profile"));
  expect(readMock).toHaveBeenCalledWith(revocation.id);
});

it("pagina las notificaciones con el teclado y conserva el contador global", async () => {
  useAuthMock.mockReturnValue({ user: { id: "admin-1", role: "admin" } });
  listMock.mockImplementation(async ({ page }) => ({
    notifications: [{ ...notification, title: page === 1 ? "Aviso reciente" : "Aviso anterior" }],
    pagination: paginationFor(9, page, 8), unreadCount: 9,
  }));
  const user = userEvent.setup();
  render(<MemoryRouter><NotificationsMenu /></MemoryRouter>);
  const trigger = await screen.findByRole("button", { name: "Notificaciones: 9 sin leer" });
  trigger.focus();
  await user.keyboard("{Enter}");
  expect(await screen.findByText("Aviso reciente")).toBeTruthy();
  expect(screen.getByText("Página 1 de 2")).toBeTruthy();
  screen.getByRole("menuitem", { name: "Siguiente" }).focus();
  await user.keyboard("{Enter}");
  expect(await screen.findByText("Aviso anterior")).toBeTruthy();
  expect(screen.getByText("Página 2 de 2")).toBeTruthy();
  expect(screen.getByRole("menuitem", { name: "Siguiente" }).getAttribute("aria-disabled")).toBe("true");
  expect(listMock).toHaveBeenLastCalledWith({ page: 2 }, expect.any(AbortSignal));
  await user.keyboard("{Escape}");
  expect(screen.getByRole("button", { name: "Notificaciones: 9 sin leer" })).toBeTruthy();
});
