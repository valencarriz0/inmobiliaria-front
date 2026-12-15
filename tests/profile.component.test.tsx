import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { expect, it, vi } from "vitest";
import Profile from "../src/pages/User/Profile";
import { ApiError } from "../src/services/api";

const { changePassword, logout, updateProfile, resignPublishing, currentRole, refreshUser, getMyPublisherApplication } = vi.hoisted(() => ({
  changePassword: vi.fn(), logout: vi.fn(), updateProfile: vi.fn(), resignPublishing: vi.fn(), currentRole: vi.fn(() => "publisher"),
  refreshUser: vi.fn(async () => null),
  getMyPublisherApplication: vi.fn().mockResolvedValue({ application: null }),
}));

vi.mock("../src/hooks/use-auth", () => ({
  useAuth: () => ({
    user: { id: "publisher-1", firstName: "Martina", lastName: "Costa", email: "martina@example.com", phone: "+54 11 5555 0100", role: currentRole(), accountStatus: "active" },
    changePassword,
    logout,
    updateProfile,
    resignPublishing,
    refreshUser,
  }),
}));
vi.mock("../src/components/HeaderUser", () => ({ default: () => null }));
vi.mock("../src/services/publisherApplicationService", () => ({ getMyPublisherApplication }));

it.each([
  ["pending", "Pendiente"],
  ["approved", "Aprobada"],
  ["rejected", "Rechazada"],
  ["revoked", "Permiso retirado"],
])("muestra el badge de la solicitud con estado %s", async (status, label) => {
  currentRole.mockReturnValue("interested");
  getMyPublisherApplication.mockResolvedValueOnce({ application: { status } });
  try {
    render(<MemoryRouter initialEntries={["/profile"]}><Profile /></MemoryRouter>);

    const badge = await screen.findByText(label);
    expect(badge.classList.contains("publisher-status")).toBe(true);
    expect(badge.classList.contains(`is-${status}`)).toBe(true);
  } finally {
    currentRole.mockReturnValue("publisher");
  }
});

