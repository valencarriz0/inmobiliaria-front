import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AdminDashboard from "../src/pages/Admin/Dashboard";
import AdminPropertyDetail from "../src/pages/Admin/PropertyDetail";
import AdminUserDetail from "../src/pages/Admin/UserDetail";
import PropertyDetailPublisher from "../src/pages/Publisher/PropertyDetailPublisher";
import { mapPublisherProperty } from "../src/lib/publisher-property";

const statisticsMock = vi.hoisted(() => vi.fn());
const propertyMock = vi.hoisted(() => vi.fn());
const adminPropertyHistoryMock = vi.hoisted(() => vi.fn());
const updatePropertyMock = vi.hoisted(() => vi.fn());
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
const publisherPropertyMock = vi.hoisted(() => vi.fn());
const publisherPropertyHistoryMock = vi.hoisted(() => vi.fn());
const publisherMetricsMock = vi.hoisted(() => vi.fn());
const publisherConsultationsMock = vi.hoisted(() => vi.fn());
const notificationsMock = vi.hoisted(() => vi.fn());
const readNotificationMock = vi.hoisted(() => vi.fn());

vi.mock("../src/services/adminService", () => ({ adminService: {
  statistics: statisticsMock,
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
  updateProperty: updatePropertyMock,
  pauseProperty: pauseMock,
  reactivateProperty: vi.fn(),
  deleteProperty: vi.fn(),
  propertyHistory: adminPropertyHistoryMock,
} }));
vi.mock("../src/services/publisherApplicationService", () => ({
  getAdminPublisherApplications: applicationsMock,
  approvePublisherApplication: vi.fn(),
  rejectPublisherApplication: vi.fn(),
}));
vi.mock("../src/services/publisherPropertyService", () => ({ publisherPropertyService: { detail: publisherPropertyMock, history: publisherPropertyHistoryMock } }));
vi.mock("../src/services/publisherMetricsService", () => ({ getPublisherMetrics: publisherMetricsMock }));
vi.mock("../src/services/consultationService", () => ({ consultationService: { publisher: publisherConsultationsMock } }));
vi.mock("../src/services/notificationService", () => ({ notificationService: { list: notificationsMock, read: readNotificationMock } }));
vi.mock("../src/components/HeaderUser", () => ({ default: () => <header>Cabecera</header> }));

const adminUser = {
  id: "u1", firstName: "Ana", lastName: "Pérez", email: "ana@example.com", phone: "2215551212",
  role: "interested", accountStatus: "active", createdAt: "2026-01-10T12:00:00Z",
  emailVerifiedAt: "2026-01-10T12:30:00Z", publisherProfile: null,
};

