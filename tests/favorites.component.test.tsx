import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import Favorites from "../src/pages/User/Favorites";
import { paginationFor } from "./pagination-fixtures";

const useAuthMock = vi.hoisted(() => vi.fn());
const listMock = vi.hoisted(() => vi.fn());

vi.mock("../src/hooks/use-auth", () => ({ useAuth: useAuthMock }));
vi.mock("../src/services/favoriteService", () => ({ favoriteService: { list: listMock } }));
vi.mock("../src/components/HeaderUser", () => ({ default: () => <header>Encabezado</header> }));
vi.mock("../src/components/BotonVolver", () => ({ default: () => <button>Volver</button> }));
vi.mock("../src/components/PropertyList", () => ({ default: ({ properties }: { properties: { title: string }[] }) => <ul>{properties.map((property) => <li key={property.title}>{property.title}</li>)}</ul> }));

const auth = (favoriteRevision = 0) => ({ user: { id: "usuario" }, favoriteRevision });
const page = (titles: readonly string[], current = 1, total = titles.length) => ({
  favorites: titles.map((title) => ({ title })), pagination: paginationFor(total, current, 12),
});

describe("Favoritos", () => {
  afterEach(() => vi.resetAllMocks());

  it("muestra el estado de carga y las propiedades de la página solicitada", async () => {
    useAuthMock.mockReturnValue(auth());
    listMock.mockResolvedValue(page(["Casa con patio"]));
    render(<MemoryRouter><Favorites /></MemoryRouter>);
    expect(screen.getByRole("status").textContent).toContain("Cargando favoritos");
    expect(await screen.findByText("Casa con patio")).toBeTruthy();
    expect(screen.queryByRole("navigation", { name: "Paginación de favoritos" })).toBeNull();
  });

  it("envía el orden por moneda a la API y permite volver al orden de guardado", async () => {
    useAuthMock.mockReturnValue(auth());
    const ordered = {
      saved: ["USD menor", "ARS mayor", "USD mayor", "ARS menor"],
      "price-asc": ["ARS menor", "ARS mayor", "USD menor", "USD mayor"],
      "price-desc": ["ARS mayor", "ARS menor", "USD mayor", "USD menor"],
    };
    listMock.mockImplementation(async ({ sort }: { sort: keyof typeof ordered }) => page(ordered[sort]));
    const user = userEvent.setup();
    render(<MemoryRouter><Favorites /></MemoryRouter>);

    await screen.findByRole("combobox", { name: "Ordenar favoritos" });
    const titles = () => screen.getAllByRole("listitem").map(({ textContent }) => textContent);
    expect(titles()).toEqual(ordered.saved);
    for (const [option, sort] of [["Menor precio", "price-asc"], ["Mayor precio", "price-desc"], ["Últimos guardados", "saved"]] as const) {
      screen.getByRole("combobox", { name: "Ordenar favoritos" }).focus();
      await user.keyboard("{Enter}");
      await user.click(await screen.findByRole("option", { name: option }));
      await waitFor(() => expect(titles()).toEqual(ordered[sort]));
      expect(listMock).toHaveBeenLastCalledWith({ page: 1, sort }, expect.any(AbortSignal));
    }
  });

  it("consulta la última página válida cuando se elimina el último favorito de la página", async () => {
    useAuthMock.mockReturnValue(auth());
    listMock.mockResolvedValueOnce(page(["Favoritos iniciales"], 1, 13))
      .mockResolvedValueOnce(page(["Último favorito"], 2, 13))
      .mockResolvedValueOnce(page([], 2, 12))
      .mockResolvedValueOnce(page(["Favoritos actualizados"], 1, 12));
    const { rerender } = render(<MemoryRouter><Favorites /></MemoryRouter>);
    expect(await screen.findByText("Página 1 de 2")).toBeTruthy();
    expect((screen.getByRole("button", { name: "Anterior" }) as HTMLButtonElement).disabled).toBe(true);
    await userEvent.setup().click(screen.getByRole("button", { name: "Siguiente" }));
    expect(await screen.findByText("Último favorito")).toBeTruthy();
    expect((screen.getByRole("button", { name: "Siguiente" }) as HTMLButtonElement).disabled).toBe(true);
    expect(listMock).toHaveBeenLastCalledWith({ page: 2, sort: "saved" }, expect.any(AbortSignal));
    useAuthMock.mockReturnValue(auth(1));
    rerender(<MemoryRouter><Favorites /></MemoryRouter>);
    expect(await screen.findByText("Favoritos actualizados")).toBeTruthy();
    expect(screen.queryByRole("navigation", { name: "Paginación de favoritos" })).toBeNull();
    expect(listMock.mock.calls.map(([filters]) => filters.page)).toEqual([1, 2, 2, 1]);
  });

  it("informa el error y permite reintentar hasta obtener una página vacía", async () => {
    useAuthMock.mockReturnValue(auth());
    listMock.mockRejectedValueOnce(new Error("Sin conexión")).mockResolvedValueOnce(page([]));
    render(<MemoryRouter><Favorites /></MemoryRouter>);
    expect((await screen.findByRole("alert")).textContent).toContain("No se pudieron cargar tus propiedades favoritas");
    await userEvent.setup().click(screen.getByRole("button", { name: "Reintentar" }));
    expect(await screen.findByRole("heading", { name: "Todavía no guardaste propiedades" })).toBeTruthy();
    expect(listMock).toHaveBeenCalledTimes(2);
  });
});
