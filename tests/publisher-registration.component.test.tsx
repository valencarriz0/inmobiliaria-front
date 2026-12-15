import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, useLocation } from "react-router-dom";
import { beforeEach, expect, it, vi } from "vitest";
import { formatDate } from "../src/lib/formatters";
import App from "../src/routes/App";
import { ApiError } from "../src/services/api";

const { useAuthMock, registerPublic, getMyPublisherApplication, createPublisherApplication } = vi.hoisted(() => ({
  useAuthMock: vi.fn(),
  registerPublic: vi.fn(),
  getMyPublisherApplication: vi.fn(),
  createPublisherApplication: vi.fn(),
}));

vi.mock("../src/hooks/use-auth", () => ({ useAuth: useAuthMock }));
vi.mock("../src/components/NotificationsMenu", () => ({ default: () => null }));
vi.mock("../src/services/publisherApplicationService", () => ({ getMyPublisherApplication, createPublisherApplication }));

const account = { firstName: "Martina", lastName: "Costa", email: "martina@example.com", role: "interested", phone: "+54 11 5555 0100" };
const createdAt = "2026-11-28T15:00:00Z";
const applicationInstructions = "Completá estos datos para solicitar la habilitación como publicador.";

beforeEach(() => {
  useAuthMock.mockReturnValue({ user: account, isLoading: false, refreshUser: vi.fn(), registerPublicPublisherApplication: registerPublic });
});

function CurrentPath() {
  return <output aria-label="Ruta actual">{useLocation().pathname}</output>;
}

it("muestra la misma tarjeta de rechazo en el perfil y en la solicitud, y permite volver a solicitar", async () => {
  const reason = "El CUIT informado tiene un dígito incorrecto.";
  const conflict = "El CUIT/CUIL ya está asociado a una solicitud activa.";
  getMyPublisherApplication.mockResolvedValue({ application: { status: "rejected", rejectionReason: reason } });
  createPublisherApplication.mockRejectedValueOnce(new ApiError(409, conflict))
    .mockResolvedValueOnce({ application: { status: "pending", createdAt } });
  const user = userEvent.setup();
  render(<MemoryRouter initialEntries={["/profile"]}><App /></MemoryRouter>);

  const profileCard = within(await screen.findByRole("article"));
  expect(screen.getByRole("link", { name: "Publicar" })).toBeTruthy();
  expect(profileCard.getByRole("heading", { name: "Solicitud de publicador" })).toBeTruthy();
  expect(profileCard.getByText("Rechazada")).toBeTruthy();
  expect(profileCard.getByText(reason)).toBeTruthy();
  await user.click(profileCard.getByRole("link", { name: "Volver a solicitar" }));

  const applicationPage = within(await screen.findByRole("region", { name: "Solicitud de publicador" }));
  const applicationCard = within(await applicationPage.findByRole("article"));
  expect(screen.queryByRole("link", { name: "Publicar" })).toBeNull();
  expect(applicationCard.getByRole("heading", { name: "Solicitud de publicador" })).toBeTruthy();
  expect(applicationCard.getByText("Rechazada")).toBeTruthy();
  expect(applicationCard.getByText(reason)).toBeTruthy();
  await user.click(applicationCard.getByRole("button", { name: "Volver a solicitar" }));

  expect(applicationPage.getByRole("heading", { name: "Alta de publicador", level: 1 })).toBeTruthy();
  expect(applicationPage.getByText(applicationInstructions)).toBeTruthy();
  expect(screen.getByRole("button", { name: "Enviar solicitud" })).toBeTruthy();
  expect(screen.queryByRole("article")).toBeNull();
  expect(screen.getByText(/martina@example.com/)).toBeTruthy();
  expect(screen.queryByRole("textbox", { name: "Nombre" })).toBeNull();
  expect(screen.queryByRole("textbox", { name: "Correo electrónico" })).toBeNull();

  await user.click(screen.getByRole("radio", { name: "Propietario particular" }));
  const taxId = screen.getByRole<HTMLInputElement>("textbox", { name: "CUIT/CUIL del propietario" });
  await user.type(taxId, "20-12345678-0");
  await user.click(screen.getByRole("button", { name: "Enviar solicitud" }));
  expect((await screen.findByRole("alert")).textContent).toBe(conflict);
  expect(screen.queryByRole("article")).toBeNull();
  expect(taxId.value).toBe("20-12345678-0");
  expect(screen.getByRole("radio", { name: "Propietario particular", checked: true })).toBeTruthy();

  await user.clear(taxId);
  await user.type(taxId, "20-12345678-9");
  await user.click(screen.getByRole("button", { name: "Enviar solicitud" }));
  const pendingCard = within(await screen.findByRole("article"));
  expect(pendingCard.getByText("Pendiente")).toBeTruthy();
  expect(pendingCard.getByText(formatDate(createdAt)).getAttribute("datetime")).toBe(createdAt);
  expect(createPublisherApplication).toHaveBeenLastCalledWith({ publisherType: "individual", taxId: "20123456789", phone: account.phone, agencyName: null });
});

