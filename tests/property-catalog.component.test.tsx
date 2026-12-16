import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, expect, it, vi } from "vitest";
import PropertyCatalog from "../src/components/PropertyCatalog";

const getPublicProperties = vi.hoisted(() => vi.fn());
const city = { id: "dcaa991f-2f83-4273-a4ea-61f0361c52fb", name: "Rafaela", type: "city", provinceName: "Santa Fe" };

vi.mock("../src/services/publicPropertyService", () => ({ getPublicProperties }));
vi.mock("../src/services/locationService", () => ({ searchLocations: vi.fn(async () => ({ locations: [city] })) }));
vi.mock("../src/components/PropertyList", () => ({ default: () => <div>Resultados del catálogo</div> }));
vi.mock("../src/components/RecentProperties", () => ({ default: () => null }));

beforeEach(() => {
  getPublicProperties.mockReset().mockImplementation(async ({ page }) => ({
    properties: [{ id: "p1" }], pagination: { page, limit: 12, total: 13, totalPages: 2 },
  }));
});

it("vuelve al encabezado de resultados al cambiar de página", async () => {
  const user = userEvent.setup();
  render(<MemoryRouter><PropertyCatalog /></MemoryRouter>);
  await screen.findByText("Página 1 de 2");
  const heading = screen.getByRole("heading", { name: "Propiedades disponibles" });
  const scroll = vi.spyOn(heading, "scrollIntoView");

  await user.click(screen.getByRole("button", { name: "Siguiente" }));
  await screen.findByText("Página 2 de 2");
  expect(document.activeElement).toBe(heading);
  expect(scroll).toHaveBeenCalledExactlyOnceWith({ block: "start", behavior: "auto" });

  await user.click(screen.getByRole("button", { name: "Anterior" }));
  await screen.findByText("Página 1 de 2");
  expect(document.activeElement).toBe(heading);
  expect(scroll).toHaveBeenCalledTimes(2);
  scroll.mockRestore();
});

it("aplica categoría y ubicación al elegirlas y reinicia la paginación", async () => {
  const user = userEvent.setup();
  render(<MemoryRouter initialEntries={["/?page=2"]}><PropertyCatalog /></MemoryRouter>);
  await screen.findByText("Página 2 de 2");
  expect(screen.queryByRole("button", { name: "Buscar", exact: true })).toBeNull();

  screen.getByRole("combobox", { name: "Categoría" }).focus();
  await user.keyboard("{Enter}");
  await user.click(await screen.findByRole("option", { name: "Alquiler", exact: true }));
  await waitFor(() => expect(getPublicProperties).toHaveBeenLastCalledWith(expect.objectContaining({ operationType: "rent", page: 1 }), expect.any(AbortSignal), false));

  const location = screen.getByRole("combobox", { name: "Ubicación" });
  await user.type(location, "rafaela");
  await screen.findByRole("option", { name: /Rafaela/ });
  expect(getPublicProperties).toHaveBeenCalledTimes(2);
  await user.keyboard("{Enter}");
  await waitFor(() => expect(getPublicProperties).toHaveBeenLastCalledWith(expect.objectContaining({ operationType: "rent", cityId: city.id }), expect.any(AbortSignal), false));
  expect(location).toHaveProperty("value", "Rafaela, Santa Fe");

  await user.click(screen.getByRole("button", { name: "Limpiar filtros" }));
  await waitFor(() => expect(getPublicProperties).toHaveBeenLastCalledWith(expect.objectContaining({ operationType: undefined, cityId: undefined }), expect.any(AbortSignal), false));
});

it("aplica la moneda y los importes válidos en vivo y mantiene abierto el precio", async () => {
  const user = userEvent.setup();
  render(<MemoryRouter><PropertyCatalog /></MemoryRouter>);
  await screen.findByText("Resultados del catálogo");
  await user.click(screen.getByRole("button", { name: /^Precio:/ }));
  const price = within(screen.getByRole("dialog", { name: "Filtrar por precio" }));
  expect(price.queryByRole("button", { name: "Aplicar" })).toBeNull();
  await user.click(price.getByRole("radio", { name: "USD" }));
  await waitFor(() => expect(getPublicProperties).toHaveBeenLastCalledWith(expect.objectContaining({ currency: "USD", minPrice: undefined }), expect.any(AbortSignal), false));

  const min = price.getByRole("textbox", { name: "Desde" });
  await user.type(min, "150000,5");
  expect(getPublicProperties).toHaveBeenCalledTimes(2);
  await waitFor(() => expect(getPublicProperties).toHaveBeenLastCalledWith(expect.objectContaining({ currency: "USD", minPrice: 150000.5 }), expect.any(AbortSignal), false));
  expect(min).toHaveProperty("value", "150000,5");
  expect(document.activeElement).toBe(min);

  const max = price.getByRole("textbox", { name: "Hasta" });
  await user.type(max, "100000");
  expect(price.getByText("El precio máximo debe ser mayor o igual al mínimo.")).toBeTruthy();
  expect(getPublicProperties).toHaveBeenCalledTimes(3);
  await user.clear(max);
  await user.type(max, "200000");
  await waitFor(() => expect(getPublicProperties).toHaveBeenLastCalledWith(expect.objectContaining({ minPrice: 150000.5, maxPrice: 200000 }), expect.any(AbortSignal), false));

  await user.click(price.getByRole("button", { name: "Limpiar precio" }));
  await waitFor(() => expect(getPublicProperties).toHaveBeenLastCalledWith(expect.objectContaining({ currency: undefined, minPrice: undefined, maxPrice: undefined }), expect.any(AbortSignal), false));
});