it("pide confirmación antes de la baja y muestra el nuevo rol al completarla", async () => {
  const app = <MemoryRouter initialEntries={["/profile"]}><Profile /></MemoryRouter>;
  const view = render(app);
  const user = userEvent.setup();
  const button = screen.getByRole("button", { name: "Darme de baja como publicador" });
  await user.click(button);
  let modal = within(screen.getByRole("alertdialog", { name: "¿Darte de baja como publicador?" }));
  expect(modal.getByText(/tus publicaciones activas quedarán pausadas/)).toBeTruthy();
  await user.click(modal.getByRole("button", { name: "Cancelar" }));
  expect(resignPublishing).not.toHaveBeenCalled();

  resignPublishing.mockRejectedValueOnce(new ApiError(0, "No se pudo conectar con el servidor."));
  resignPublishing.mockResolvedValueOnce({ message: "Te diste de baja como publicador." });
  await user.click(button);
  modal = within(screen.getByRole("alertdialog", { name: "¿Darte de baja como publicador?" }));
  const confirm = modal.getByRole("button", { name: "Confirmar baja" });
  await user.click(confirm);
  expect(await modal.findByText("No se pudo conectar con el servidor.")).toBeTruthy();
  await user.click(confirm);
  expect(await screen.findByText("Te diste de baja como publicador.")).toBeTruthy();

  currentRole.mockReturnValueOnce("interested").mockReturnValue("interested");
  try {
    view.rerender(<MemoryRouter initialEntries={["/profile"]}><Profile /></MemoryRouter>);
    expect(await screen.findByText("Interesado")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Darme de baja como publicador" })).toBeNull();
    expect(screen.getByText("Te diste de baja como publicador.")).toBeTruthy();
  } finally {
    currentRole.mockReturnValue("publisher");
  }
});

function PasswordChangedPage() {
  const { state } = useLocation();
  return state?.passwordChanged && <p>Contraseña actualizada</p>;
}

it("muestra el correo en el encabezado y guarda los datos editables del perfil", async () => {
  updateProfile.mockResolvedValueOnce(undefined);
  const user = userEvent.setup();
  render(<MemoryRouter initialEntries={["/profile"]}><Profile /></MemoryRouter>);

  const email = screen.getByText("martina@example.com");
  expect(email.previousElementSibling?.textContent).toBe("Martina Costa");
  await user.click(screen.getByRole("button", { name: "Editar perfil" }));
  expect(screen.getAllByText("martina@example.com")).toEqual([email]);
  expect(screen.queryByRole("textbox", { name: /correo electrónico/i })).toBeNull();

  const name = screen.getByRole("textbox", { name: "Nombre" });
  await user.clear(name);
  await user.type(name, "Mariana");
  await user.click(screen.getByRole("button", { name: "Guardar cambios" }));
  expect(await screen.findByText("Perfil actualizado correctamente.")).toBeTruthy();
  expect(updateProfile).toHaveBeenCalledWith({ firstName: "Mariana", lastName: "Costa", phone: "+54 11 5555 0100" });
});

it("abre el formulario de contraseña bajo demanda, limpia los datos al cerrarlo y permite reintentar", async () => {
  changePassword
    .mockRejectedValueOnce(new ApiError(400, "La contraseña actual es incorrecta."))
    .mockRejectedValueOnce(new ApiError(0, "No se pudo conectar con el servidor."))
    .mockResolvedValueOnce(undefined);
  const user = userEvent.setup();
  const errorMessage = "Datos inválidos, revise las credenciales.";
  render(
    <MemoryRouter initialEntries={["/profile"]}>
      <Routes>
        <Route path="/profile" element={<Profile />} />
        <Route path="/" element={<PasswordChangedPage />} />
      </Routes>
    </MemoryRouter>,
  );

  const personalTab = screen.getByRole("tab", { name: "Datos personales", selected: true });
  expect(screen.getByRole("tabpanel", { name: "Datos personales" })).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Cambiar contraseña" })).toBeNull();
  await user.click(personalTab);
  await user.keyboard("{ArrowRight}");
  expect(await screen.findByRole("tab", { name: "Seguridad", selected: true })).toBe(document.activeElement);
  expect(screen.queryByRole("tabpanel", { name: "Datos personales" })).toBeNull();

  const toggle = screen.getByRole("button", { name: "Cambiar contraseña" });
  expect(toggle.getAttribute("aria-expanded")).toBe("false");
  expect(screen.queryByLabelText(/^Contraseña actual/)).toBeNull();
  await user.click(toggle);
  expect(toggle.getAttribute("aria-expanded")).toBe("true");
  await user.type(screen.getByLabelText(/^Contraseña actual/), "borrador");
  await user.click(screen.getByRole("button", { name: "Ocultar formulario" }));
  await user.click(toggle);

  const current = screen.getByLabelText<HTMLInputElement>(/^Contraseña actual/);
  expect(current.value).toBe("");
  const submit = screen.getByRole("button", { name: "Cambiar contraseña" });
  await user.click(submit);
  expect(screen.getByRole("alert").textContent).toBe(errorMessage);
  expect(document.activeElement).toBe(current);
  expect(changePassword).not.toHaveBeenCalled();

  await user.type(current, "Anterior123");
  await user.type(screen.getByLabelText(/^Nueva contraseña/), "Nueva456");
  await user.type(screen.getByLabelText(/^Repetir nueva contraseña/), "Nueva456");
  await user.click(submit);
  const warning = await screen.findByRole("alert");
  expect(warning.textContent).toBe(errorMessage);
  expect(warning.classList.contains("bg-destructive/10")).toBe(true);
  expect(submit.closest("form")?.getAttribute("aria-describedby")).toBe(warning.id);
  expect(changePassword).toHaveBeenCalledOnce();

  await user.click(submit);
  expect((await screen.findByRole("alert")).textContent).toBe(errorMessage);
  expect(changePassword).toHaveBeenCalledTimes(2);
  expect(logout).not.toHaveBeenCalled();

  await user.click(submit);
  expect(await screen.findByText("Contraseña actualizada")).toBeTruthy();
  expect(changePassword).toHaveBeenLastCalledWith({ currentPassword: "Anterior123", newPassword: "Nueva456", newPasswordConfirm: "Nueva456" });
  expect(logout).toHaveBeenCalledOnce();
});