it("permite actualizar una solicitud pendiente y reintentar si falla la consulta", async () => {
  const reason = "Falta la documentación del propietario.";
  getMyPublisherApplication.mockResolvedValue({ application: { status: "pending", createdAt } });
  const user = userEvent.setup();
  render(<MemoryRouter initialEntries={["/become-publisher"]}><App /></MemoryRouter>);

  const card = within(await screen.findByRole("article"));
  expect(card.getByRole("heading", { name: "Solicitud de publicador" })).toBeTruthy();
  expect(card.getByText(/te vamos a avisar en notificaciones/i)).toBeTruthy();

  getMyPublisherApplication.mockRejectedValueOnce(new ApiError(503, "No se pudo consultar el estado."));
  await user.click(card.getByRole("button", { name: "Actualizar estado" }));
  expect((await card.findByRole("alert")).textContent).toBe("No se pudo consultar el estado.");
  expect(card.getByText("Pendiente")).toBeTruthy();

  getMyPublisherApplication.mockResolvedValueOnce({ application: { status: "rejected", rejectionReason: reason } });
  await user.click(card.getByRole("button", { name: "Actualizar estado" }));
  const rejectedCard = within(await screen.findByRole("article"));
  expect(rejectedCard.getByText("Rechazada")).toBeTruthy();
  expect(rejectedCard.getByText(reason)).toBeTruthy();
  expect(rejectedCard.getByRole("button", { name: "Volver a solicitar" })).toBeTruthy();
});

it("abre el registro anterior en Publicar y permite registrar una inmobiliaria desde la misma pantalla", async () => {
  useAuthMock.mockReturnValue({ user: null, isLoading: false, authDialog: null, registerPublicPublisherApplication: registerPublic });
  registerPublic.mockResolvedValueOnce({ message: "Recibimos tu solicitud." });
  const user = userEvent.setup();
  render(<MemoryRouter initialEntries={["/register"]}><App /><CurrentPath /></MemoryRouter>);

  const page = within(await screen.findByRole("main"));
  expect(screen.getByLabelText("Ruta actual").textContent).toBe("/post");
  expect(screen.queryByRole("link", { name: "Publicar" })).toBeNull();
  expect(screen.getByRole("button", { name: "Acceder" })).toBeTruthy();
  expect(page.queryByRole("heading", { name: "Publicá tu propiedad" })).toBeNull();
  expect(page.getByRole("heading", { name: "Alta de publicador", level: 1 })).toBeTruthy();
  expect(page.getByText(applicationInstructions)).toBeTruthy();

  await user.click(screen.getByRole("radio", { name: "Inmobiliaria" }));
  await user.type(screen.getByRole("textbox", { name: "Nombre de la persona responsable" }), "Ana");
  await user.type(screen.getByRole("textbox", { name: "Apellido de la persona responsable" }), "Pérez");
  await user.type(screen.getByRole("textbox", { name: "Nombre / Razón social de la inmobiliaria" }), "Inmobiliaria Centro");
  await user.type(screen.getByRole("textbox", { name: "CUIT fiscal con el que opera la inmobiliaria" }), "30-12345678-9");
  await user.type(screen.getByRole("textbox", { name: "WhatsApp / teléfono" }), "+54 11 5555 0100");
  await user.type(screen.getByRole("textbox", { name: "Correo electrónico" }), "ana@example.com");
  await user.type(screen.getByLabelText(/^Contraseña/), "Clave123");
  await user.type(screen.getByLabelText(/^Repetir contraseña/), "Clave123");
  await user.click(screen.getByRole("button", { name: "Enviar solicitud" }));

  expect(await screen.findByRole("heading", { name: "Solicitud enviada" })).toBeTruthy();
  expect(page.getByRole("status").textContent).toBe("El correo de verificación se envió correctamente.");
  expect(page.getByRole("timer").textContent).toBe("1:00");
  expect(page.getByRole("button", { name: "Reenviar correo de verificación" })).toHaveProperty("disabled", true);
  expect(registerPublic).toHaveBeenCalledWith({
    firstName: "Ana", lastName: "Pérez", email: "ana@example.com", phone: "+54 11 5555 0100",
    publisherType: "agency", taxId: "30123456789", agencyName: "Inmobiliaria Centro", password: "Clave123", passwordConfirm: "Clave123",
  });
});
