import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, expect, it, vi } from "vitest";
import PropertyConsultations from "../src/components/PropertyConsultations";
import PublisherDashboard from "../src/pages/Publisher/HomePublisher";
import Activity from "../src/pages/User/Activity";
import type { Consultation } from "../src/types/consultation";

const services = vi.hoisted(() => ({
  mine: vi.fn(),
  publisher: vi.fn(),
  notifications: vi.fn(),
  markRead: vi.fn(),
}));

vi.mock("../src/components/HeaderUser", () => ({ default: () => null }));
vi.mock("../src/hooks/use-publisher-properties", () => ({
  usePublisherProperties: () => ({ properties: [], loading: false, error: null }),
}));
vi.mock("../src/services/publisherMetricsService", async (importOriginal) => ({
  ...await importOriginal<typeof import("../src/services/publisherMetricsService")>(),
  getPublisherMetrics: vi.fn(async () => ({ properties: [] })),
}));
vi.mock("../src/services/consultationService", () => ({
  consultationService: { mine: services.mine, publisher: services.publisher },
}));
vi.mock("../src/services/notificationService", () => ({
  notificationService: { list: services.notifications, read: services.markRead },
}));

const consultation: Consultation = {
  id: "consultation-1",
  propertyId: "property-1",
  createdAt: "2026-10-20T12:00:00Z",
  firstName: "Ana",
  lastName: "Pérez",
  email: "ana@example.com",
  phone: "+54 351 555 0100",
  message: "¿Aceptan crédito hipotecario?",
  property: {
    id: "property-1", title: "Casa con patio", operationType: "sale", price: 120000, currency: "USD",
    images: ["cover.jpg", "inside.jpg"],
    city: { id: "city-1", name: "Córdoba" }, province: { id: "province-1", name: "Córdoba" },
  },
};
const anotherConsultation: Consultation = {
  ...consultation,
  id: "consultation-2",
  propertyId: "property-2",
  createdAt: "2026-10-21T12:00:00Z",
  firstName: "Diego",
  lastName: "Ruiz",
  email: "diego@example.com",
  message: null,
  property: { ...consultation.property, id: "property-2", title: "Departamento céntrico", city: null, province: null },
};

function renderPage(path: string) {
  return render(<MemoryRouter initialEntries={[path]}><Routes>
    <Route path="/activity" element={<Activity />} />
    <Route path="/detailPublisher/property-1" element={<PropertyConsultations propertyId="property-1" />} />
    <Route path="/dashboard" element={<PublisherDashboard />} />
  </Routes></MemoryRouter>);
}

beforeEach(() => {
  services.mine.mockResolvedValue([consultation, anotherConsultation]);
  services.publisher.mockResolvedValue([consultation, anotherConsultation]);
  services.notifications.mockResolvedValue({
    notifications: [{ id: "notification-1", type: "new_consultation", consultationId: consultation.id, readAt: null }],
  });
  services.markRead.mockResolvedValue(undefined);
});

it("filtra las consultas enviadas por ubicación y mensaje, y permite limpiar la búsqueda", async () => {
  const user = userEvent.setup();
  renderPage("/activity");
  const search = await screen.findByRole("searchbox", { name: "Buscar consultas enviadas" });
  expect(screen.getAllByRole("heading", { name: /^Consulta por/ }).map(({ textContent }) => textContent)).toEqual([
    "Consulta por Departamento céntrico", "Consulta por Casa con patio",
  ]);
  screen.getByRole("combobox", { name: "Ordenar consultas enviadas" }).focus();
  await user.keyboard("{Enter}");
  await user.click(await screen.findByRole("option", { name: "Más antiguas" }));
  expect(screen.getAllByRole("heading", { name: /^Consulta por/ })[0].textContent).toBe("Consulta por Casa con patio");

  await user.type(search, "CORDOBA credito");
  expect(screen.getByText("Consulta por Casa con patio")).toBeTruthy();
  expect(screen.queryByText("Consulta por Departamento céntrico")).toBeNull();
  expect(screen.getByRole("status").textContent).toBe("1 de 2 consultas");

  await user.clear(search);
  await user.type(search, "sin coincidencias");
  expect(screen.getByRole("status").textContent).toContain("No encontramos consultas");
  await user.click(screen.getByRole("button", { name: "Limpiar búsqueda" }));
  expect(screen.getByText("Consulta por Departamento céntrico")).toBeTruthy();
  expect(document.activeElement).toBe(search);
  expect(services.mine).toHaveBeenCalledOnce();
  expect(services.publisher).not.toHaveBeenCalled();
});

