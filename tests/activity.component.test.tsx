import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, useLocation, useNavigate } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { paginationFor } from "./pagination-fixtures";
import Activity from "../src/pages/User/Activity";
import type { SearchAlert } from "../src/types/search-alert";

const services = vi.hoisted(() => ({ mine: vi.fn(), list: vi.fn(), update: vi.fn(), activate: vi.fn(), deactivate: vi.fn(), remove: vi.fn() }));
vi.mock("../src/services/consultationService", () => ({ consultationService: { mine: services.mine } }));
vi.mock("../src/services/searchAlertService", () => ({ searchAlertService: { list: services.list, update: services.update, activate: services.activate, deactivate: services.deactivate, remove: services.remove } }));
vi.mock("../src/components/HeaderUser", () => ({ default: () => <header>Encabezado</header> }));
vi.mock("../src/components/PropertyLocationCombobox", () => ({ default: () => null }));

const alert: SearchAlert = {
  id: "alert-1", name: "Casas en venta", operationType: "sale", propertyType: "house",
  provinceId: null, cityId: null, currency: "USD", minPrice: null, maxPrice: 150000,
  isActive: true, createdAt: "2026-10-21T12:00:00Z", province: null, city: null,
};

function LocationControls() {
  const location = useLocation();
  const navigate = useNavigate();
  return <><output aria-label="Dirección actual">{location.pathname}{location.search}</output><button onClick={() => navigate(-1)}>Atrás en historial</button></>;
}

function renderActivity(path = "/activity") {
  return render(<MemoryRouter initialEntries={[path]}><Activity /><LocationControls /></MemoryRouter>);
}