const property = {
  id: "p1", title: "Departamento céntrico", description: "Amplio y luminoso",
  operationType: "sale", propertyType: "apartment", publicationStatus: "active",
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
    adminPropertyHistoryMock.mockResolvedValue({ history: [] });
    publisherPropertyHistoryMock.mockResolvedValue({ history: [] });
  });
  afterEach(() => vi.resetAllMocks());

  it("retira permisos con motivo obligatorio y muestra el nuevo rol y el historial", async () => {
    const publisher = {
      ...adminUser, role: "publisher", publisherProfile: { publisherType: "individual", taxId: "20123456789" },
    };
    const pagination = { page: 1, totalPages: 1 };
    userDetailMock.mockResolvedValue({ user: publisher, publisherStats: null, publications: [] });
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
    propertiesMock.mockResolvedValue({ properties: [], pagination: { total: 0 } });
    const otherUser = { ...adminUser, id: "u2", firstName: "Bruno", lastName: "Acosta" };
    const rejectedUser = { ...adminUser, id: "u3", firstName: "Carla", lastName: "Sosa" };
    usersMock.mockResolvedValueOnce({ users: [adminUser, otherUser], pagination: { total: 2 } })
      .mockResolvedValueOnce({ users: [otherUser, adminUser], pagination: { total: 2 } });
    const application = { id: "a1", userId: "u1", publisherType: "individual", taxId: "20123456789", agencyName: null, phone: "2215551212", status: "pending", reviewedAt: null, reviewedBy: null, rejectionReason: null, createdAt: "2026-02-10T12:00:00Z", updatedAt: "2026-02-10T12:00:00Z", applicant: adminUser };
    const applications = [
      { ...application, id: "a2", userId: "u2", status: "approved", createdAt: "2026-02-11T12:00:00Z", applicant: otherUser },
      { ...application, id: "a3", userId: "u3", status: "rejected", createdAt: "2026-02-10T13:00:00Z", applicant: rejectedUser },
      application,
    ];
    applicationsMock.mockImplementation(async (status) => ({ applications: status === "all" ? applications : applications.filter((item) => item.status === status) }));
    const user = userEvent.setup();
    const { container } = render(<MemoryRouter initialEntries={["/admin?tab=users"]}><AdminDashboard /></MemoryRouter>);

    expect(screen.getByRole("tab", { name: "Usuarios" }).getAttribute("aria-selected")).toBe("true");
    expect(await screen.findByRole("heading", { name: "Gestión de cuentas" })).toBeTruthy();
    expect(screen.getByText("Ana Pérez").closest(".admin-user-card")).toBeTruthy();
    expect(propertiesMock).not.toHaveBeenCalled();
    expect(statisticsMock).not.toHaveBeenCalled();
    screen.getByRole("combobox", { name: "Ordenar usuarios" }).focus();
    await user.keyboard("{Enter}");
    await user.click(await screen.findByRole("option", { name: "Apellido de A a Z" }));
    expect(usersMock).toHaveBeenLastCalledWith({ page: "1", limit: "20", sort: "alphabetical" }, expect.any(AbortSignal));
    expect((await screen.findAllByRole("article"))[0].textContent).toContain("Bruno Acosta");

    await user.click(screen.getByRole("tab", { name: "Solicitudes de publicadores" }));
    expect(screen.getByRole("tab", { name: "Solicitudes de publicadores" }).getAttribute("aria-selected")).toBe("true");
    expect((await screen.findByText("Ana Pérez")).closest(".admin-application-card")).toBeTruthy();
    expect(applicationsMock).toHaveBeenCalledWith("all", expect.any(AbortSignal));
    const statusFilter = screen.getByRole("combobox", { name: "Filtrar solicitudes por estado" });
    expect(statusFilter.textContent).toBe("Todas");
    expect(screen.getAllByRole("article")).toHaveLength(3);
    expect(screen.getAllByRole("article")[0].textContent).toContain("Ana Pérez");
    screen.getByRole("combobox", { name: "Ordenar solicitudes" }).focus();
    await user.keyboard("{Enter}");
    await user.click(await screen.findByRole("option", { name: "Más recientes" }));
    expect(screen.getAllByRole("article")[0].textContent).toContain("Bruno Acosta");

    statusFilter.focus();
    await user.keyboard("{Enter}");
    await user.click(await screen.findByRole("option", { name: "Rechazada" }));
    expect(applicationsMock).toHaveBeenLastCalledWith("rejected", expect.any(AbortSignal));
    expect((await screen.findByRole("article")).textContent).toContain("Carla Sosa");
    expect(screen.queryByRole("button", { name: "Aprobar" })).toBeNull();

    statusFilter.focus();
    await user.keyboard("{Enter}");
    await user.click(await screen.findByRole("option", { name: "Todas" }));
    expect(applicationsMock).toHaveBeenLastCalledWith("all", expect.any(AbortSignal));
    expect(await screen.findAllByRole("article")).toHaveLength(3);

    await user.click(screen.getByRole("tab", { name: "Publicaciones" }));
    expect(screen.getByRole("tab", { name: "Publicaciones" }).getAttribute("aria-selected")).toBe("true");
    expect(await screen.findByText("No hay publicaciones que coincidan con la búsqueda.")).toBeTruthy();
    expect(container.querySelector(".admin-publications-panel")).toBeTruthy();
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

  it("pide confirmación antes de deshabilitar una cuenta y permite reintentar si falla", async () => {
    usersMock.mockResolvedValue({ users: [adminUser], pagination: { total: 1 } });
    disableUserMock
      .mockRejectedValueOnce(new Error("No se pudo deshabilitar la cuenta."))
      .mockResolvedValueOnce({ user: { ...adminUser, accountStatus: "disabled" } });
    reactivateUserMock.mockResolvedValue({ user: adminUser });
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

    await user.click(card.getByRole("button", { name: "Reactivar" }));
    expect(reactivateUserMock).toHaveBeenCalledWith(adminUser.id);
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

    await user.click(await screen.findByRole("link", { name: "Ver detalle de Ana Pérez" }));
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

  it("abre una publicación al tocar el estado de su tarjeta y vuelve al detalle del usuario", async () => {
    userDetailMock.mockResolvedValue({
      user: {
        ...adminUser, role: "publisher",
        publisherProfile: { publisherType: "individual", taxId: "20123456789" },
      },
      publisherStats: { activeProperties: 1, pausedProperties: 0, totalViews: 8, totalConsultations: 2, totalFavorites: 1 },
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
      cities: [
        { cityId: "c1", city: "Rafaela", province: "Santa Fe", viewed: 5, consulted: 2, rate: 40 },
        { cityId: "c2", city: "Rosario", province: "Santa Fe", viewed: 10, consulted: 3, rate: 30 },
      ],
    };
    statisticsMock.mockResolvedValueOnce(statistics).mockResolvedValueOnce({
      ...statistics,
      pendingRequests: [{ daysAgo: 6, pending: 0, delayed: 0 }, { daysAgo: 0, pending: 9, delayed: 2 }],
      publisherActivation: { evaluated: 0, published: 0, rate: null, change: null },
      consultations: { viewed: 0, consulted: 0, rate: null, change: null },
      cities: [],
    });
    applicationsMock.mockResolvedValue({ applications: [] });
    const user = userEvent.setup();
    render(<MemoryRouter initialEntries={["/admin"]}><AdminDashboard /></MemoryRouter>);

    expect(screen.getAllByRole("tab").map((tab) => tab.textContent)).toEqual([
      "Estadísticas", "Solicitudes de publicadores", "Usuarios", "Publicaciones",
    ]);
    expect(screen.getByRole("tab", { name: "Estadísticas" }).getAttribute("aria-selected")).toBe("true");
    expect(screen.getByRole("heading", { name: "Estadísticas de administración" })).toBeTruthy();
    expect(await screen.findByRole("heading", { name: "Evolución de solicitudes pendientes" })).toBeTruthy();
    expect(statisticsMock).toHaveBeenCalledWith(30, expect.any(AbortSignal));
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
    expect(within(cityTable).getAllByRole("rowheader").map(({ textContent }) => textContent)).toEqual(["Rosario", "Rafaela"]);
    citySort.focus();
    await user.keyboard("{Enter}");
    await user.click(await screen.findByRole("option", { name: "Mayor porcentaje" }));
    expect(within(cityTable).getAllByRole("rowheader").map(({ textContent }) => textContent)).toEqual(["Rafaela", "Rosario"]);
    expect(screen.getByTitle("+25 p.p. respecto al período anterior").querySelector(".lucide-arrow-up-right")).toBeTruthy();
    expect(screen.getByTitle("−10 p.p. respecto al período anterior").querySelector(".lucide-arrow-down-right")).toBeTruthy();

    screen.getByRole("combobox", { name: "Seleccionar período" }).focus();
    await user.keyboard("{Enter}");
    await user.click(await screen.findByRole("option", { name: "Últimos 7 días" }));
    expect(statisticsMock).toHaveBeenLastCalledWith(7, expect.any(AbortSignal));
    expect(await screen.findByText("Sin altas evaluables en el período.")).toBeTruthy();
    expect(screen.getByText("No hubo publicaciones con vistas en este período.")).toBeTruthy();
    expect(screen.queryByText("Rafaela")).toBeNull();
    expect(screen.getByText(/De 9 pendientes hoy/)).toBeTruthy();

    await user.click(screen.getByRole("link", { name: "Ver solicitudes" }));
    expect(await screen.findByRole("heading", { name: "Revisión de solicitudes" })).toBeTruthy();
    expect(applicationsMock).toHaveBeenCalledWith("all", expect.any(AbortSignal));
  });

  it("muestra actividad y nombre del titular en el detalle y los conserva al pausar", async () => {
    propertyMock.mockResolvedValue({ property, activity });
    const history = [
      {
        id: "change-1", action: "updated", createdAt: property.updatedAt,
        previousData: { price: 99000, currency: "USD" }, newData: { price: 100000, currency: "USD" },
      },
      ...[9, 8, 7, 6].map((day) => ({
        id: `reactivated-${day}`, action: "reactivated", createdAt: `2026-01-0${day}T12:00:00Z`,
      })),
      { id: "initial", action: "created", createdAt: "2026-01-05T12:00:00Z" },
    ];
    adminPropertyHistoryMock.mockResolvedValueOnce({ history }).mockResolvedValueOnce({
      history: [{ id: "paused", action: "paused", createdAt: "2026-01-11T12:00:00Z" }, ...history],
    });
    pauseMock.mockResolvedValue({ property: { ...property, publisher: undefined, publicationStatus: "paused" } });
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
    expect(historyCard.queryByText("Creada")).toBeNull();
    const pagination = within(historyCard.getByRole("navigation", { name: "Paginación del historial de cambios" }));
    expect(pagination.getByText("Página 1 de 2")).toBeTruthy();
    await user.click(pagination.getByRole("button", { name: "Siguiente" }));
    expect(historyCard.getByText("Creada")).toBeTruthy();
    expect(historyCard.queryByText("Editada")).toBeNull();
    expect(pagination.getByText("Página 2 de 2")).toBeTruthy();
    const sortHistory = historyCard.getByRole("combobox", { name: "Ordenar historial de cambios" });
    expect(sortHistory.textContent).toBe("Más recientes");
    sortHistory.focus();
    await user.keyboard("{Enter}");
    await user.click(screen.getByRole("option", { name: "Más antiguos" }));
    expect(pagination.getByText("Página 1 de 2")).toBeTruthy();
    expect(within(historyCard.getAllByRole("listitem")[0]).getByText("Creada")).toBeTruthy();
    expect(historyCard.queryByText("Editada")).toBeNull();
    await user.click(pagination.getByRole("button", { name: "Siguiente" }));
    expect(historyCard.getByText("Editada")).toBeTruthy();
    expect(historyCard.queryByText("Creada")).toBeNull();
    expect(adminPropertyHistoryMock).toHaveBeenCalledWith("p1");
    expect(adminPropertyHistoryMock).toHaveBeenCalledTimes(1);

    await user.click(actions);
    expect(screen.getAllByRole("menuitem").map((item) => item.textContent?.trim())).toEqual([
      "Editar publicación", "Pausar publicación", "Eliminar publicación",
    ]);
    await user.click(screen.getByRole("menuitem", { name: "Pausar publicación" }));
    const confirmation = within(await screen.findByRole("alertdialog", { name: "Pausar publicación" }));
    expect(document.activeElement).toBe(confirmation.getByRole("button", { name: "Cancelar" }));
    await user.click(confirmation.getByRole("button", { name: "Confirmar" }));
    await waitFor(() => expect(pauseMock).toHaveBeenCalledWith("p1"));
    expect(activityCard.getByText("Pausada")).toBeTruthy();
    expect(screen.getByText("Fuera del catálogo").nextElementSibling).toBe(actions);
    expect(screen.queryByRole("link", { name: "Ver en el catálogo" })).toBeNull();
    expect(screen.getByText("Ana Publica")).toBeTruthy();
    expect(screen.getByRole("img", { name: "8 vistas y 2 consultas registradas" })).toBeTruthy();
    const refreshedHistory = within(screen.getByRole("region", { name: "Historial de cambios" }));
    expect(await refreshedHistory.findByText("Pausada")).toBeTruthy();
    expect(refreshedHistory.getByText("Página 1 de 2")).toBeTruthy();
    expect(adminPropertyHistoryMock).toHaveBeenCalledTimes(2);
    await waitFor(() => expect(document.activeElement).toBe(actions));
    await user.click(actions);
    expect(screen.getByRole("menuitem", { name: "Reactivar publicación" })).toBeTruthy();
  });

  it("edita una publicación pausada desde el detalle y conserva el formulario si falla el guardado", async () => {
    const listing = {
      ...property, title: "Terreno céntrico", propertyType: "land", publicationStatus: "paused",
      city: { id: "c1", name: "Córdoba" }, province: { id: "pr1", name: "Córdoba" },
      rooms: 0, streetNumber: "123 bis", expenses: "500.00",
    };
    propertyMock.mockResolvedValue({ property: listing, activity });
    updatePropertyMock.mockRejectedValueOnce(new Error("Sin conexión")).mockResolvedValueOnce({
      property: { ...listing, title: "Terreno actualizado", expenses: null, publisher: undefined },
    });
    const user = userEvent.setup();
    render(<MemoryRouter initialEntries={["/admin/properties/p1"]}><Routes><Route path="/admin/properties/:id" element={<AdminPropertyDetail />} /></Routes></MemoryRouter>);

    const actions = await screen.findByRole("button", { name: "Acciones" });
    await user.click(actions);
    await user.click(screen.getByRole("menuitem", { name: "Editar publicación" }));
    const editor = within(await screen.findByRole("dialog", { name: "Editar publicación" }));
    const title = editor.getByRole<HTMLInputElement>("textbox", { name: "Título" });
    expect(title.value).toBe("Terreno céntrico");
    expect(editor.getByRole<HTMLSelectElement>("combobox", { name: "Tipo de inmueble" }).value).toBe("land");
    await user.clear(title);
    await user.type(title, "Terreno actualizado");
    await user.clear(editor.getByRole("spinbutton", { name: "Expensas" }));
    await user.click(editor.getByRole("button", { name: "Guardar cambios" }));

    expect((await editor.findByRole("alert")).textContent).toBe("Sin conexión");
    expect(title.value).toBe("Terreno actualizado");
    expect(updatePropertyMock).toHaveBeenNthCalledWith(1, "p1", { title: "Terreno actualizado", expenses: null });
    await user.click(editor.getByRole("button", { name: "Guardar cambios" }));

    expect(await screen.findByRole("heading", { name: "Terreno actualizado" })).toBeTruthy();
    expect(updatePropertyMock).toHaveBeenNthCalledWith(2, "p1", { title: "Terreno actualizado", expenses: null });
    expect(screen.queryByRole("dialog", { name: "Editar publicación" })).toBeNull();
    expect(screen.getByText("Ana Publica")).toBeTruthy();
    expect(screen.getByRole("img", { name: "8 vistas y 2 consultas registradas" })).toBeTruthy();
    await waitFor(() => expect(document.activeElement).toBe(actions));
  });

  it("abre las acciones junto al enlace al catálogo en el detalle del publicador", async () => {
    publisherPropertyMock.mockResolvedValue(mapPublisherProperty(property));
    publisherMetricsMock.mockResolvedValue({ properties: [{ propertyId: property.id, ...activity }] });
    publisherConsultationsMock.mockResolvedValue([]);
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
    expect(publisherPropertyHistoryMock).toHaveBeenCalledWith("p1");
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
    publisherPropertyMock.mockResolvedValue(mapPublisherProperty({ ...property, age: null, bathrooms: 1, propertyCondition: null, acceptsPets: null, garage: null, expenses: null, taxes: null, commissions: null }));
    publisherMetricsMock.mockResolvedValue({ properties: [
      { propertyId: "p2", views: 21, consultations: 7 },
      { propertyId: property.id, views: 16, consultations: 4 },
    ] });
    publisherConsultationsMock.mockResolvedValue([
      { id: "c1", propertyId: property.id, createdAt: "2026-11-26T11:00:00Z", firstName: "Ana", lastName: "Pérez", message: "¿Podemos coordinar una visita?", email: "ana@example.com", phone: "+54 351 555 0100" },
      { id: "c2", propertyId: property.id, createdAt: "2026-11-25T11:00:00Z", firstName: "Leo", lastName: "García", message: null, email: "leo@example.com", phone: "+54 351 555 0101" },
      { id: "c3", propertyId: property.id, createdAt: "2026-11-24T11:00:00Z", firstName: "Eva", lastName: "López", message: null, email: "eva@example.com", phone: "+54 351 555 0102" },
      { id: "c4", propertyId: property.id, createdAt: "2026-11-23T11:00:00Z", firstName: "Tomás", lastName: "Rojas", message: null, email: "tomas@example.com", phone: "+54 351 555 0103" },
    ]);
    const unread = [
      { id: "notification-1", type: "new_consultation", consultationId: "c1", readAt: null },
      { id: "notification-2", type: "new_consultation", consultationId: "c2", readAt: null },
    ];
    notificationsMock
      .mockResolvedValueOnce({ notifications: unread })
      .mockResolvedValue({ notifications: [{ ...unread[0], readAt: "2026-11-26T12:00:00Z" }, unread[1]] });
    readNotificationMock.mockRejectedValueOnce(new Error("Sin conexión")).mockResolvedValueOnce(undefined);
    render(<MemoryRouter initialEntries={["/detailPublisher/p1"]}><Routes><Route path="/detailPublisher/:id" element={<PropertyDetailPublisher />} /></Routes></MemoryRouter>);

    expect(await screen.findByRole("img", { name: "16 vistas y 4 consultas registradas" })).toBeTruthy();
    expect(screen.getByText("25%")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Ver estadísticas" }).getAttribute("href")).toBe("/dashboard?tab=stats");
    expect(publisherConsultationsMock).toHaveBeenCalledWith(property.id, expect.any(AbortSignal));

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
    expect(notificationsMock).toHaveBeenCalledTimes(2);
    expect(within(panel).getByRole("button", { name: "Marcar como vista la consulta de Leo García" })).toBeTruthy();
    expect(within(panel).getByText("Consultas recibidas (4)")).toBeTruthy();
    const pagination = within(panel).getByRole("navigation", { name: "Paginación de consultas de la propiedad" });
    await user.click(within(pagination).getByRole("button", { name: "Siguiente" }));
    expect(within(panel).getByRole("heading", { name: "Tomás Rojas" })).toBeTruthy();
    expect(within(panel).queryByRole("heading", { name: "Ana Pérez" })).toBeNull();
  });
});
