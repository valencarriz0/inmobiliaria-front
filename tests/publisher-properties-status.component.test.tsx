import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Link, MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { paginationFor } from "./pagination-fixtures";
import { filterPublisherProperties } from "../src/lib/publisher-properties";
import type { PublisherProperty } from "../src/types/publisher-property";
import { publicationListPath } from "../src/lib/publication-search";
import PublisherDashboard from "../src/pages/Publisher/HomePublisher";
import NewProperty from "../src/pages/Publisher/NewProperty";

const listMock = vi.hoisted(() => vi.fn());
const removeMock = vi.hoisted(() => vi.fn());
const metricsMock = vi.hoisted(() => vi.fn());
vi.mock("../src/services/publisherPropertyService", () => ({ publisherPropertyService: { list: listMock, remove: removeMock } }));
vi.mock("../src/hooks/use-auth", () => ({ useAuth: () => ({ user: { role: "publisher" }, logout: vi.fn() }) }));
vi.mock("../src/components/NotificationsMenu", () => ({ default: () => null }));
vi.mock("../src/services/locationService", () => ({ getProvinces: async () => ({ provinces: [] }) }));
vi.mock("../src/services/publisherMetricsService", async (importOriginal) => ({
  ...await importOriginal<typeof import("../src/services/publisherMetricsService")>(),
  getPublisherMetrics: metricsMock,
}));
vi.mock("../src/services/consultationService", () => ({ consultationService: { publisher: vi.fn(async () => ({ consultations: [], pagination: { page: 1, limit: 20, total: 0, totalPages: 0 } })), unreadCount: vi.fn(async () => ({ unreadCount: 0 })) } }));
vi.mock("../src/services/notificationService", () => ({ notificationService: { list: vi.fn(async () => ({ notifications: [] })) } }));

function PublicationReturnLink() {
  const { state } = useLocation();
  return <Link to={publicationListPath("/dashboard", state)}>Volver al listado</Link>;
}

const rental = {
  location: { city: "Córdoba", street: "Colón", number: "123" }, images: ["cover.jpg"], price: 100000,
  currency: "ARS", createdAt: "2026-01-01", operationType: "rent", publicationStatus: "paused",
};

