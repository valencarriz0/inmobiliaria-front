import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { StrictMode } from "react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import AuthModals from "../src/components/Modals/AuthModals";
import AuthProvider from "../src/context/AuthProvider";
import { POST_VERIFICATION_RETURN_KEY, savePostVerificationReturn } from "../src/lib/auth-flow";
import VerifyEmail from "../src/pages/User/VerifyEmail";
import { clearAuthToken } from "../src/services/authStorage";

function CurrentPath() {
  const { pathname, search } = useLocation();
  return <output aria-label="Ruta actual">{pathname}{search}</output>;
}

function renderVerification(fetchMock: typeof fetch) {
  vi.stubGlobal("fetch", fetchMock);
  render(
    <StrictMode>
      <MemoryRouter initialEntries={["/verificar-correo?token=enlace-de-verificacion"]}>
        <AuthProvider>
          <Routes>
            <Route path="/verificar-correo" element={<VerifyEmail />} />
            <Route path="/detail/42" element={<AuthModals />} />
          </Routes>
          <CurrentPath />
        </AuthProvider>
      </MemoryRouter>
    </StrictMode>,
  );
}

function jsonResponse(body: object, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

afterEach(() => {
  clearAuthToken();
  localStorage.removeItem(POST_VERIFICATION_RETURN_KEY);
  sessionStorage.clear();
  vi.unstubAllGlobals();
});

it("muestra la confirmación antes de abrir el inicio de sesión en la página de origen", async () => {
  const message = "Correo verificado correctamente. Ya podés iniciar sesión.";
  const fetchMock = vi.fn<typeof fetch>().mockResolvedValueOnce(jsonResponse({ message }));
  savePostVerificationReturn("/detail/42?desde=registro");
  renderVerification(fetchMock);

  const main = within(screen.getByRole("main"));
  expect(await main.findByText(message)).toBeTruthy();
  expect(screen.getByLabelText("Ruta actual").textContent).toBe("/verificar-correo");
  expect(screen.queryByRole("dialog", { name: "Inicio de sesión" })).toBeNull();
  expect(fetchMock).toHaveBeenCalledTimes(1);

  await userEvent.setup().click(main.getByRole("button", { name: "Iniciar sesión" }));

  expect(await screen.findByRole("dialog", { name: "Inicio de sesión" })).toBeTruthy();
  expect(screen.getByLabelText("Ruta actual").textContent).toBe("/detail/42?desde=registro");
  expect(localStorage.getItem(POST_VERIFICATION_RETURN_KEY)).toBeNull();
});

it("permite solicitar un nuevo correo si el enlace venció y activa la espera tras el envío", async () => {
  const message = "Si existe una cuenta pendiente de verificación, recibirás un correo con las instrucciones.";
  const fetchMock = vi.fn<typeof fetch>()
    .mockResolvedValueOnce(jsonResponse({ error: "El enlace venció.", code: "EXPIRED_VERIFICATION_TOKEN" }, 400))
    .mockResolvedValueOnce(jsonResponse({ message }));
  renderVerification(fetchMock);
  const main = within(screen.getByRole("main"));
  expect(await main.findByRole("heading", { name: "El enlace de verificación venció." })).toBeTruthy();
  expect(main.queryByRole("button", { name: "Iniciar sesión" })).toBeNull();

  const user = userEvent.setup();
  await user.type(main.getByRole("textbox", { name: "Correo electrónico" }), "ana@example.com");
  await user.click(main.getByRole("button", { name: "Reenviar correo de verificación" }));

  expect(await main.findByText(message)).toBeTruthy();
  expect(main.getByRole("timer").textContent).toBe("1:00");
  expect(main.getByRole("button", { name: "Reenviar correo de verificación" })).toHaveProperty("disabled", true);
});
