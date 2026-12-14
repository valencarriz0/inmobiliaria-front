import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { paginationFor } from "./pagination-fixtures";
import { AdminPropertiesSection } from "../src/pages/Admin/AdminPropertiesSection";

const propertiesMock = vi.hoisted(() => vi.fn());
const usersMock = vi.hoisted(() => vi.fn());
const pauseMock = vi.hoisted(() => vi.fn());
const deleteMock = vi.hoisted(() => vi.fn());

vi.mock("../src/services/adminService", () => ({ adminService: { properties: propertiesMock, users: usersMock, pauseProperty: pauseMock, reactivateProperty: vi.fn(), deleteProperty: deleteMock } }));
vi.mock("../src/services/locationService", () => ({
  searchLocations: vi.fn(async () => ({ locations: [{ id: "8f891fa6-c31a-4082-b32f-e2d306d19a9d", name: "Córdoba", type: "province" }] })),
  getProvinces: vi.fn(async () => ({ provinces: [{ id: "8f891fa6-c31a-4082-b32f-e2d306d19a9d", name: "Córdoba" }] })),
}));

const property = { id: "p1", title: "Departamento céntrico", publisherId: "publisher-1", images: ["cover.jpg"], price: 100000, currency: "USD", city: { name: "Villa Allende" }, province: { name: "Córdoba" }, operationType: "sale", publicationStatus: "active", publisher: { agencyName: "Inmobiliaria Centro" }, activity: { views: 26, consultations: 4 } };
const owner = { id: "15b5bc88-1a5c-4f61-86eb-f8c56fb70e30", firstName: "Ana", lastName: "Pública", email: "ana@example.com" };

