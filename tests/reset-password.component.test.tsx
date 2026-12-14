import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import Header from "../src/components/Header";
import AuthProvider from "../src/context/AuthProvider";
import ResetPassword from "../src/pages/User/ResetPassword";

function renderReset(response: object, status = 200) {
  const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify(response), {
    status,
    headers: { "Content-Type": "application/json" },
  }));
  vi.stubGlobal("fetch", fetchMock);
  render(
    <MemoryRouter initialEntries={["/restablecer-contrasena?token=token-de-prueba"]}>
      <AuthProvider>
        <Routes>
          <Route path="/restablecer-contrasena" element={<ResetPassword />} />
          <Route path="/" element={<Header page="/post" />} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>
  );
  return fetchMock;
}

async function submitPassword(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText(/^Nueva contraseña/), "clave-de-prueba");
  await user.type(screen.getByLabelText(/^Repetir nueva contraseña/), "clave-de-prueba");
  await user.click(screen.getByRole("button", { name: "Restablecer contraseña" }));
}

afterEach(() => vi.unstubAllGlobals());

it("reconoce el restablecimiento por la respuesta exitosa y abre el inicio de sesión", async () => {
  const fetchMock = renderReset({ message: "Contraseña actualizada." });
  const user = userEvent.setup();

  await submitPassword(user);

  expect(fetchMock).toHaveBeenCalledWith(expect.stringMatching(/\/auth\/reset-password$/), expect.objectContaining({
    method: "POST",
    body: JSON.stringify({
      token: "token-de-prueba",
      password: "clave-de-prueba",
      passwordConfirm: "clave-de-prueba",
    }),
  }));
  expect(await screen.findByRole("status")).toHaveProperty("textContent", "Contraseña actualizada.");
  expect(screen.queryByLabelText(/^Nueva contraseña/)).toBeNull();

  await user.click(screen.getByRole("link", { name: "Iniciar sesión" }));
  expect(await screen.findByRole("dialog", { name: "Inicio de sesión" })).toBeTruthy();
});

it("ofrece solicitar otro enlace si el anterior venció", async () => {
  renderReset({ code: "EXPIRED_RESET_TOKEN" }, 400);
  const user = userEvent.setup();

  await submitPassword(user);

  expect(await screen.findByRole("alert")).toHaveProperty("textContent", "El enlace para restablecer la contraseña venció.");
  expect(screen.queryByLabelText(/^Nueva contraseña/)).toBeNull();
  await user.click(screen.getByRole("button", { name: "Solicitar un nuevo enlace" }));
  expect(await screen.findByRole("dialog", { name: "Restablecer contraseña" })).toBeTruthy();
});
