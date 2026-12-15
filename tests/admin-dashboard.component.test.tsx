import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { paginationFor } from "./pagination-fixtures";
import AdminDashboard from "../src/pages/Admin/Dashboard";
import AdminPropertyDetail from "../src/pages/Admin/PropertyDetail";
import AdminUserDetail from "../src/pages/Admin/UserDetail";
import PropertyDetailPublisher from "../src/pages/Publisher/PropertyDetailPublisher";
import { mapPublisherProperty } from "../src/lib/publisher-property";
import type { PropertyHistoryEntry } from "../src/types/publisher-property";

const cityStatisticsMock = vi.hoisted(() => vi.fn());
const statisticsMock = vi.hoisted(() => vi.fn());
const propertyMock = vi.hoisted(() => vi.fn());
const adminPropertyHistoryMock = vi.hoisted(() => vi.fn());
const pauseMock = vi.hoisted(() => vi.fn());
const propertiesMock = vi.hoisted(() => vi.fn());
const usersMock = vi.hoisted(() => vi.fn());
const disableUserMock = vi.hoisted(() => vi.fn());
const reactivateUserMock = vi.hoisted(() => vi.fn());
const userDetailMock = vi.hoisted(() => vi.fn());
const userHistoryMock = vi.hoisted(() => vi.fn());
const requestCorrectionMock = vi.hoisted(() => vi.fn());
const revokePublishingMock = vi.hoisted(() => vi.fn());
const sendRecoveryMock = vi.hoisted(() => vi.fn());
const applicationsMock = vi.hoisted(() => vi.fn());
const approveApplicationMock = vi.hoisted(() => vi.fn());
const rejectApplicationMock = vi.hoisted(() => vi.fn());
const publisherPropertyMock = vi.hoisted(() => vi.fn());
const publisherPropertyHistoryMock = vi.hoisted(() => vi.fn());
const publisherConsultationsMock = vi.hoisted(() => vi.fn());
const notificationsMock = vi.hoisted(() => vi.fn());
const readNotificationMock = vi.hoisted(() => vi.fn());

vi.mock("../src/services/adminService", () => ({ adminService: {
  statistics: statisticsMock,
  cityStatistics: cityStatisticsMock,
  properties: propertiesMock,
  users: usersMock,
  disableUser: disableUserMock,
  reactivateUser: reactivateUserMock,
  user: userDetailMock,
  userHistory: userHistoryMock,
  requestUserCorrection: requestCorrectionMock,
  revokeUserPublishing: revokePublishingMock,
  sendUserPasswordReset: sendRecoveryMock,
  property: propertyMock,
  pauseProperty: pauseMock,
  reactivateProperty: vi.fn(),
  deleteProperty: vi.fn(),
  propertyHistory: adminPropertyHistoryMock,
} }));
vi.mock("../src/services/publisherApplicationService", () => ({
  getAdminPublisherApplications: applicationsMock,
  approvePublisherApplication: approveApplicationMock,
  rejectPublisherApplication: rejectApplicationMock,
}));
vi.mock("../src/services/publisherPropertyService", () => ({ publisherPropertyService: { detail: publisherPropertyMock, history: publisherPropertyHistoryMock } }));
vi.mock("../src/services/consultationService", () => ({ consultationService: { publisher: publisherConsultationsMock } }));
vi.mock("../src/services/notificationService", () => ({ notificationService: { list: notificationsMock, read: readNotificationMock } }));
vi.mock("../src/components/HeaderUser", () => ({ default: () => <header>Cabecera</header> }));

const adminUser = {
  id: "u1", firstName: "Ana", lastName: "Pérez", email: "ana@example.com", phone: "2215551212",
  role: "interested", accountStatus: "active", createdAt: "2026-01-10T12:00:00Z",
  emailVerifiedAt: "2026-01-10T12:30:00Z", publisherProfile: null,
};
const pendingApplication = {
  id: "a1", userId: "u1", publisherType: "individual", taxId: "20123456789", agencyName: null, phone: "2215551212",
  status: "pending", reviewedAt: null, reviewedBy: null, rejectionReason: null, applicant: adminUser,
  createdAt: "2026-02-10T12:00:00Z", updatedAt: "2026-02-10T12:00:00Z",
};

const property = {
  id: "p1", title: "Departamento céntrico", description: "Amplio y luminoso",
  operationType: "sale", propertyType: "apartment", publicationStatus: "active", publisherCanPublish: true,
  price: 100000, currency: "USD", totalArea: 80, rooms: 3, bedrooms: 2,
  city: { name: "Córdoba" }, province: { name: "Córdoba" },
  street: "San Martín", streetNumber: "123", images: ["cover.jpg"],
  publisher: { firstName: "Ana", lastName: "Publica", agencyName: "Inmobiliaria Centro" }, latitude: null, longitude: null,
  services: [], amenities: [],
  createdAt: "2026-01-10T12:00:00Z", updatedAt: "2026-01-10T12:00:00Z",
};
const activity = { views: 8, consultations: 2 };