it("filtra las consultas recibidas por nombre y correo y mantiene la acción para marcarlas como vistas", async () => {
  const user = userEvent.setup();
  renderPage("/dashboard?tab=consultations");
  const search = await screen.findByRole("searchbox", { name: "Buscar consultas recibidas" });
  expect(screen.getAllByRole("article")[0].textContent).toContain("Diego Ruiz");
  screen.getByRole("combobox", { name: "Ordenar consultas recibidas" }).focus();
  await user.keyboard("{Enter}");
  await user.click(await screen.findByRole("option", { name: "Nuevas primero" }));
  expect(screen.getAllByRole("article")[0].textContent).toContain("Ana Pérez");

  await user.type(search, "ana perez");
  expect(screen.getByText("Ana Pérez")).toBeTruthy();
  expect(screen.queryByText("Diego Ruiz")).toBeNull();
  await user.click(screen.getByRole("button", { name: "Marcar como vista" }));
  expect(services.markRead).toHaveBeenCalledWith("notification-1");
  await waitFor(() => expect(screen.queryByText("Nueva")).toBeNull());

  await user.clear(search);
  expect(screen.getAllByRole("article")[0].textContent).toContain("Diego Ruiz");
  await user.type(search, "diego@");
  expect(screen.getByText("Diego Ruiz")).toBeTruthy();
  expect(screen.queryByText("Ana Pérez")).toBeNull();
  expect(services.publisher).toHaveBeenCalledOnce();
  expect(services.mine).not.toHaveBeenCalled();
});

it("abre el listado completo de consultas de una propiedad desde su detalle y permite quitar el filtro", async () => {
  const propertyConsultations = [consultation, ...[2, 3, 4].map((index) => ({
    ...consultation,
    id: `house-consultation-${index}`,
  }))];
  services.publisher.mockImplementation(async (propertyId?: string) => propertyId
    ? propertyConsultations : [...propertyConsultations, anotherConsultation]);
  const user = userEvent.setup();
  renderPage("/detailPublisher/property-1");

  await user.click(await screen.findByText("Consultas recibidas (4)"));
  await user.click(screen.getByRole("link", { name: "Ver todas las consultas" }));

  expect(await screen.findByRole("heading", { name: "Consultas recibidas" })).toBeTruthy();
  expect(await screen.findAllByRole("heading", { name: "Consulta por Casa con patio" })).toHaveLength(4);
  expect(screen.queryByRole("heading", { name: "Consulta por Departamento céntrico" })).toBeNull();
  expect(screen.getByText("Casa con patio", { selector: "p" })).toBeTruthy();
  expect(services.publisher).toHaveBeenLastCalledWith("property-1", expect.any(AbortSignal));

  await user.click(screen.getByRole("button", { name: "Quitar filtro" }));
  expect(await screen.findByRole("heading", { name: "Consulta por Departamento céntrico" })).toBeTruthy();
  expect(screen.getAllByRole("heading", { name: "Consulta por Casa con patio" })).toHaveLength(4);
  expect(screen.queryByRole("button", { name: "Quitar filtro" })).toBeNull();
  expect(services.publisher).toHaveBeenLastCalledWith(undefined, expect.any(AbortSignal));
});