describe("estado de publicaciones del publicador", () => {
  beforeEach(() => {
    metricsMock.mockResolvedValue({ summary: { activeProperties: 1, pausedProperties: 22 }, mostViewed: null });
  });
  afterEach(() => vi.resetAllMocks());

  it("oculta Publicar en el listado y en el formulario de alta, y lo muestra en Consultas", async () => {
    listMock.mockResolvedValue({ properties: [], pagination: paginationFor(0) });
    const user = userEvent.setup();
    render(<MemoryRouter initialEntries={["/dashboard?status=active"]}><Routes>
      <Route path="/dashboard" element={<PublisherDashboard />} />
      <Route path="/newProperty" element={<NewProperty />} />
    </Routes></MemoryRouter>);

    const header = within(screen.getByRole("banner"));
    expect(header.queryByRole("link", { name: "Publicar", exact: true })).toBeNull();
    await user.click(screen.getByRole("tab", { name: "Consultas" }));
    expect(header.getByRole("link", { name: "Publicar", exact: true }).getAttribute("href")).toBe("/newProperty");

    await user.click(screen.getByRole("tab", { name: "Mis publicaciones" }));
    expect(header.queryByRole("link", { name: "Publicar", exact: true })).toBeNull();
    await user.click(screen.getByRole("link", { name: "Nueva publicación" }));
    expect(screen.getByRole("heading", { name: "Publicar nueva propiedad" })).toBeTruthy();
    expect(within(screen.getByRole("banner")).queryByRole("link", { name: "Publicar", exact: true })).toBeNull();
  });

  it("al eliminar la última publicación de una página recarga y vuelve a la anterior", async () => {
    const listing = (id: string, title: string) => ({ ...rental, id, title });
    listMock.mockResolvedValueOnce({ properties: [listing("p1", "Listado inicial")], pagination: paginationFor(21) })
      .mockResolvedValueOnce({ properties: [listing("p21", "Última publicación")], pagination: paginationFor(21, 2) })
      .mockResolvedValueOnce({ properties: [], pagination: paginationFor(20, 2) })
      .mockResolvedValueOnce({ properties: [listing("p1", "Listado actualizado")], pagination: paginationFor(20) });
    removeMock.mockResolvedValue(undefined);
    const user = userEvent.setup();
    render(<MemoryRouter initialEntries={["/dashboard"]}><PublisherDashboard /></MemoryRouter>);
    expect(await screen.findByText("Listado inicial")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Siguiente" }));
    expect(await screen.findByText("Última publicación")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Acciones para Última publicación" }));
    await user.click(screen.getByRole("menuitem", { name: "Eliminar" }));
    await user.click(screen.getByRole("button", { name: "Eliminar", exact: true }));
    expect(await screen.findByText("Listado actualizado")).toBeTruthy();
    expect(removeMock).toHaveBeenCalledWith("p21");
    expect(listMock.mock.calls.map(([filters]) => filters.page)).toEqual([1, 2, 2, 1]);
    expect(screen.queryByRole("navigation", { name: "Paginación de publicaciones" })).toBeNull();
  });

  it("solo muestra Reactivar para las pausas del publicador y mantiene la edición", async () => {
    const properties = [
      { ...rental, id: "p1", title: "Pausada por administración", pausedByAdmin: true },
      { ...rental, id: "p2", title: "Pausada por publicador", pausedByAdmin: false },
    ];
    listMock.mockResolvedValue({ properties, pagination: paginationFor(2) });
    const user = userEvent.setup();
    render(<MemoryRouter initialEntries={["/dashboard"]}><PublisherDashboard /></MemoryRouter>);
    await user.click(await screen.findByRole("button", { name: "Acciones para Pausada por administración" }));
    expect(screen.queryByRole("menuitem", { name: "Reactivar" })).toBeNull();
    expect(screen.getByRole("menuitem", { name: "Editar" }).getAttribute("href")).toBe("/editProperty/p1");
    await user.keyboard("{Escape}");
    await user.click(screen.getByRole("button", { name: "Acciones para Pausada por publicador" }));
    expect(screen.getByRole("menuitem", { name: "Reactivar" })).toBeTruthy();
  });

  it("busca por dirección, combina estado y categoría y vuelve a la página filtrada", async () => {
    const properties = [
      { ...rental, id: "venta", title: "Casa en venta", operationType: "sale", publicationStatus: "active" },
      { ...rental, id: "otra-calle", title: "Alquiler en otra calle", location: { ...rental.location, street: "Rivadavia" } },
      ...Array.from({ length: 21 }, (_, index) => ({ ...rental, id: `p${index + 1}`, title: `Alquiler ${index + 1}` })),
    ] as PublisherProperty[];
    listMock.mockImplementation(async ({ page, limit, q, status, operationType }) => {
      const matches = filterPublisherProperties(properties, { query: q, status, operationType: operationType ?? "" });
      return {
        properties: matches.slice((page - 1) * limit, page * limit),
        pagination: paginationFor(matches.length, page, limit),
      };
    });
    const user = userEvent.setup();
    render(<MemoryRouter initialEntries={["/dashboard"]}><Routes>
      <Route path="/dashboard" element={<PublisherDashboard />} />
      <Route path="/detailPublisher/:id" element={<PublicationReturnLink />} />
    </Routes></MemoryRouter>);
    await screen.findByRole("link", { name: "Casa en venta" });

    const searchbox = screen.getByRole("searchbox", { name: "Título o dirección" });
    await user.type(searchbox, "colon 123");
    await screen.findByText("22 publicaciones de 23");
    expect(screen.queryByRole("link", { name: "Alquiler en otra calle" })).toBeNull();
    expect(document.activeElement).toBe(searchbox);
    screen.getByRole("combobox", { name: "Estado" }).focus();
    await user.keyboard("{Enter}");
    await user.click(await screen.findByRole("option", { name: "Pausadas" }));
    screen.getByRole("combobox", { name: "Categoría" }).focus();
    await user.keyboard("{Enter}");
    await user.click(await screen.findByRole("option", { name: "Alquiler", exact: true }));
    expect(screen.queryByRole("link", { name: "Casa en venta" })).toBeNull();
    expect(await screen.findByText("21 publicaciones de 23")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Buscar", exact: true })).toBeNull();
    expect(listMock).toHaveBeenLastCalledWith(expect.objectContaining({ page: 1, q: "colon 123", status: "paused", operationType: "rent" }), expect.any(AbortSignal));

    await user.click(screen.getByRole("button", { name: "Siguiente" }));
    await user.click(await screen.findByRole("link", { name: "Ver detalle de Alquiler 21" }));
    await user.click(screen.getByRole("link", { name: "Volver al listado" }));
    expect(await screen.findByRole("link", { name: "Alquiler 21" })).toBeTruthy();
    expect(screen.getByText("Página 2 de 2")).toBeTruthy();
    expect(screen.getByRole("searchbox", { name: "Título o dirección" })).toHaveProperty("value", "colon 123");

    await user.click(screen.getByRole("button", { name: "Limpiar filtros" }));
    expect(await screen.findByRole("link", { name: "Casa en venta" })).toBeTruthy();
  });
});