describe("Mi actividad", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    services.mine.mockResolvedValue({ consultations: [], pagination: paginationFor(0) });
    services.list.mockResolvedValue({ alerts: [alert], pagination: paginationFor(1) });
  });

  it("abre consultas, cambia a alertas y restaura la tab al volver en el historial", async () => {
    const user = userEvent.setup();
    renderActivity("/activity?source=nav");
    expect(await screen.findByText("Todavía no realizaste consultas")).toBeTruthy();
    expect(screen.getByRole("tab", { name: "Mis consultas" }).getAttribute("aria-selected")).toBe("true");
    expect(services.list).not.toHaveBeenCalled();

    await user.click(screen.getByRole("tab", { name: "Mis alertas" }));
    expect(await screen.findByRole("heading", { name: "Casas en venta" })).toBeTruthy();
    expect(screen.getByLabelText("Dirección actual").textContent).toBe("/activity?source=nav&tab=alerts");

    await user.click(screen.getByRole("button", { name: "Atrás en historial" }));
    expect(await screen.findByText("Todavía no realizaste consultas")).toBeTruthy();
    expect(screen.getByRole("tab", { name: "Mis consultas" }).getAttribute("aria-selected")).toBe("true");
  });

  it("abre alertas desde un acceso directo y conserva la edición y el guardado", async () => {
    const user = userEvent.setup();
    services.update.mockImplementation(async () => {
      const updated = { ...alert, name: "Mi búsqueda actualizada" };
      services.list.mockResolvedValue({ alerts: [updated], pagination: paginationFor(1) });
      return { alert: updated };
    });
    renderActivity("/activity?tab=alerts");

    expect(await screen.findByRole("heading", { name: "Casas en venta" })).toBeTruthy();
    expect(services.mine).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Editar" }));
    await user.clear(screen.getByRole("textbox", { name: "Nombre" }));
    await user.type(screen.getByRole("textbox", { name: "Nombre" }), "Mi búsqueda actualizada");
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));

    expect(await screen.findByRole("heading", { name: "Mi búsqueda actualizada" })).toBeTruthy();
    expect(services.update).toHaveBeenCalledWith("alert-1", expect.objectContaining({ name: "Mi búsqueda actualizada", operationType: "sale", propertyType: "house", currency: "USD", maxPrice: 150000 }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("muestra los filtros, abre las coincidencias y permite pausar una alerta", async () => {
    const user = userEvent.setup();
    services.deactivate.mockImplementation(async () => {
      const paused = { ...alert, isActive: false };
      services.list.mockResolvedValue({ alerts: [paused], pagination: paginationFor(1) });
      return { alert: paused };
    });
    services.activate.mockImplementation(async () => {
      services.list.mockResolvedValue({ alerts: [alert], pagination: paginationFor(1) });
      return { alert };
    });
    renderActivity("/activity?tab=alerts");

    expect(await screen.findByRole("heading", { name: "Casas en venta" })).toBeTruthy();
    expect(screen.getByText("Activa").className).toContain("publisher-status");
    expect(screen.getByText("Hasta USD 150.000")).toBeTruthy();
    const matches = screen.getByRole("link", { name: "Ver coincidencias" });
    const moreActions = screen.getByRole("button", { name: "Más acciones para Casas en venta" });
    expect(matches.getAttribute("href")).toBe("/?operation=sale&type=house&currency=USD&maxPrice=150000");

    screen.getByRole("button", { name: "Editar" }).focus();
    await user.tab();
    expect(document.activeElement).toBe(matches);
    await user.tab();
    expect(document.activeElement).toBe(moreActions);

    await user.click(moreActions);
    await user.click(screen.getByRole("menuitem", { name: "Pausar alerta" }));
    expect(services.deactivate).toHaveBeenCalledWith("alert-1");
    expect(await screen.findByText("Pausada")).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "Más acciones para Casas en venta" }));
    await user.click(screen.getByRole("menuitem", { name: "Reactivar" }));
    expect(services.activate).toHaveBeenCalledWith("alert-1");
    expect(await screen.findByText("Activa")).toBeTruthy();
  });

  it("ordena las alertas alfabéticamente y por estado", async () => {
    const inactive = { ...alert, id: "alert-2", name: "Áticos en venta", isActive: false, createdAt: "2026-10-20T12:00:00Z" };
    services.list.mockImplementation(async ({ sort }) => ({
      alerts: sort === "name" ? [inactive, alert] : [alert, inactive],
      pagination: paginationFor(2),
    }));
    const user = userEvent.setup();
    renderActivity("/activity?tab=alerts");

    const sort = await screen.findByRole("combobox", { name: "Ordenar alertas" });
    const first = () => screen.getAllByRole("heading", { level: 2 })[0].textContent;
    expect(first()).toBe("Casas en venta");
    sort.focus();
    await user.keyboard("{Enter}");
    await user.click(await screen.findByRole("option", { name: "Nombre de A a Z" }));
    expect(await screen.findByRole("heading", { name: "Áticos en venta" })).toBeTruthy();
    expect(first()).toBe("Áticos en venta");
    expect(services.list).toHaveBeenLastCalledWith({ sort: "name", page: 1 }, expect.any(AbortSignal));
    sort.focus();
    await user.keyboard("{Enter}");
    await user.click(await screen.findByRole("option", { name: "Activas primero" }));
    expect(await screen.findByRole("heading", { name: "Casas en venta" })).toBeTruthy();
    expect(first()).toBe("Casas en venta");
  });

  it("confirma la eliminación de una alerta antes de quitarla", async () => {
    const user = userEvent.setup();
    services.remove.mockImplementation(async () => {
      services.list.mockResolvedValue({ alerts: [], pagination: paginationFor(0) });
    });
    renderActivity("/activity?tab=alerts");
    expect(await screen.findByRole("heading", { name: "Casas en venta" })).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "Más acciones para Casas en venta" }));
    await user.click(screen.getByRole("menuitem", { name: "Eliminar" }));
    expect(screen.getByRole("alertdialog").textContent).toContain("¿Eliminar esta alerta?");
    expect(services.remove).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Eliminar alerta" }));
    expect(services.remove).toHaveBeenCalledWith("alert-1");
    expect(await screen.findByText("Todavía no creaste alertas")).toBeTruthy();
  });

  it("permite reintentar una carga fallida de alertas dentro de la tab", async () => {
    services.list.mockRejectedValueOnce(new Error("Sin conexión"));
    renderActivity("/activity?tab=alerts");
    expect((await screen.findByRole("alert")).textContent).toContain("No se pudieron cargar tus alertas");

    await userEvent.setup().click(screen.getByRole("button", { name: "Reintentar" }));
    expect(await screen.findByRole("heading", { name: "Casas en venta" })).toBeTruthy();
  });

  it("permite cambiar de tab con el teclado y actualiza su foco y selección", async () => {
    renderActivity();
    const consultations = screen.getByRole("tab", { name: "Mis consultas" });
    consultations.focus();
    await userEvent.setup().keyboard("{ArrowRight}");
    expect(await screen.findByRole("heading", { name: "Casas en venta" })).toBeTruthy();
    const alerts = screen.getByRole("tab", { name: "Mis alertas" });
    expect(alerts.getAttribute("aria-selected")).toBe("true");
    expect(document.activeElement).toBe(alerts);
    expect(screen.getByRole("tabpanel").getAttribute("aria-labelledby")).toBe(alerts.id);
  });
});