describe("AdminPropertiesSection", () => {
  afterEach(() => vi.resetAllMocks());

  it("muestra la actividad, el publicador y la ubicación junto al acceso al detalle y las acciones", async () => {
    const deleted = { ...property, id: "p2", title: "Casa eliminada", publicationStatus: "deleted", images: [], city: null, province: null, publisher: null, activity: { views: 0, consultations: 0 } };
    propertiesMock.mockResolvedValue({ properties: [property, deleted], pagination: paginationFor(2) });
    usersMock.mockResolvedValue({ users: [{ id: "publisher-1", firstName: "Ana", lastName: "Publica" }], pagination: {} });
    const { container } = render(<MemoryRouter><AdminPropertiesSection /></MemoryRouter>);

    expect(await screen.findByRole("heading", { name: "Departamento céntrico" })).toBeTruthy();
    expect(screen.getAllByRole("article")).toHaveLength(2);
    const [activeCard, deletedCard] = screen.getAllByRole("article").map((card) => within(card));
    const detailLink = activeCard.getByRole("link", { name: "Departamento céntrico" });
    const actions = activeCard.getByRole("button", { name: "Acciones para Departamento céntrico" });
    expect(detailLink.getAttribute("href")).toBe("/admin/properties/p1");
    expect(activeCard.getByRole("link", { name: "Ver detalle de Departamento céntrico" }).getAttribute("href")).toBe("/admin/properties/p1");
    expect(activeCard.getByText("Vistas").textContent).toContain("Vistas 26");
    expect(activeCard.getByText("Consultas").textContent).toContain("Consultas 4");
    expect(activeCard.getByText("Inmobiliaria Centro")).toBeTruthy();
    expect(activeCard.getByText("Villa Allende, Córdoba")).toBeTruthy();
    expect(deletedCard.getByRole("link", { name: "Casa eliminada" }).getAttribute("href")).toBe("/admin/properties/p2");
    expect(deletedCard.getByRole("link", { name: "Ver detalle de Casa eliminada" }).getAttribute("href")).toBe("/admin/properties/p2");
    expect(deletedCard.getByText("Vistas").textContent).toContain("Vistas 0");
    expect(deletedCard.getByText("Consultas").textContent).toContain("Consultas 0");
    expect(deletedCard.getByText("No informado")).toBeTruthy();
    expect(deletedCard.getByText("No informada")).toBeTruthy();
    expect(deletedCard.queryByRole("button", { name: "Acciones para Casa eliminada" })).toBeNull();
    expect(container.querySelector("table")).toBeNull();
    expect(container.querySelector(".publisher-operation-badge")?.textContent).toBe("Venta");
    expect(screen.queryByRole("link", { name: "Ver Más" })).toBeNull();
    await userEvent.setup().click(actions);
    expect(screen.getAllByRole("menuitem").map((item) => item.textContent?.trim())).toEqual(["Pausar", "Eliminar"]);
  });

  it("muestra el error del servicio y permite reintentar", async () => {
    propertiesMock.mockRejectedValueOnce(new Error("No se pudo cargar publicaciones")).mockResolvedValueOnce({ properties: [], pagination: paginationFor(0) });
    usersMock.mockResolvedValue({ users: [], pagination: {} });
    render(<MemoryRouter><AdminPropertiesSection /></MemoryRouter>);

    expect((await screen.findByRole("alert")).textContent).toContain("No se pudo cargar publicaciones");
    await userEvent.setup().click(screen.getByRole("button", { name: "Reintentar" }));
    await waitFor(() => expect(propertiesMock).toHaveBeenCalledTimes(2));
  });

  it("permite pausar desde el menú y actualiza el listado", async () => {
    const paused = { ...property, publicationStatus: "paused" };
    propertiesMock.mockResolvedValueOnce({ properties: [property], pagination: paginationFor(1) })
      .mockResolvedValueOnce({ properties: [paused], pagination: paginationFor(1) });
    usersMock.mockResolvedValue({ users: [], pagination: paginationFor(0) });
    pauseMock.mockResolvedValue({ property: paused });
    const user = userEvent.setup();
    render(<MemoryRouter><AdminPropertiesSection /></MemoryRouter>);

    await screen.findByText("Departamento céntrico");
    await user.click(screen.getByRole("button", { name: "Acciones para Departamento céntrico" }));
    await user.click(screen.getByRole("menuitem", { name: "Pausar" }));
    screen.getByRole("combobox", { name: "Motivo" }).focus();
    await user.keyboard("{Enter}");
    await user.click(await screen.findByRole("option", { name: "Publicación duplicada" }));
    await user.click(screen.getByRole("button", { name: "Confirmar" }));

    await waitFor(() => expect(pauseMock).toHaveBeenCalledWith("p1", { reason: "duplicate" }));
    expect(await screen.findByText("Pausada")).toBeTruthy();
    expect(propertiesMock).toHaveBeenCalledTimes(2);
  });

  it("exige observaciones para Otro motivo y conserva los datos al fallar la eliminación", async () => {
    propertiesMock.mockResolvedValueOnce({ properties: [property], pagination: paginationFor(1) })
      .mockResolvedValueOnce({ properties: [], pagination: paginationFor(0) });
    deleteMock.mockRejectedValueOnce(new Error("Sin conexión")).mockResolvedValueOnce({ property });
    const user = userEvent.setup();
    render(<MemoryRouter><AdminPropertiesSection /></MemoryRouter>);

    await user.click(await screen.findByRole("button", { name: "Acciones para Departamento céntrico" }));
    await user.click(screen.getByRole("menuitem", { name: "Eliminar" }));
    const dialog = within(await screen.findByRole("alertdialog", { name: "Eliminar publicación" }));
    const confirm = dialog.getByRole("button", { name: "Confirmar" });
    expect(confirm).toHaveProperty("disabled", true);
    dialog.getByRole("combobox", { name: "Motivo" }).focus();
    await user.keyboard("{Enter}");
    expect((await screen.findAllByRole("option")).map(({ textContent }) => textContent)).toEqual([
      "Información incorrecta o desactualizada", "Contenido inapropiado", "Publicación duplicada", "Otro motivo",
    ]);
    await user.click(screen.getByRole("option", { name: "Otro motivo" }));
    const observations = dialog.getByRole("textbox", { name: /Observaciones adicionales/ });
    expect(observations).toHaveProperty("required", true);
    await user.type(observations, "   ");
    expect(confirm).toHaveProperty("disabled", true);
    await user.type(observations, "Motivo informado.");
    await user.click(confirm);
    expect(await dialog.findByText("Sin conexión")).toBeTruthy();
    expect(observations).toHaveProperty("value", "   Motivo informado.");
    await user.click(confirm);
    expect(await screen.findByText("No hay publicaciones que coincidan con la búsqueda.")).toBeTruthy();
    expect(deleteMock).toHaveBeenCalledTimes(2);
    expect(deleteMock).toHaveBeenLastCalledWith("p1", { reason: "other", observations: "Motivo informado." });
  });

  it("aplica los filtros al seleccionarlos y conserva los criterios al paginar", async () => {
    propertiesMock.mockImplementation(async ({ page, q }) => ({
      properties: [{ ...property, title: page === "2" ? "Casa en página 2" : property.title }],
      pagination: { page: Number(page), limit: 20, total: q ? 21 : 1, totalPages: q ? 2 : 1 },
    }));
    usersMock.mockResolvedValue({ users: [owner], pagination: {} });
    const user = userEvent.setup();
    render(<MemoryRouter><AdminPropertiesSection /></MemoryRouter>);
    await screen.findByText("Departamento céntrico");

    await user.type(screen.getByRole("searchbox", { name: "Título, dirección o ID" }), "Colon 123");
    expect(propertiesMock).toHaveBeenCalledTimes(1);
    await user.type(screen.getByRole("combobox", { name: "Publicador" }), "Ana Pública");
    await user.click(await screen.findByRole("option", { name: "Ana Pública · ana@example.com" }));
    expect(usersMock).toHaveBeenCalledWith({ q: "Ana Pública", role: "publisher", limit: "20" }, expect.any(AbortSignal));
    await waitFor(() => expect(propertiesMock).toHaveBeenLastCalledWith(expect.objectContaining({ q: "Colon 123", publisherId: owner.id }), expect.any(AbortSignal)));
    await user.click(screen.getByRole("button", { name: "Más filtros" }));
    await user.type(screen.getByRole("combobox", { name: "Ubicación" }), "cordoba");
    await user.click(await screen.findByRole("option", { name: /Córdoba/ }));
    screen.getByRole("combobox", { name: "Tipo de inmueble" }).focus();
    await user.keyboard("{Enter}");
    await user.click(await screen.findByRole("option", { name: "Casa" }));
    expect(screen.queryByRole("button", { name: "Buscar", exact: true })).toBeNull();
    const applied = { page: "1", q: "Colon 123", publisherId: owner.id, propertyType: "house", provinceId: "8f891fa6-c31a-4082-b32f-e2d306d19a9d" };
    await waitFor(() => expect(propertiesMock).toHaveBeenLastCalledWith(expect.objectContaining(applied), expect.any(AbortSignal)));
    await user.click(await screen.findByRole("button", { name: "Siguiente" }));
    expect(await screen.findByText("Casa en página 2")).toBeTruthy();
    expect(screen.getByText("21 de 21 publicaciones")).toBeTruthy();
    expect(propertiesMock).toHaveBeenLastCalledWith(expect.objectContaining({ ...applied, page: "2" }), expect.any(AbortSignal));
    await user.click(screen.getByRole("button", { name: "Limpiar filtros" }));
    await waitFor(() => expect(propertiesMock).toHaveBeenLastCalledWith(expect.objectContaining({ page: "1", q: undefined, publisherId: undefined }), expect.any(AbortSignal)));
  });

  it("consulta tras una pausa de escritura y descarta resultados anteriores", async () => {
    const previousSearch = Promise.withResolvers<{ properties: typeof property[]; pagination: object }>();
    const pagination = { page: 1, limit: 20, total: 1, totalPages: 1 };
    propertiesMock.mockImplementation(async ({ q }) => {
      if (q === "casa") return previousSearch.promise;
      return { properties: [{ ...property, title: q === "casas" ? "Casas encontradas" : property.title }], pagination };
    });
    const user = userEvent.setup();
    render(<MemoryRouter><AdminPropertiesSection /></MemoryRouter>);
    await screen.findByText("Departamento céntrico");
    const searchbox = screen.getByRole("searchbox", { name: "Título, dirección o ID" });

    await user.type(searchbox, "casa");
    expect(propertiesMock).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(propertiesMock).toHaveBeenCalledTimes(2));
    expect(propertiesMock).toHaveBeenLastCalledWith(expect.objectContaining({ q: "casa" }), expect.any(AbortSignal));
    const previousSignal: AbortSignal = propertiesMock.mock.calls[1][1];
    expect(document.activeElement).toBe(searchbox);

    await user.type(searchbox, "s");
    expect(previousSignal.aborted).toBe(true);
    expect(screen.getByText("Departamento céntrico")).toBeTruthy();
    expect(await screen.findByText("Casas encontradas")).toBeTruthy();
    await act(async () => previousSearch.resolve({ properties: [{ ...property, title: "Resultado anterior" }], pagination }));
    expect(screen.queryByText("Resultado anterior")).toBeNull();
    expect(propertiesMock).toHaveBeenCalledTimes(3);
  });
});
