import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Link, MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { usePublisherProperties } from "../src/hooks/use-publisher-properties";
import { publicationListPath } from "../src/lib/publication-search";
import PublisherDashboard from "../src/pages/Publisher/HomePublisher";

const listMock = vi.hoisted(() => vi.fn());
vi.mock("../src/services/publisherPropertyService", () => ({ publisherPropertyService: { list: listMock } }));
vi.mock("../src/components/HeaderUser", () => ({ default: () => <header>Cabecera</header> }));
vi.mock("../src/services/publisherMetricsService", async (importOriginal) => ({
  ...await importOriginal<typeof import("../src/services/publisherMetricsService")>(),
  getPublisherMetrics: vi.fn(async () => ({ properties: [] })),
}));
vi.mock("../src/services/consultationService", () => ({ consultationService: { publisher: vi.fn(async () => []) } }));
vi.mock("../src/services/notificationService", () => ({ notificationService: { list: vi.fn(async () => ({ notifications: [] })) } }));

function PublicationReturnLink() {
  const { state } = useLocation();
  return <Link to={publicationListPath("/dashboard", state)}>Volver al listado</Link>;
}

function PropertyStatusHarness() {
  const { properties, applyPropertyStatus } = usePublisherProperties();
  return <div>
    <p>{properties[0]?.publicationStatus ?? "Sin publicación"}</p>
    <button onClick={() => applyPropertyStatus("p1", "paused")}>Pausar</button>
    <button onClick={() => applyPropertyStatus("p1", "active")}>Reactivar</button>
    <button onClick={() => applyPropertyStatus("p1", "deleted")}>Eliminar</button>
  </div>;
}

describe("estado de publicaciones del publicador", () => {
  afterEach(() => vi.resetAllMocks());

  it("actualiza y quita cards en memoria sin recargar el listado", async () => {
    listMock.mockResolvedValue({ properties: [{ id: "p1", publicationStatus: "active" }] });
    render(<PropertyStatusHarness />);
    expect(await screen.findByText("active")).toBeTruthy();

    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Pausar" }));
    expect(screen.getByText("paused")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Reactivar" }));
    expect(screen.getByText("active")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Eliminar" }));
    expect(screen.getByText("Sin publicación")).toBeTruthy();
    expect(listMock).toHaveBeenCalledTimes(1);
  });

  it("busca por dirección, combina estado y categoría y vuelve a la página filtrada", async () => {
    const rental = { location: { city: "Córdoba", street: "Colón", number: "123" }, images: ["cover.jpg"], price: 100000, currency: "ARS", createdAt: "2026-01-01", operationType: "rent", publicationStatus: "paused" };
    listMock.mockResolvedValue({ properties: [
      { ...rental, id: "venta", title: "Casa en venta", operationType: "sale", publicationStatus: "active" },
      { ...rental, id: "otra-calle", title: "Alquiler en otra calle", location: { ...rental.location, street: "Rivadavia" } },
      ...Array.from({ length: 21 }, (_, index) => ({ ...rental, id: `p${index + 1}`, title: `Alquiler ${index + 1}` })),
    ] });
    const user = userEvent.setup();
    render(<MemoryRouter initialEntries={["/dashboard"]}><Routes>
      <Route path="/dashboard" element={<PublisherDashboard />} />
      <Route path="/detailPublisher/:id" element={<PublicationReturnLink />} />
    </Routes></MemoryRouter>);
    await screen.findByRole("link", { name: "Casa en venta" });

    const searchbox = screen.getByRole("searchbox", { name: "Título o dirección" });
    await user.type(searchbox, "colon 123");
    expect(screen.queryByRole("link", { name: "Alquiler en otra calle" })).toBeNull();
    expect(document.activeElement).toBe(searchbox);
    screen.getByRole("combobox", { name: "Estado" }).focus();
    await user.keyboard("{Enter}");
    await user.click(await screen.findByRole("option", { name: "Pausadas" }));
    screen.getByRole("combobox", { name: "Categoría" }).focus();
    await user.keyboard("{Enter}");
    await user.click(await screen.findByRole("option", { name: "Alquiler", exact: true }));
    expect(screen.queryByRole("link", { name: "Casa en venta" })).toBeNull();
    expect(screen.getByText("21 publicaciones de 23")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Buscar", exact: true })).toBeNull();
    expect(listMock).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole("button", { name: "Siguiente" }));
    await user.click(screen.getByRole("link", { name: "Alquiler 21" }));
    await user.click(screen.getByRole("link", { name: "Volver al listado" }));
    expect(await screen.findByRole("link", { name: "Alquiler 21" })).toBeTruthy();
    expect(screen.getByText("Página 2 de 2")).toBeTruthy();
    expect(screen.getByRole("searchbox", { name: "Título o dirección" })).toHaveProperty("value", "colon 123");

    await user.click(screen.getByRole("button", { name: "Limpiar filtros" }));
    expect(await screen.findByRole("link", { name: "Casa en venta" })).toBeTruthy();
  });
});
