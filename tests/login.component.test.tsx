import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import AuthModals from "../src/components/Modals/AuthModals";
import AuthProvider from "../src/context/AuthProvider";
import App from "../src/routes/App";
import { clearAuthToken } from "../src/services/authStorage";

const email = "usuario@example.com";
const requiredPasswordMessage = "La contraseña es obligatoria.";
const passwordValidationError = {
  error: "Datos inválidos.",
  details: { password: "La contraseña debe tener entre 6 y 72 caracteres y no superar 72 bytes UTF-8." },
};

function jsonResponse(body: object, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

function renderLogin() {
  const fetchMock = vi.fn<typeof fetch>();
  vi.stubGlobal("fetch", fetchMock);
  render(<MemoryRouter><AuthProvider><Routes>
    <Route path="/" element={<AuthModals />} />
    <Route path="/admin" element={<h1>Panel administrador</h1>} />
  </Routes></AuthProvider></MemoryRouter>);
  return fetchMock;
}

afterEach(() => {
  clearAuthToken();
  vi.unstubAllGlobals();
});

it("muestra las credenciales incorrectas en un aviso del formulario y permite reintentar", async () => {
  const fetchMock = renderLogin();
  fetchMock
    .mockResolvedValueOnce(jsonResponse({ error: "Credenciales inválidas." }, 401))
    .mockResolvedValueOnce(jsonResponse({ token: "test-token", user: { id: "admin-1", role: "admin" } }))
    .mockResolvedValueOnce(jsonResponse({ favorites: [] }));
  const user = userEvent.setup();

  await user.click(screen.getByRole("button", { name: "Acceder" }));
  const emailField = screen.getByLabelText(/Correo electrónico/);
  await user.type(emailField, email);
  const password = screen.getByLabelText(/Contraseña/);
  const submit = screen.getByRole("button", { name: "Iniciar sesión" });
  await user.type(password, "clave-incorrecta");
  await user.click(submit);

  const error = await screen.findByRole("alert");
  expect(error).toHaveProperty("textContent", "El correo electrónico o la contraseña son incorrectos.");
  expect(error.classList.contains("bg-destructive/10")).toBe(true);
  expect(password).toHaveProperty("type", "password");
  expect(password).toHaveProperty("value", "clave-incorrecta");
  expect(password).toHaveProperty("disabled", false);
  expect(emailField.getAttribute("aria-invalid")).toBe("false");
  expect(password.getAttribute("aria-invalid")).toBe("false");
  expect(password.closest("form")?.getAttribute("aria-describedby")).toBe(error.id);
  expect(screen.queryByText(requiredPasswordMessage)).toBeNull();

  await user.clear(password);
  await user.type(password, "clave-corregida");
  expect(password.getAttribute("aria-invalid")).toBe("false");
  expect(screen.queryByRole("alert")).toBeNull();
  await user.click(submit);

  expect(await screen.findByRole("heading", { name: "Panel administrador" })).toBeTruthy();
  expect(fetchMock).toHaveBeenNthCalledWith(2, expect.stringMatching(/\/auth\/login$/), expect.objectContaining({
    body: JSON.stringify({ email, password: "clave-corregida" }),
  }));
});

it("agrupa los errores de validación en un aviso y mantiene los campos con estilo normal", async () => {
  const fetchMock = renderLogin();
  const user = userEvent.setup();

  await user.click(screen.getByRole("button", { name: "Acceder" }));
  const emailField = screen.getByLabelText(/Correo electrónico/);
  const password = screen.getByLabelText(/Contraseña/);
  await user.tab();
  expect(document.activeElement).toBe(password);
  expect(screen.queryByRole("alert")).toBeNull();
  await user.click(screen.getByRole("button", { name: "Iniciar sesión" }));

  const warning = screen.getByRole("alert");
  expect(warning.textContent).toBe(`El correo electrónico es obligatorio. ${requiredPasswordMessage}`);
  for (const field of [emailField, password]) {
    expect(field.className).not.toContain("destructive");
    expect(field.getAttribute("aria-invalid")).toBe("true");
    expect(field.getAttribute("aria-describedby")).toBe(warning.id);
  }
  await waitFor(() => expect(document.activeElement).toBe(emailField));
  expect(fetchMock).not.toHaveBeenCalled();
});

it("enfoca el nuevo paso del registro y conserva los datos al volver", async () => {
  const fetchMock = renderLogin();
  const user = userEvent.setup();

  await user.click(screen.getByRole("button", { name: "Acceder" }));
  await user.click(screen.getByRole("button", { name: "Registrate aquí" }));
  const dialog = within(screen.getByRole("dialog", { name: "Registro" }));
  const name = dialog.getByRole("textbox", { name: "Nombre" });

  await user.click(dialog.getByRole("button", { name: "Continuar" }));
  await waitFor(() => expect(document.activeElement).toBe(name));
  expect(dialog.getByText("Paso 1 de 2")).toBeTruthy();

  await user.type(name, "Ana");
  await user.type(dialog.getByRole("textbox", { name: "Apellido" }), "Pérez");
  await user.click(dialog.getByRole("button", { name: "Continuar" }));
  expect(document.activeElement).toBe(dialog.getByRole("heading", { name: "Tu cuenta" }));
  expect(dialog.getByText("Paso 2 de 2")).toBeTruthy();
  await user.type(dialog.getByRole("textbox", { name: "Correo electrónico" }), email);

  await user.click(dialog.getByRole("button", { name: "Volver al paso anterior" }));
  expect(document.activeElement).toBe(dialog.getByRole("heading", { name: "Tus datos" }));
  expect(dialog.getByRole("textbox", { name: "Nombre" })).toHaveProperty("value", "Ana");
  await user.click(dialog.getByRole("button", { name: "Continuar" }));
  expect(dialog.getByRole("textbox", { name: "Correo electrónico" })).toHaveProperty("value", email);
  expect(fetchMock).not.toHaveBeenCalled();
});

it.each([
  {
    status: 400,
    body: passwordValidationError,
    enteredPassword: "123",
    message: "La contraseña debe tener al menos 6 caracteres.",
  },
  {
    status: 400,
    body: passwordValidationError,
    enteredPassword: "a".repeat(73),
    message: "El correo electrónico o la contraseña son incorrectos.",
  },
  {
    status: 403,
    body: { error: "Cuenta deshabilitada." },
    enteredPassword: "clave-de-prueba",
    message: "Cuenta deshabilitada.",
  },
])("conserva la contraseña y muestra '$message'", async ({ status, body, enteredPassword, message }) => {
  const fetchMock = renderLogin();
  fetchMock.mockResolvedValueOnce(jsonResponse(body, status));
  const user = userEvent.setup();

  await user.click(screen.getByRole("button", { name: "Acceder" }));
  await user.type(screen.getByLabelText(/Correo electrónico/), email);
  const password = screen.getByLabelText(/Contraseña/);
  const submit = screen.getByRole("button", { name: "Iniciar sesión" });
  await user.type(password, enteredPassword);
  await user.click(submit);
  expect(await screen.findByRole("alert")).toHaveProperty("textContent", message);
  expect(password).toHaveProperty("value", enteredPassword);
  expect(password.getAttribute("aria-invalid")).toBe("false");
  expect(screen.queryByText(requiredPasswordMessage)).toBeNull();
});

it("abre un único formulario desde ambos accesos de una ruta protegida", async () => {
  const fetchMock = vi.fn<typeof fetch>();
  fetchMock.mockImplementation(async () => jsonResponse({ error: "Credenciales inválidas." }, 401));
  vi.stubGlobal("fetch", fetchMock);
  const user = userEvent.setup();
  render(<MemoryRouter initialEntries={["/admin"]}><AuthProvider><App /></AuthProvider></MemoryRouter>);

  await screen.findByRole("heading", { name: "Iniciá sesión para continuar" });
  for (const region of ["banner", "main"]) {
    await user.click(within(screen.getByRole(region)).getByRole("button", { name: "Acceder" }));
    expect(screen.getAllByRole("dialog", { hidden: true })).toHaveLength(1);
    const dialog = within(screen.getByRole("dialog", { name: "Inicio de sesión" }));
    await user.type(dialog.getByLabelText(/Correo electrónico/), email);
    await user.type(dialog.getByLabelText(/Contraseña/), "clave-incorrecta");
    await user.click(dialog.getByRole("button", { name: "Iniciar sesión" }));
    expect(await dialog.findByRole("alert")).toHaveProperty("textContent", "El correo electrónico o la contraseña son incorrectos.");
    await user.click(dialog.getByRole("button", { name: "Close" }));
  }
  expect(fetchMock).toHaveBeenCalledTimes(2);
});

it("descarta un rechazo pendiente si se cierra y vuelve a abrir el formulario", async () => {
  const fetchMock = renderLogin();
  const response = Promise.withResolvers<Response>();
  fetchMock.mockReturnValueOnce(response.promise);
  const user = userEvent.setup();

  await user.click(screen.getByRole("button", { name: "Acceder" }));
  await user.type(screen.getByLabelText(/Correo electrónico/), email);
  await user.type(screen.getByLabelText(/Contraseña/), "clave-incorrecta");
  await user.click(screen.getByRole("button", { name: "Iniciar sesión" }));
  await user.click(screen.getByRole("button", { name: "Close" }));
  await user.click(screen.getByRole("button", { name: "Acceder" }));

  await act(async () => response.resolve(jsonResponse({ error: "Credenciales inválidas." }, 401)));

  expect(screen.getByLabelText(/Contraseña/)).toHaveProperty("value", "");
  expect(screen.queryByRole("alert")).toBeNull();
});
