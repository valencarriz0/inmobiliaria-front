import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import Favorites from "../src/pages/User/Favorites";

const useAuthMock = vi.hoisted(() => vi.fn());
const getPropertyMock = vi.hoisted(() => vi.fn());

vi.mock("../src/hooks/use-auth", () => ({ useAuth: useAuthMock }));
vi.mock("../src/services/publicPropertyService", () => ({ getPublicPropertyById: getPropertyMock }));
vi.mock("../src/components/HeaderUser", () => ({ default: () => <header>Encabezado</header> }));
vi.mock("../src/components/BotonVolver", () => ({ default: () => <button>Volver</button> }));
vi.mock("../src/components/PropertyList", () => ({ default: ({ properties }: { properties: { title: string }[] }) => <ul>{properties.map((property) => <li key={property.title}>{property.title}</li>)}</ul> }));

const auth = (overrides = {}) => ({ favoriteIds: ["p1"], favoritesLoading: false, favoritesError: null, refreshFavorites: vi.fn(), ...overrides });

describe("Favorites", () => {
  afterEach(() => vi.resetAllMocks());

  it("muestra las propiedades favoritas cargadas", async () => {
    useAuthMock.mockReturnValue(auth());
    getPropertyMock.mockResolvedValue({ id: "p1", title: "Casa con patio" });

    render(<MemoryRouter><Favorites /></MemoryRouter>);

    expect(screen.getByRole("status").textContent).toContain("Cargando favoritos");
    expect(await screen.findByText("Casa con patio")).toBeTruthy();
  });

  it("ordena los precios dentro de su moneda y permite volver al orden de guardado", async () => {
    useAuthMock.mockReturnValue(auth({ favoriteIds: ["usd-1", "ars-2", "usd-2", "ars-1"] }));
    const records = {
      "usd-1": { title: "USD menor", price: 60000, currency: "USD" },
      "usd-2": { title: "USD mayor", price: 80000, currency: "USD" },
      "ars-1": { title: "ARS menor", price: 450000, currency: "ARS" },
      "ars-2": { title: "ARS mayor", price: 900000, currency: "ARS" },
    };
    getPropertyMock.mockImplementation(async (id: keyof typeof records) => ({ id, ...records[id] }));
    const user = userEvent.setup();
    render(<MemoryRouter><Favorites /></MemoryRouter>);

    const sort = await screen.findByRole("combobox", { name: "Ordenar favoritos" });
    const titles = () => screen.getAllByRole("listitem").map(({ textContent }) => textContent);
    expect(titles()).toEqual(["USD menor", "ARS mayor", "USD mayor", "ARS menor"]);
    for (const [option, expected] of [
      ["Menor precio", ["ARS menor", "ARS mayor", "USD menor", "USD mayor"]],
      ["Mayor precio", ["ARS mayor", "ARS menor", "USD mayor", "USD menor"]],
      ["Últimos guardados", ["USD menor", "ARS mayor", "USD mayor", "ARS menor"]],
    ] as const) {
      sort.focus();
      await user.keyboard("{Enter}");
      await user.click(await screen.findByRole("option", { name: option }));
      expect(titles()).toEqual(expected);
    }
  });

  it("informa el error y permite reintentar la carga", async () => {
    const refreshFavorites = vi.fn();
    useAuthMock.mockReturnValue(auth({ favoritesError: "No se pudieron cargar favoritos.", refreshFavorites }));

    render(<MemoryRouter><Favorites /></MemoryRouter>);

    expect((await screen.findByRole("alert")).textContent).toContain("No se pudieron cargar favoritos");
    await userEvent.setup().click(screen.getByRole("button", { name: "Reintentar" }));
    await waitFor(() => expect(refreshFavorites).toHaveBeenCalledOnce());
  });
});
