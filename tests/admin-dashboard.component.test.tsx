import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import AdminDashboard from "../src/pages/Admin/Dashboard";
import AdminPropertyDetail from "../src/pages/Admin/PropertyDetail";

const statisticsMock = vi.hoisted(() => vi.fn());
const propertyMock = vi.hoisted(() => vi.fn());
const pauseMock = vi.hoisted(() => vi.fn());
const propertiesMock = vi.hoisted(() => vi.fn());
const usersMock = vi.hoisted(() => vi.fn());
const applicationsMock = vi.hoisted(() => vi.fn());

vi.mock("../src/services/adminService", () => ({ adminService: {
  statistics: statisticsMock,
  properties: propertiesMock,
  users: usersMock,
  property: propertyMock,
  pauseProperty: pauseMock,
  reactivateProperty: vi.fn(),
  deleteProperty: vi.fn(),
  propertyHistory: vi.fn(),
} }));
vi.mock("../src/services/publisherApplicationService", () => ({
  getAdminPublisherApplications: applicationsMock,
  approvePublisherApplication: vi.fn(),
  rejectPublisherApplication: vi.fn(),
}));
vi.mock("../src/components/HeaderUser", () => ({ default: () => <header>Cabecera</header> }));
vi.mock("../src/components/BotonVolver", () => ({ default: () => <nav>Volver</nav> }));
vi.mock("../src/components/PropertyGallery", () => ({ default: () => <div>Galería</div> }));
vi.mock("../src/components/PropertyChangeHistoryDialog", () => ({ default: () => null }));
vi.mock("../src/components/maps/PropertyMap", () => ({ default: () => <div>Mapa</div> }));

const property = {
  id: "p1", title: "Departamento céntrico", description: "Amplio y luminoso",
  operationType: "sale", propertyType: "apartment", publicationStatus: "active",
  price: 100000, currency: "USD", totalArea: 80, rooms: 3, bedrooms: 2,
  city: { name: "Córdoba" }, province: { name: "Córdoba" },
  street: "San Martín", streetNumber: "123", images: ["cover.jpg"],
  publisher: { firstName: "Ana", lastName: "Publica" }, latitude: null, longitude: null,
};

describe("diseño del panel administrador", () => {
  afterEach(() => vi.resetAllMocks());

  it("integra publicaciones, usuarios y solicitudes como tabs con acceso directo", async () => {
    propertiesMock.mockResolvedValue({ properties: [], pagination: { total: 0 } });
    usersMock.mockResolvedValue({ users: [{ id: "u1", firstName: "Ana", lastName: "Pérez", email: "ana@example.com", phone: "2215551212", role: "interested", accountStatus: "active", createdAt: "2026-01-10T12:00:00Z" }], pagination: { total: 1 } });
    applicationsMock.mockResolvedValue({ applications: [{ id: "a1", userId: "u1", publisherType: "individual", taxId: "20123456789", agencyName: null, phone: "2215551212", status: "pending", reviewedAt: null, reviewedBy: null, rejectionReason: null, createdAt: "2026-02-10T12:00:00Z", updatedAt: "2026-02-10T12:00:00Z", applicant: { id: "u1", firstName: "Ana", lastName: "Pérez", email: "ana@example.com", phone: "2215551212", role: "interested", accountStatus: "active" } }] });
    const user = userEvent.setup();
    const { container } = render(<MemoryRouter initialEntries={["/admin?tab=users"]}><AdminDashboard /></MemoryRouter>);

    expect(screen.getByRole("tab", { name: "Usuarios" }).getAttribute("aria-selected")).toBe("true");
    expect(await screen.findByRole("heading", { name: "Gestión de cuentas" })).toBeTruthy();
    expect(screen.getByText("Ana Pérez").closest(".admin-user-card")).toBeTruthy();
    expect(propertiesMock).not.toHaveBeenCalled();
    expect(statisticsMock).not.toHaveBeenCalled();

    await user.click(screen.getByRole("tab", { name: "Solicitudes de publicadores" }));
    expect(screen.getByRole("tab", { name: "Solicitudes de publicadores" }).getAttribute("aria-selected")).toBe("true");
    expect((await screen.findByText("Ana Pérez")).closest(".admin-application-card")).toBeTruthy();
    expect(applicationsMock).toHaveBeenCalledWith("pending");

    await user.click(screen.getByRole("tab", { name: "Publicaciones" }));
    expect(screen.getByRole("tab", { name: "Publicaciones" }).getAttribute("aria-selected")).toBe("true");
    expect(await screen.findByText("No hay publicaciones que coincidan con la búsqueda.")).toBeTruthy();
    expect(container.querySelector(".admin-publications-panel")).toBeTruthy();
  });

  it("abre en Estadísticas, consulta el período elegido y permite ir a las solicitudes", async () => {
    const statistics = {
      pendingRequests: [{ daysAgo: 28, pending: 3, delayed: 1 }, { daysAgo: 0, pending: 9, delayed: 2 }],
      publisherActivation: { evaluated: 6, published: 3, rate: 50, change: 25 },
      consultations: { viewed: 5, consulted: 2, rate: 40, change: -10 },
      cities: [{ cityId: "c1", city: "Rafaela", province: "Santa Fe", viewed: 5, consulted: 2, rate: 40 }],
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
    expect(applicationsMock).toHaveBeenCalledWith("pending");
  });

  it("muestra el detalle con galería, estado y acciones administrativas", async () => {
    propertyMock.mockResolvedValue({ property });
    pauseMock.mockResolvedValue({ property: { ...property, publicationStatus: "paused" } });
    render(<MemoryRouter initialEntries={["/admin/properties/p1"]}><Routes><Route path="/admin/properties/:id" element={<AdminPropertyDetail />} /></Routes></MemoryRouter>);

    expect(await screen.findByRole("heading", { name: "Departamento céntrico" })).toBeTruthy();
    expect(screen.getByText("Galería")).toBeTruthy();
    expect(screen.getByText("Ana Publica")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Historial de cambios" })).toBeTruthy();

    await userEvent.setup().click(screen.getByRole("button", { name: "Pausar publicación" }));
    await userEvent.setup().click(screen.getByRole("button", { name: "Confirmar" }));
    await waitFor(() => expect(pauseMock).toHaveBeenCalledWith("p1"));
    expect(await screen.findByRole("button", { name: "Reactivar publicación" })).toBeTruthy();
  });
});