describe("diseño del panel administrador", () => {
  beforeEach(() => {
    adminPropertyHistoryMock.mockResolvedValue({ history: [], pagination: paginationFor(0, 1, 5) });
    publisherPropertyHistoryMock.mockResolvedValue({ history: [], pagination: paginationFor(0, 1, 5) });
    applicationsMock.mockResolvedValue({ applications: [], pagination: paginationFor(0) });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.resetAllMocks();
  });

  it("retira permisos con motivo obligatorio y muestra el nuevo rol y el historial", async () => {
    const publisher = {
      ...adminUser, role: "publisher", publisherProfile: { publisherType: "individual", taxId: "20123456789" },
    };
    const pagination = { page: 1, totalPages: 1 };
    userDetailMock.mockResolvedValue({ user: publisher, publisherStats: null, publications: [], pagination: paginationFor(0, 1, 10) });
    userHistoryMock.mockResolvedValueOnce({ history: [{
      id: "previous-1", action: "publishing_revoked", details: { reason: "user_request" },
      admin: { firstName: "Admin", lastName: "InmuConnect" }, createdAt: "2026-01-09T12:00:00Z",
    }], pagination }).mockResolvedValue({
      history: [{
        id: "revocation-1", action: "publishing_revoked", details: {
          reason: "other", otherReason: "Detalle comunicado", observations: "Nota interna",
        }, admin: { firstName: "Admin", lastName: "InmuConnect" }, createdAt: "2026-01-10T12:00:00Z",
      }], pagination,
    });
    revokePublishingMock.mockResolvedValue({ user: adminUser, message: "Se retiraron los permisos de publicación." });
    const user = userEvent.setup();
    render(<MemoryRouter initialEntries={["/admin/users/u1"]}>
      <Routes><Route path="/admin/users/:id" element={<AdminUserDetail />} /></Routes>
    </MemoryRouter>);

    expect(await screen.findByText("Solicitud del propio usuario")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Quitar permiso de publicador" }));
    const dialog = within(screen.getByRole("dialog", { name: "Quitar permiso de publicador" }));
    const select = dialog.getByRole("combobox", { name: "Motivo del retiro" });
    expect(select.textContent).toBe("Seleccioná un motivo");
    const confirm = dialog.getByRole("button", { name: "Confirmar retiro" });
    await user.click(confirm);
    expect(revokePublishingMock).not.toHaveBeenCalled();
    select.focus();
    await user.keyboard("{Enter}");
    const options = await screen.findAllByRole("option");
    expect(options.map((option) => option.textContent)).toEqual([
      "Información y/o conductas inapropiadas", "Permisos de publicación otorgados por error", "Otro motivo",
    ]);
    await user.click(screen.getByRole("option", { name: "Otro motivo" }));
    await user.click(confirm);
    expect(revokePublishingMock).not.toHaveBeenCalled();

    await user.type(dialog.getByRole("textbox", { name: "Especificá el motivo" }), "Detalle comunicado");
    await user.type(dialog.getByRole("textbox", { name: "Observaciones internas (opcional)" }), "Nota interna");
    await user.click(confirm);
    expect(revokePublishingMock).toHaveBeenCalledWith("u1", {
      reason: "other", otherReason: "Detalle comunicado", observations: "Nota interna",
    });
    expect(await screen.findByText("Interesado")).toBeTruthy();
    expect(await screen.findByText("Retiro de permisos de publicación")).toBeTruthy();
    expect(screen.getByText("Otro motivo")).toBeTruthy();
    expect(screen.getByText("Detalle comunicado")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Quitar permiso de publicador" })).toBeNull();
  });

  it("integra publicaciones, usuarios y solicitudes como tabs con acceso directo", async () => {
    propertiesMock.mockResolvedValue({ properties: [], pagination: paginationFor(0) });
    const otherUser = { ...adminUser, id: "u2", firstName: "Bruno", lastName: "Acosta" };
    const rejectedUser = { ...adminUser, id: "u3", firstName: "Carla", lastName: "Sosa" };
    usersMock.mockResolvedValueOnce({ users: [adminUser, otherUser], pagination: paginationFor(2) })
      .mockResolvedValueOnce({ users: [otherUser, adminUser], pagination: paginationFor(2) });
    const applications = [
      { ...pendingApplication, id: "a2", userId: "u2", status: "approved", createdAt: "2026-02-11T12:00:00Z", applicant: otherUser },
      { ...pendingApplication, id: "a3", userId: "u3", status: "rejected", createdAt: "2026-02-10T13:00:00Z", applicant: rejectedUser },
      pendingApplication,
    ];
    applicationsMock.mockImplementation(async (status, _signal, { sort, page }) => {
      const matches = (status === "all" ? [...applications] : applications.filter((item) => item.status === status)).sort((left, right) =>
        (sort === "oldest" ? 1 : -1) * (Date.parse(left.createdAt) - Date.parse(right.createdAt)));
      return { applications: matches, pagination: paginationFor(matches.length, page) };
    });
    const user = userEvent.setup();
    const { container } = render(<MemoryRouter initialEntries={["/admin?tab=users"]}><AdminDashboard /></MemoryRouter>);

    expect(screen.getByRole("tab", { name: "Usuarios" }).getAttribute("aria-selected")).toBe("true");
    expect(await screen.findByRole("heading", { name: "Gestión de cuentas" })).toBeTruthy();
    expect((await screen.findByText("Ana Pérez")).closest(".admin-user-card")).toBeTruthy();
    expect(propertiesMock).not.toHaveBeenCalled();
    expect(statisticsMock).not.toHaveBeenCalled();
    screen.getByRole("combobox", { name: "Ordenar usuarios" }).focus();
    await user.keyboard("{Enter}");
    await user.click(await screen.findByRole("option", { name: "Apellido de A a Z" }));
    expect(usersMock).toHaveBeenLastCalledWith({ page: "1", limit: "20", sort: "alphabetical" }, expect.any(AbortSignal));
    expect((await screen.findAllByRole("article"))[0].textContent).toContain("Bruno Acosta");

    const applicationsTab = await screen.findByRole("tab", { name: "Solicitudes de publicadores", description: "1 solicitud pendiente" });
    await user.click(applicationsTab);
    expect(screen.getByRole("tab", { name: "Solicitudes de publicadores" }).getAttribute("aria-selected")).toBe("true");
    const cards = await screen.findAllByRole("article");
    expect(cards.map((card) => within(card).getByRole("heading", { level: 3 }).textContent)).toEqual(["Bruno Acosta", "Carla Sosa", "Ana Pérez"]);
    const pendingCard = cards[2];
    expect([...container.querySelectorAll(".admin-application-card.is-pending")]).toEqual([pendingCard]);
    const pendingActions = within(pendingCard);
    const reject = pendingActions.getByRole("button", { name: "Rechazar" });
    const approve = pendingActions.getByRole("button", { name: "Aprobar" });
    expect(pendingActions.getAllByRole("button")).toEqual([reject, approve]);
    expect(reject.parentElement).toBe(approve.parentElement);
    expect(approve.parentElement?.classList.contains("justify-end")).toBe(true);
    expect(approve.parentElement?.parentElement).toBe(pendingCard.lastElementChild);
    expect(applicationsMock).toHaveBeenCalledWith("all", expect.any(AbortSignal), { sort: "recent", page: 1 });
    const statusFilter = screen.getByRole("combobox", { name: "Filtrar solicitudes por estado" });
    expect(statusFilter.textContent).toBe("Todas");
    const applicationSort = screen.getByRole("combobox", { name: "Ordenar solicitudes" });
    expect(applicationSort.textContent).toBe("Más recientes");
    applicationSort.focus();
    await user.keyboard("{Enter}");
    await user.click(await screen.findByRole("option", { name: "Más antiguas" }));
    await waitFor(() => expect(screen.getAllByRole("article")[0].textContent).toContain("Ana Pérez"));

    statusFilter.focus();
    await user.keyboard("{Enter}");
    await user.click(await screen.findByRole("option", { name: "Rechazada" }));
    expect(applicationsMock).toHaveBeenLastCalledWith("rejected", expect.any(AbortSignal), { sort: "oldest", page: 1 });
    expect((await screen.findByRole("article")).textContent).toContain("Carla Sosa");
    expect(screen.queryByRole("button", { name: "Aprobar" })).toBeNull();
    expect(within(applicationsTab).getByText("1")).toBeTruthy();

    statusFilter.focus();
    await user.keyboard("{Enter}");
    await user.click(await screen.findByRole("option", { name: "Todas" }));
    expect(applicationsMock).toHaveBeenLastCalledWith("all", expect.any(AbortSignal), { sort: "oldest", page: 1 });
    expect(await screen.findAllByRole("article")).toHaveLength(3);

    await user.click(screen.getByRole("tab", { name: "Publicaciones" }));
    expect(screen.getByRole("tab", { name: "Publicaciones" }).getAttribute("aria-selected")).toBe("true");
    expect(await screen.findByText("No hay publicaciones que coincidan con la búsqueda.")).toBeTruthy();
    expect(container.querySelector(".admin-publications-panel")).toBeTruthy();
  });

  it("muestra el total de pendientes y detecta solicitudes nuevas desde otra pestaña del panel", async () => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
    vi.spyOn(document, "visibilityState", "get").mockReturnValue("visible");
    usersMock.mockResolvedValue({ users: [], pagination: paginationFor(0) });
    let pendingTotal = 21;
    applicationsMock.mockImplementation(async () => ({
      applications: [pendingApplication], pagination: paginationFor(pendingTotal, 1, 1),
    }));
    render(<MemoryRouter initialEntries={["/admin?tab=users"]}><AdminDashboard /></MemoryRouter>);

    const tab = await screen.findByRole("tab", { name: "Solicitudes de publicadores", description: "21 solicitudes pendientes" });
    expect(within(tab).getByText("21")).toBeTruthy();
    expect(applicationsMock).toHaveBeenCalledExactlyOnceWith("pending", expect.any(AbortSignal), { limit: 1 });

    pendingTotal = 22;
    await act(() => vi.advanceTimersByTimeAsync(30_000));
    expect(within(tab).getByText("22")).toBeTruthy();
  });

  it("actualiza el contador al aprobar o rechazar y lo oculta si no quedan pendientes", async () => {
    const applications = [pendingApplication, {
      ...pendingApplication, id: "a2", userId: "u2", applicant: { ...adminUser, id: "u2", firstName: "Bruno", lastName: "Acosta" },
    }];
    applicationsMock.mockImplementation(async (status, _signal, { limit, page }) => {
      const matches = status === "pending" ? applications.filter((item) => item.status === "pending") : applications;
      return { applications: matches.slice(0, limit), pagination: paginationFor(matches.length, page, limit) };
    });
    approveApplicationMock.mockImplementation(async () => { applications[0] = { ...applications[0], status: "approved" }; });
    rejectApplicationMock.mockImplementation(async () => { applications[1] = { ...applications[1], status: "rejected" }; });
    const user = userEvent.setup();
    render(<MemoryRouter initialEntries={["/admin?tab=applications"]}><AdminDashboard /></MemoryRouter>);

    const tabName = "Solicitudes de publicadores";
    const tab = await screen.findByRole("tab", { name: tabName, description: "2 solicitudes pendientes" });
    const [first] = await screen.findAllByRole("article");
    await user.click(within(first).getByRole("button", { name: "Aprobar" }));
    const approval = screen.getByRole("alertdialog", { name: "¿Aprobar solicitud?" });
    await user.click(within(approval).getByRole("button", { name: "Aprobar" }));
    expect(approveApplicationMock).toHaveBeenCalledWith("a1");
    expect(await screen.findByRole("tab", { name: tabName, description: "1 solicitud pendiente" })).toBe(tab);

    await user.click(await screen.findByRole("button", { name: "Rechazar" }));
    const rejection = screen.getByRole("dialog", { name: "Rechazar solicitud" });
    await user.click(within(rejection).getByRole("button", { name: "Confirmar rechazo" }));
    expect(rejectApplicationMock).toHaveBeenCalledWith("a2", "");
    await waitFor(() => expect(tab.getAttribute("aria-describedby")).toBeNull());
    expect(tab.textContent).toBe(tabName);
  });

  it("busca en todo el listado, vuelve a la primera página y muestra los datos de cada rol", async () => {
    const agency = {
      ...adminUser, id: "u2", firstName: "Bruno", lastName: "Acosta", email: "bruno@example.com",
      role: "publisher", emailVerifiedAt: null,
      publisherProfile: { publisherType: "agency", agencyName: "Inmobiliaria Centro" },
    };
    usersMock.mockImplementation(async ({ q, page }) => {
      if (q === "acosta") return { users: [agency], pagination: { page: 1, limit: 20, total: 1, totalPages: 1 } };
      if (q) return { users: [], pagination: { page: 1, limit: 20, total: 0, totalPages: 0 } };
      return { users: page === "1" ? [adminUser] : [agency], pagination: { page: Number(page), limit: 20, total: 21, totalPages: 2 } };
    });
    const user = userEvent.setup();
    render(<MemoryRouter initialEntries={["/admin?tab=users"]}><AdminDashboard /></MemoryRouter>);

    const interestedCard = within(await screen.findByRole("article"));
    expect(interestedCard.getByText("Correo electrónico")).toBeTruthy();
    expect(interestedCard.getByText("Fecha de registro")).toBeTruthy();
    expect(interestedCard.getByText("Verificado")).toBeTruthy();
    expect(interestedCard.getByText("Interesado").classList.contains("is-interested")).toBe(true);
    await user.click(screen.getByRole("button", { name: "Siguiente" }));
    expect(await screen.findByText("Página 2 de 2")).toBeTruthy();

    const search = screen.getByRole("searchbox", { name: /buscar usuarios/iu });
    await user.type(search, "acosta");
    await waitFor(() => expect(usersMock).toHaveBeenLastCalledWith({ q: "acosta", page: "1", limit: "20", sort: "recent" }, expect.any(AbortSignal)));
    const publisherCard = within(await screen.findByRole("article"));
    expect(publisherCard.getByText("Inmobiliaria Centro")).toBeTruthy();
    expect(publisherCard.getByText("Sin verificar")).toBeTruthy();
    expect(publisherCard.getByText("Publicador").classList.contains("is-publisher")).toBe(true);
    expect(screen.queryByRole("navigation", { name: "Paginación de usuarios" })).toBeNull();

    await user.type(search, " inexistente");
    expect(await screen.findByText("No hay usuarios que coincidan con la búsqueda.")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Limpiar búsqueda" }));
    expect(await screen.findByText("Ana Pérez")).toBeTruthy();
    expect(usersMock).toHaveBeenLastCalledWith({ page: "1", limit: "20", sort: "recent" }, expect.any(AbortSignal));
    expect(document.activeElement).toBe(search);
  });

  it("pide confirmación antes de deshabilitar o reactivar una cuenta y permite reintentar si falla", async () => {
    usersMock.mockResolvedValue({ users: [adminUser], pagination: paginationFor(1) });
    disableUserMock
      .mockRejectedValueOnce(new Error("No se pudo deshabilitar la cuenta."))
      .mockImplementationOnce(async () => {
        const user = { ...adminUser, accountStatus: "disabled" };
        usersMock.mockResolvedValue({ users: [user], pagination: paginationFor(1) });
        return { user };
      });
    reactivateUserMock
      .mockRejectedValueOnce(new Error("No se pudo reactivar la cuenta."))
      .mockImplementationOnce(async () => {
        usersMock.mockResolvedValue({ users: [adminUser], pagination: paginationFor(1) });
        return { user: adminUser };
      });
    const user = userEvent.setup();
    render(<MemoryRouter initialEntries={["/admin?tab=users"]}><AdminDashboard /></MemoryRouter>);

    const card = within(await screen.findByRole("article"));
    const disableButton = card.getByRole("button", { name: "Deshabilitar" });
    const detailLink = card.getByRole("link", { name: "Ver detalle de Ana Pérez" });
    expect(disableButton.nextElementSibling).toBe(detailLink);
    expect(detailLink.querySelector('svg[aria-hidden="true"]')).toBeTruthy();
    await user.click(disableButton);

    const dialog = within(await screen.findByRole("alertdialog", { name: "¿Deshabilitar esta cuenta?" }));
    expect(dialog.getByText(/Ana Pérez perderá el acceso/)).toBeTruthy();
    const cancel = dialog.getByRole("button", { name: "Cancelar" });
    expect(document.activeElement).toBe(cancel);
    expect(disableUserMock).not.toHaveBeenCalled();
    await user.click(cancel);
    expect(screen.queryByRole("alertdialog")).toBeNull();
    await waitFor(() => expect(document.activeElement).toBe(disableButton));
    expect(card.getByText("Activo")).toBeTruthy();
    expect(disableUserMock).not.toHaveBeenCalled();

    await user.keyboard("{Enter}");
    const confirmation = within(await screen.findByRole("alertdialog"));
    await user.click(confirmation.getByRole("button", { name: "Deshabilitar" }));
    expect((await confirmation.findByRole("alert")).textContent).toBe("No se pudo deshabilitar la cuenta.");
    expect(disableUserMock).toHaveBeenNthCalledWith(1, adminUser.id);

    await user.click(confirmation.getByRole("button", { name: "Deshabilitar" }));
    expect(disableUserMock).toHaveBeenNthCalledWith(2, adminUser.id);
    expect(await card.findByText("Deshabilitado")).toBeTruthy();
    expect(screen.queryByRole("alertdialog")).toBeNull();

    const reactivateButton = card.getByRole("button", { name: "Reactivar" });
    await user.click(reactivateButton);
    const reactivation = within(await screen.findByRole("alertdialog", { name: "¿Reactivar esta cuenta?" }));
    expect(reactivation.getByText("Ana Pérez recuperará el acceso a su cuenta.")).toBeTruthy();
    expect(reactivateUserMock).not.toHaveBeenCalled();
    await user.click(reactivation.getByRole("button", { name: "Cancelar" }));
    expect(screen.queryByRole("alertdialog")).toBeNull();
    await waitFor(() => expect(document.activeElement).toBe(reactivateButton));
    expect(card.getByText("Deshabilitado")).toBeTruthy();
    expect(reactivateUserMock).not.toHaveBeenCalled();

    await user.keyboard("{Enter}");
    const reactivateConfirmation = within(await screen.findByRole("alertdialog", { name: "¿Reactivar esta cuenta?" }));
    const confirmReactivation = reactivateConfirmation.getByRole("button", { name: "Reactivar" });
    await user.click(confirmReactivation);
    expect((await reactivateConfirmation.findByRole("alert")).textContent).toBe("No se pudo reactivar la cuenta.");
    expect(reactivateUserMock).toHaveBeenNthCalledWith(1, adminUser.id);

    await user.click(confirmReactivation);
    expect(reactivateUserMock).toHaveBeenNthCalledWith(2, adminUser.id);
    expect(await card.findByText("Activo")).toBeTruthy();
    expect(screen.queryByRole("alertdialog")).toBeNull();
  });

  it("combina filtros y permite solicitar correcciones desde el detalle del publicador", async () => {
    const publisher = {
      ...adminUser, role: "publisher",
      publisherProfile: { publisherType: "agency", agencyName: "Inmobiliaria Oeste", taxId: "30123456789" },
    };
    const pagination = { page: 1, totalPages: 1, total: 1, limit: 20 };
    usersMock.mockResolvedValue({ users: [publisher], pagination });
    userDetailMock.mockResolvedValue({
      user: publisher, publisherStats: { activeProperties: 1, pausedProperties: 0, totalViews: 8, totalConsultations: 2, totalFavorites: 1 },
      pagination: paginationFor(1, 1, 10),
      publications: [{ ...property, views: 8, consultations: 2, favorites: 1, city: "Córdoba", province: "Córdoba" }],
    });
    userHistoryMock
      .mockResolvedValueOnce({ history: [], pagination })
      .mockResolvedValue({ history: [{
        id: "event-1", action: "correction_requested", admin: { firstName: "Nora", lastName: "Gómez" },
        createdAt: "2026-02-01T14:00:00Z", details: { fields: ["taxId"], reason: "Revisá el CUIT." },
      }], pagination });
    requestCorrectionMock.mockResolvedValue({ message: "Solicitud de corrección enviada." });
    sendRecoveryMock.mockResolvedValue({ message: "Enlace de recuperación enviado." });
    const user = userEvent.setup();
    render(<MemoryRouter initialEntries={["/admin?tab=users"]}><Routes>
      <Route path="/admin" element={<AdminDashboard />} />
      <Route path="/admin/users/:id" element={<AdminUserDetail />} />
    </Routes></MemoryRouter>);

    screen.getByRole("combobox", { name: "Rol" }).focus();
    await user.keyboard("{Enter}");
    await user.click(await screen.findByRole("option", { name: "Publicador" }));
    screen.getByRole("combobox", { name: "Estado" }).focus();
    await user.keyboard("{Enter}");
    await user.click(await screen.findByRole("option", { name: "Activo" }));
    fireEvent.change(screen.getByLabelText("Fecha de registro desde"), { target: { value: "2026-01-01" } });
    fireEvent.change(screen.getByLabelText("Fecha de registro hasta"), { target: { value: "2026-02-01" } });
    await waitFor(() => expect(usersMock).toHaveBeenLastCalledWith({
      role: "publisher", status: "active", registeredFrom: "2026-01-01", registeredTo: "2026-02-01", page: "1", limit: "20", sort: "recent",
    }, expect.any(AbortSignal)));

    await user.click(await screen.findByRole("link", { name: "Ana Pérez", exact: true }));
    expect(await screen.findByText("30123456789")).toBeTruthy();
    expect(screen.getByRole("link", { name: property.title }).getAttribute("href")).toBe("/admin/properties/p1");
    expect(await screen.findByText("Todavía no hay acciones administrativas registradas.")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Solicitar corrección de datos" }));
    const dialog = within(screen.getByRole("dialog"));
    await user.click(dialog.getByRole("checkbox", { name: "CUIT/CUIL" }));
    await user.type(dialog.getByLabelText("Motivo de la solicitud"), "Revisá el CUIT.");
    await user.click(dialog.getByRole("button", { name: "Solicitar corrección" }));
    expect(requestCorrectionMock).toHaveBeenCalledWith(publisher.id, { fields: ["taxId"], reason: "Revisá el CUIT." });
    expect(await screen.findByText("Solicitud de corrección enviada.")).toBeTruthy();
    const history = within(screen.getByRole("region", { name: "Historial administrativo" }));
    expect(await history.findByText(/Nora Gómez/)).toBeTruthy();
    expect(history.getByText("Revisá el CUIT.")).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "Enviar enlace de recuperación" }));
    const recovery = within(screen.getByRole("dialog"));
    expect(recovery.getByText(/ana@example.com/)).toBeTruthy();
    await user.click(recovery.getByRole("button", { name: "Enviar enlace" }));
    expect(sendRecoveryMock).toHaveBeenCalledWith(publisher.id);
    expect(await screen.findByText("Enlace de recuperación enviado.")).toBeTruthy();
  });

  it("muestra los rechazos de solicitudes de publicador en el historial del usuario", async () => {
    const reviewedAt = "2026-02-01T14:00:00.000Z";
    const admin = { id: "admin-1", firstName: "Nora", lastName: "Gómez" };
    userDetailMock.mockResolvedValue({ user: adminUser, pendingPublisherApplication: null, publisherStats: null, publications: [], pagination: paginationFor(0, 1, 10) });
    userHistoryMock.mockResolvedValue({
      history: [
        { id: "a2", action: "publisher_application_rejected", details: { rejectionReason: "El CUIT es incorrecto." }, admin, createdAt: reviewedAt },
        { id: "a1", action: "publisher_application_rejected", details: { rejectionReason: null }, admin, createdAt: "2026-01-15T14:00:00.000Z" },
      ],
      pagination: { page: 1, limit: 20, total: 2, totalPages: 1 },
    });
    render(<MemoryRouter initialEntries={["/admin/users/u1"]}><Routes>
      <Route path="/admin/users/:id" element={<AdminUserDetail />} />
    </Routes></MemoryRouter>);

    const history = within(await screen.findByRole("region", { name: "Historial administrativo" }));
    expect(await history.findAllByText("Solicitud de publicador rechazada")).toHaveLength(2);
    const [withReason, withoutReason] = history.getAllByRole("listitem");
    expect(within(withReason).getByText(/Nora Gómez/)).toBeTruthy();
    expect(withReason.querySelector("time")?.dateTime).toBe(reviewedAt);
    expect(within(withReason).getByText("El CUIT es incorrecto.")).toBeTruthy();
    expect(within(withoutReason).queryByText("Motivo del rechazo")).toBeNull();
    expect(screen.queryByRole("link", { name: "Ver solicitud" })).toBeNull();
  });

  it("muestra la solicitud pendiente del usuario y abre esa solicitud aunque no figure en la primera página", async () => {
    const target = { ...pendingApplication, id: "d13ebc1c-a4a0-4d2f-bbfc-8b8e3ca2a621" };
    const otherApplication = { ...pendingApplication, id: "a2", applicant: { ...adminUser, firstName: "Bruno", lastName: "Acosta" } };
    userDetailMock.mockResolvedValue({
      user: adminUser,
      pendingPublisherApplication: { id: target.id, createdAt: target.createdAt },
      publisherStats: null,
      publications: [],
      pagination: paginationFor(0),
    });
    userHistoryMock.mockResolvedValue({ history: [], pagination: paginationFor(0) });
    applicationsMock.mockImplementation(async (_status, _signal, { applicationId, limit, page }) => {
      if (applicationId === target.id) return { applications: [target], pagination: paginationFor(1, page, limit) };
      return { applications: [otherApplication], pagination: paginationFor(21, page, limit) };
    });
    const user = userEvent.setup();
    render(<MemoryRouter initialEntries={["/admin/users/u1"]}><Routes>
      <Route path="/admin/users/:id" element={<AdminUserDetail />} />
      <Route path="/admin" element={<AdminDashboard />} />
    </Routes></MemoryRouter>);

    const notice = await screen.findByRole("article");
    expect(within(notice).getByRole("heading", { name: "Solicitud de publicador" })).toBeTruthy();
    expect(within(notice).getByText("Pendiente")).toBeTruthy();
    expect(notice.querySelector("time")?.dateTime).toBe(target.createdAt);
    await user.click(within(notice).getByRole("link", { name: "Ver solicitud" }));

    const [application] = await screen.findAllByRole("article");
    expect(within(application).getByRole("heading", { name: "Ana Pérez" })).toBeTruthy();
    expect(within(application).getByRole("button", { name: "Aprobar" })).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "Bruno Acosta" })).toBeNull();
    expect(applicationsMock).toHaveBeenCalledWith("all", expect.any(AbortSignal), { applicationId: target.id, sort: "recent", page: 1 });

    await user.click(screen.getByRole("link", { name: "Ver todas las solicitudes" }));
    expect(await screen.findByRole("heading", { name: "Bruno Acosta" })).toBeTruthy();
  });

  it("abre una publicación al tocar el estado de su tarjeta y vuelve al detalle del usuario", async () => {
    userDetailMock.mockResolvedValue({
      user: {
        ...adminUser, role: "publisher",
        publisherProfile: { publisherType: "individual", taxId: "20123456789" },
      },
      publisherStats: { activeProperties: 1, pausedProperties: 0, totalViews: 8, totalConsultations: 2, totalFavorites: 1 },
      pagination: paginationFor(1, 1, 10),
      publications: [{
        id: property.id, title: property.title, publicationStatus: "active",
        city: "Córdoba", province: "Córdoba", views: 8, consultations: 2, favorites: 1,
      }],
    });
    userHistoryMock.mockResolvedValue({ history: [], pagination: { totalPages: 1 } });
    propertyMock.mockResolvedValue({ property, activity });
    const user = userEvent.setup();
    render(<MemoryRouter initialEntries={["/admin/users/u1"]}><Routes>
      <Route path="/admin/users/:id" element={<AdminUserDetail />} />
      <Route path="/admin/properties/:id" element={<AdminPropertyDetail />} />
    </Routes></MemoryRouter>);

    const card = await screen.findByRole("link", { name: property.title });
    await user.click(within(card).getByText("Activa"));
    expect(await screen.findByRole("heading", { name: property.title, level: 1 })).toBeTruthy();
    expect(propertyMock).toHaveBeenCalledWith(property.id, expect.any(AbortSignal));

    await user.click(screen.getByRole("button", { name: "Volver" }));
    expect(await screen.findByRole("heading", { name: "Ana Pérez", level: 1 })).toBeTruthy();
    expect(screen.getByRole("link", { name: property.title })).toBeTruthy();
  });

  it("abre en Estadísticas, consulta el período elegido y permite ir a las solicitudes", async () => {
    const statistics = {
      pendingRequests: [{ daysAgo: 28, pending: 3, delayed: 1 }, { daysAgo: 0, pending: 9, delayed: 2 }],
      publisherActivation: { evaluated: 6, published: 3, rate: 50, change: 25 },
      consultations: { viewed: 5, consulted: 2, rate: 40, change: -10 },
      pagination: paginationFor(2),
      cities: [
        { cityId: "c1", label: "Rafaela", city: "Rafaela", province: "Santa Fe", viewed: 5, consulted: 2, rate: 40 },
        { cityId: "c2", label: "Rosario", city: "Rosario", province: "Santa Fe", viewed: 10, consulted: 3, rate: 30 },
      ],
    };
    statisticsMock.mockResolvedValueOnce(statistics).mockResolvedValueOnce({
      ...statistics,
      pendingRequests: [{ daysAgo: 6, pending: 0, delayed: 0 }, { daysAgo: 0, pending: 9, delayed: 2 }],
      publisherActivation: { evaluated: 0, published: 0, rate: null, change: null },
      consultations: { viewed: 0, consulted: 0, rate: null, change: null },
      cities: [],
      pagination: paginationFor(0),
    });
    cityStatisticsMock.mockImplementation(async (_period, { sort, page }) => ({
      cities: sort === "consulted" ? [...statistics.cities].reverse() : statistics.cities,
      pagination: paginationFor(2, page),
    }));
    applicationsMock.mockResolvedValue({ applications: [], pagination: paginationFor(0) });
    const user = userEvent.setup();
    render(<MemoryRouter initialEntries={["/admin"]}><AdminDashboard /></MemoryRouter>);

    expect(screen.getAllByRole("tab").map((tab) => tab.textContent)).toEqual([
      "Estadísticas", "Solicitudes de publicadores", "Usuarios", "Publicaciones",
    ]);
    expect(screen.getByRole("tab", { name: "Estadísticas" }).getAttribute("aria-selected")).toBe("true");
    expect(screen.getByRole("heading", { name: "Estadísticas de administración" })).toBeTruthy();
    expect(await screen.findByRole("heading", { name: "Evolución de solicitudes pendientes" })).toBeTruthy();
    expect(statisticsMock).toHaveBeenCalledWith(30, expect.any(AbortSignal), "name");
    expect(propertiesMock).not.toHaveBeenCalled();
    expect(screen.queryByText("Usuarios registrados")).toBeNull();
    expect(screen.getByText(/De 9 pendientes hoy/)).toBeTruthy();
    expect(screen.getByText("3 de 6 altas evaluables")).toBeTruthy();
    const cityTable = screen.getByRole("table", { name: "Publicaciones con consultas por ciudad" });
    expect(within(cityTable).getByRole("row", { name: /Rafaela 5 2 40%/ })).toBeTruthy();
    const citySort = screen.getByRole("combobox", { name: "Ordenar estadísticas por ciudad" });
    citySort.focus();
    await user.keyboard("{Enter}");
    await user.click(await screen.findByRole("option", { name: "Más con consultas" }));
    const cityRows = () => within(screen.getByRole("table", { name: "Publicaciones con consultas por ciudad" }))
      .getAllByRole("rowheader").map(({ textContent }) => textContent);
    await waitFor(() => expect(cityRows()).toEqual(["Rosario", "Rafaela"]));
    citySort.focus();
    await user.keyboard("{Enter}");
    await user.click(await screen.findByRole("option", { name: "Mayor porcentaje" }));
    await waitFor(() => expect(cityRows()).toEqual(["Rafaela", "Rosario"]));
    expect(cityStatisticsMock).toHaveBeenLastCalledWith(30, { sort: "rate", page: 1 }, expect.any(AbortSignal));
    expect(screen.getByTitle("+25 p.p. respecto al período anterior").querySelector(".lucide-arrow-up-right")).toBeTruthy();
    expect(screen.getByTitle("−10 p.p. respecto al período anterior").querySelector(".lucide-arrow-down-right")).toBeTruthy();

    screen.getByRole("combobox", { name: "Seleccionar período" }).focus();
    await user.keyboard("{Enter}");
    await user.click(await screen.findByRole("option", { name: "Últimos 7 días" }));
    expect(statisticsMock).toHaveBeenLastCalledWith(7, expect.any(AbortSignal), "rate");
    expect(await screen.findByText("Sin altas evaluables en el período.")).toBeTruthy();
    expect(screen.getByText("No hubo publicaciones con vistas en este período.")).toBeTruthy();
    expect(screen.queryByText("Rafaela")).toBeNull();
    expect(screen.getByText(/De 9 pendientes hoy/)).toBeTruthy();

    await user.click(screen.getByRole("link", { name: "Ver solicitudes" }));
    expect(await screen.findByRole("heading", { name: "Revisión de solicitudes" })).toBeTruthy();
    expect(applicationsMock).toHaveBeenCalledWith("all", expect.any(AbortSignal), { sort: "recent", page: 1 });
  });

  it("muestra actividad y nombre del titular en el detalle y los conserva al pausar", async () => {
    propertyMock.mockResolvedValue({ property, activity });
    const history: PropertyHistoryEntry[] = [
      {
        id: "change-1", action: "updated", createdAt: property.updatedAt,
        reason: null, observations: null,
        previousData: { price: 99000, currency: "USD" }, newData: { price: 100000, currency: "USD" },
      },
      ...[9, 8, 7].map((day) => ({
        id: `reactivated-${day}`, action: "reactivated" as const, createdAt: `2026-01-0${day}T12:00:00Z`,
        reason: null, observations: null, previousData: null, newData: null,
      })),
      { id: "previous-pause", action: "paused", createdAt: "2026-01-06T12:00:00Z", reason: "property", observations: null, previousData: null, newData: null },
      { id: "initial", action: "created", createdAt: "2026-01-05T12:00:00Z", reason: null, observations: null, previousData: null, newData: null },
    ];
    adminPropertyHistoryMock.mockImplementation(async (_id, { page, limit, sort }) => {
      const ordered = sort === "oldest" ? [...history].reverse() : history;
      return { history: ordered.slice((page - 1) * limit, page * limit), pagination: paginationFor(history.length, page, limit) };
    });
    pauseMock.mockImplementation(async (_id, { reason }) => {
      history.unshift({
        id: "paused", action: "paused", createdAt: "2026-01-11T12:00:00Z", reason, observations: "Revisar la fecha del aviso.",
        actor: { id: "admin-1", firstName: "Andrea", lastName: "Admin" }, previousData: null, newData: null,
      });
      return { property: { ...property, publisher: undefined, publicationStatus: "paused" } };
    });
    const user = userEvent.setup();
    render(<MemoryRouter initialEntries={["/admin/properties/p1"]}><Routes><Route path="/admin/properties/:id" element={<AdminPropertyDetail />} /></Routes></MemoryRouter>);

    expect(await screen.findByRole("heading", { name: "Departamento céntrico" })).toBeTruthy();
    expect(screen.getByRole("img", { name: "Imagen de Departamento céntrico" }).getAttribute("src")).toBe("cover.jpg");
    expect(screen.getByText("San Martín 123, Córdoba")).toBeTruthy();
    const catalogLink = screen.getByRole("link", { name: "Ver en el catálogo" });
    expect(catalogLink.getAttribute("href")).toBe("/detail/p1");
    expect(screen.getByText("Ana Publica")).toBeTruthy();
    expect(screen.getByText("Inmobiliaria Centro")).toBeTruthy();
    expect(screen.getByRole("img", { name: "8 vistas y 2 consultas registradas" })).toBeTruthy();
    expect(screen.getByText("25%")).toBeTruthy();
    const statistics = screen.getByRole("link", { name: "Ver estadísticas" });
    const actions = screen.getByRole("button", { name: "Acciones" });
    expect(statistics.getAttribute("href")).toBe("/admin");
    const activityCard = within(statistics.closest<HTMLElement>('[data-slot="card"]')!);
    expect(catalogLink.nextElementSibling).toBe(actions);
    expect(activityCard.queryByRole("button", { name: "Acciones" })).toBeNull();
    expect(activityCard.queryByRole("heading", { name: "Historial de cambios" })).toBeNull();
    expect(screen.queryByText(/Consultas recibidas/)).toBeNull();
    expect(publisherConsultationsMock).not.toHaveBeenCalled();

    const historyCard = within(screen.getByRole("region", { name: "Historial de cambios" }));
    const edited = await historyCard.findByRole("heading", { name: "Editada" });
    const editedCard = within(edited.closest("article")!);
    expect(editedCard.getByText("Antes").nextElementSibling?.textContent).toBe("USD 99.000");
    expect(editedCard.getByText("Después").nextElementSibling?.textContent).toBe("USD 100.000");
    expect(historyCard.getByText("Propiedad", { exact: true })).toBeTruthy();
    expect(historyCard.queryByText("Creada")).toBeNull();
    const pager = () => within(historyCard.getByRole("navigation", { name: "Paginación del historial de cambios" }));
    expect(pager().getByText("Página 1 de 2")).toBeTruthy();
    await user.click(pager().getByRole("button", { name: "Siguiente" }));
    expect(await historyCard.findByText("Creada")).toBeTruthy();
    expect(historyCard.queryByText("Editada")).toBeNull();
    expect(pager().getByText("Página 2 de 2")).toBeTruthy();
    const sortHistory = historyCard.getByRole("combobox", { name: "Ordenar historial de cambios" });
    expect(sortHistory.textContent).toBe("Más recientes");
    sortHistory.focus();
    await user.keyboard("{Enter}");
    await user.click(screen.getByRole("option", { name: "Más antiguos" }));
    expect(await historyCard.findByText("Página 1 de 2")).toBeTruthy();
    expect(within(historyCard.getAllByRole("listitem")[0]).getByText("Creada")).toBeTruthy();
    expect(historyCard.queryByText("Editada")).toBeNull();
    await user.click(pager().getByRole("button", { name: "Siguiente" }));
    expect(await historyCard.findByText("Editada")).toBeTruthy();
    expect(historyCard.queryByText("Creada")).toBeNull();
    expect(adminPropertyHistoryMock).toHaveBeenLastCalledWith("p1", { page: 2, limit: 5, sort: "oldest" }, expect.any(AbortSignal));
    expect(adminPropertyHistoryMock.mock.calls.map(([, filters]) => filters.page)).toEqual([1, 2, 1, 2]);

    await user.click(actions);
    expect(screen.getAllByRole("menuitem").map((item) => item.textContent?.trim())).toEqual([
      "Pausar publicación", "Eliminar publicación",
    ]);
    await user.click(screen.getByRole("menuitem", { name: "Pausar publicación" }));
    const confirmation = within(await screen.findByRole("alertdialog", { name: "Pausar publicación" }));
    expect(document.activeElement).toBe(confirmation.getByRole("button", { name: "Cancelar" }));
    expect(confirmation.getByRole("button", { name: "Confirmar" })).toHaveProperty("disabled", true);
    confirmation.getByRole("combobox", { name: "Motivo" }).focus();
    await user.keyboard("{Enter}");
    await user.click(await screen.findByRole("option", { name: "Información incorrecta o desactualizada" }));
    await user.click(confirmation.getByRole("button", { name: "Confirmar" }));
    await waitFor(() => expect(pauseMock).toHaveBeenCalledWith("p1", { reason: "incorrect_information" }));
    expect(activityCard.getByText("Pausada")).toBeTruthy();
    expect(screen.getByText("Fuera del catálogo").nextElementSibling).toBe(actions);
    expect(screen.queryByRole("link", { name: "Ver en el catálogo" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Compartir" })).toBeNull();
    expect(screen.getByText("Ana Publica")).toBeTruthy();
    expect(screen.getByRole("img", { name: "8 vistas y 2 consultas registradas" })).toBeTruthy();
    const refreshedHistory = within(screen.getByRole("region", { name: "Historial de cambios" }));
    expect(await refreshedHistory.findByText("Pausada")).toBeTruthy();
    expect(refreshedHistory.getByText("Información incorrecta o desactualizada")).toBeTruthy();
    expect(refreshedHistory.getByText("Andrea Admin")).toBeTruthy();
    expect(refreshedHistory.getByText("Revisar la fecha del aviso.")).toBeTruthy();
    expect(refreshedHistory.getByText("Página 2 de 2")).toBeTruthy();
    expect(adminPropertyHistoryMock.mock.calls.map(([, filters]) => filters.page)).toEqual([1, 2, 1, 2, 2]);
    await waitFor(() => expect(document.activeElement).toBe(actions));
    await user.click(actions);
    expect(screen.getByRole("menuitem", { name: "Reactivar publicación" })).toBeTruthy();
  });

  it("oculta la reactivación en el detalle cuando el publicador no está habilitado", async () => {
    propertyMock.mockResolvedValue({ property: { ...property, publicationStatus: "paused", publisherCanPublish: false }, activity });
    const user = userEvent.setup();
    render(<MemoryRouter initialEntries={["/admin/properties/p1"]}><Routes><Route path="/admin/properties/:id" element={<AdminPropertyDetail />} /></Routes></MemoryRouter>);
    await user.click(await screen.findByRole("button", { name: "Acciones" }));
    expect(screen.getAllByRole("menuitem").map((item) => item.textContent?.trim())).toEqual(["Eliminar publicación"]);
  });

  it("abre las acciones junto al enlace al catálogo en el detalle del publicador", async () => {
    publisherPropertyMock.mockResolvedValue(mapPublisherProperty({ ...property, activity }));
    publisherConsultationsMock.mockResolvedValue({ consultations: [], pagination: paginationFor(0, 1, 3) });
    notificationsMock.mockResolvedValue({ notifications: [] });
    const user = userEvent.setup();
    render(<MemoryRouter initialEntries={["/detailPublisher/p1"]}><Routes>
      <Route path="/detailPublisher/:id" element={<PropertyDetailPublisher />} />
      <Route path="/editProperty/p1" element={<h1>Editor del publicador</h1>} />
    </Routes></MemoryRouter>);

    const actions = await screen.findByRole("button", { name: "Acciones" });
    const statistics = screen.getByRole("link", { name: "Ver estadísticas" });
    const activityCard = within(statistics.closest<HTMLElement>('[data-slot="card"]')!);
    const catalogLink = screen.getByRole("link", { name: "Ver en el catálogo" });
    expect(catalogLink.getAttribute("href")).toBe("/detail/p1");
    expect(catalogLink.nextElementSibling).toBe(actions);
    expect(activityCard.queryByRole("button", { name: "Acciones" })).toBeNull();
    const historyCard = screen.getByRole("region", { name: "Historial de cambios" });
    const consultationsCard = screen.getByRole("region", { name: "Consultas de la propiedad" });
    expect(historyCard.getAttribute("data-slot")).toBe("card");
    expect(consultationsCard.getAttribute("data-slot")).toBe("card");
    expect(historyCard.previousElementSibling).toBe(consultationsCard);
    expect(await within(historyCard).findByText("No hay cambios registrados para esta publicación.")).toBeTruthy();
    expect(publisherPropertyHistoryMock).toHaveBeenCalledWith("p1", { page: 1, limit: 5, sort: "recent" }, expect.any(AbortSignal));

    await user.click(screen.getByRole("button", { name: "Compartir" }));
    const shareLink = screen.getByRole<HTMLAnchorElement>("menuitem", { name: "Facebook" });
    expect(new URL(shareLink.href).searchParams.get("u")).toBe(`${window.location.origin}/detail/p1`);
    await user.keyboard("{Escape}");

    await user.click(actions);
    expect(screen.getAllByRole("menuitem").map((item) => item.textContent?.trim())).toEqual([
      "Editar publicación", "Pausar publicación", "Eliminar publicación",
    ]);
    await user.click(screen.getByRole("menuitem", { name: "Eliminar publicación" }));
    const confirmation = within(await screen.findByRole("alertdialog", { name: "¿Eliminar propiedad?" }));
    const cancel = confirmation.getByRole("button", { name: "Cancelar" });
    expect(document.activeElement).toBe(cancel);
    await user.click(cancel);
    await waitFor(() => expect(document.activeElement).toBe(actions));

    await user.click(actions);
    await user.click(screen.getByRole("menuitem", { name: "Editar publicación" }));
    expect(await screen.findByRole("heading", { name: "Editor del publicador" })).toBeTruthy();
  });

  it("muestra el total y las tres consultas más recientes de la publicación seleccionada", async () => {
    publisherPropertyMock.mockResolvedValue(mapPublisherProperty({ ...property, activity: { views: 16, consultations: 4 }, age: null, bathrooms: 1, propertyCondition: null, acceptsPets: null, garage: null, expenses: null, taxes: null, commissions: null }));
    const records = [
      { id: "c1", propertyId: property.id, createdAt: "2026-11-26T11:00:00Z", firstName: "Ana", lastName: "Pérez", message: "¿Podemos coordinar una visita?", email: "ana@example.com", phone: "+54 351 555 0100" },
      { id: "c2", propertyId: property.id, createdAt: "2026-11-25T11:00:00Z", firstName: "Leo", lastName: "García", message: null, email: "leo@example.com", phone: "+54 351 555 0101" },
      { id: "c3", propertyId: property.id, createdAt: "2026-11-24T11:00:00Z", firstName: "Eva", lastName: "López", message: null, email: "eva@example.com", phone: "+54 351 555 0102" },
      { id: "c4", propertyId: property.id, createdAt: "2026-11-23T11:00:00Z", firstName: "Tomás", lastName: "Rojas", message: null, email: "tomas@example.com", phone: "+54 351 555 0103" },
    ];
    let firstRead = false;
    publisherConsultationsMock.mockImplementation(async ({ page, limit }) => ({
      consultations: records.slice((page - 1) * limit, page * limit).map((item) => ({
        ...item, unreadNotificationId: item.id === "c1" && !firstRead ? "notification-1" : item.id === "c2" ? "notification-2" : null,
      })),
      pagination: paginationFor(records.length, page, limit),
    }));
    readNotificationMock.mockRejectedValueOnce(new Error("Sin conexión")).mockImplementationOnce(async () => { firstRead = true; });
    render(<MemoryRouter initialEntries={["/detailPublisher/p1"]}><Routes><Route path="/detailPublisher/:id" element={<PropertyDetailPublisher />} /></Routes></MemoryRouter>);

    expect(await screen.findByRole("img", { name: "16 vistas y 4 consultas registradas" })).toBeTruthy();
    expect(screen.getByText("25%")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Ver estadísticas" }).getAttribute("href")).toBe("/dashboard?tab=stats");
    await waitFor(() => expect(publisherConsultationsMock).toHaveBeenCalledWith({ propertyId: property.id, page: 1, limit: 3 }, expect.any(AbortSignal)));

    const user = userEvent.setup();
    const toggle = await screen.findByText("Consultas recibidas (4)");
    const panel = screen.getByRole("region", { name: "Consultas de la propiedad" });
    expect(toggle.closest("details")?.open).toBe(false);
    await user.click(toggle);
    expect(toggle.closest("details")?.open).toBe(true);
    const cards = within(panel).getAllByRole("listitem");
    expect(cards.map((card) => within(card).getByRole("heading", { level: 3 }).textContent)).toEqual(["Ana Pérez", "Leo García", "Eva López"]);
    const consultation = within(cards[0]);
    expect(consultation.getByRole("heading", { name: "Ana Pérez" }).closest("article")).toBe(consultation.getByRole("article"));
    expect(consultation.getByText("¿Podemos coordinar una visita?")).toBeTruthy();
    expect(consultation.getByText("Nueva")).toBeTruthy();
    expect(consultation.getByRole("link", { name: "Correo" }).getAttribute("href")).toBe("mailto:ana@example.com");
    expect(consultation.getByRole("link", { name: "WhatsApp" }).getAttribute("href")).toBe("https://wa.me/543515550100");
    expect(consultation.queryByRole("link", { name: "Ver propiedad" })).toBeNull();
    expect(within(panel).getByRole("link", { name: "Ver todas las consultas" }).getAttribute("href")).toBe("/dashboard?tab=consultations&propertyId=p1");

    const markSeen = consultation.getByRole("button", { name: "Marcar como vista la consulta de Ana Pérez" });
    await user.click(markSeen);
    expect(readNotificationMock).toHaveBeenNthCalledWith(1, "notification-1");
    expect(consultation.getByText("Nueva")).toBeTruthy();
    expect(markSeen.hasAttribute("disabled")).toBe(false);

    await user.click(markSeen);
    await waitFor(() => expect(consultation.queryByText("Nueva")).toBeNull());
    expect(readNotificationMock).toHaveBeenNthCalledWith(2, "notification-1");
    expect(notificationsMock).not.toHaveBeenCalled();
    expect(within(panel).getByRole("button", { name: "Marcar como vista la consulta de Leo García" })).toBeTruthy();
    expect(within(panel).getByText("Consultas recibidas (4)")).toBeTruthy();
    const pagination = within(panel).getByRole("navigation", { name: "Paginación de consultas de la propiedad" });
    await user.click(within(pagination).getByRole("button", { name: "Siguiente" }));
    expect(await within(panel).findByRole("heading", { name: "Tomás Rojas" })).toBeTruthy();
    expect(within(panel).queryByRole("heading", { name: "Ana Pérez" })).toBeNull();
  });
});
