import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import AuthModals from "../src/components/Modals/AuthModals";
import { recordAuthEmailRequest } from "../src/lib/auth-flow";
import { ApiError } from "../src/services/api";

const useAuthMock = vi.hoisted(() => vi.fn());
const forgotPasswordMock = vi.hoisted(() => vi.fn());
const responseMessage = "Si existe una cuenta asociada a ese correo, recibirás un enlace para restablecer tu contraseña.";

vi.mock("../src/hooks/use-auth", () => ({ useAuth: useAuthMock }));
vi.mock("../src/services/authService", () => ({
  forgotPassword: forgotPasswordMock,
  resendVerification: vi.fn(),
}));

function renderRecovery() {
  useAuthMock.mockReturnValue({
    authDialog: "forgot-password",
    setAuthDialog: vi.fn(),
    login: vi.fn(),
    register: vi.fn(),
  });
  return render(<MemoryRouter><AuthModals /></MemoryRouter>);
}

describe("recuperación de contraseña", () => {
  afterEach(() => {
    forgotPasswordMock.mockReset();
    sessionStorage.clear();
    vi.useRealTimers();
  });

  it("confirma la solicitud y habilita el reenvío al minuto", async () => {
    vi.useFakeTimers({ toFake: ["Date", "setInterval", "clearInterval"] });
    forgotPasswordMock
      .mockResolvedValueOnce({ message: responseMessage })
      .mockRejectedValueOnce(new ApiError(503, "No se pudo enviar el correo."))
      .mockResolvedValueOnce({ message: responseMessage });
    renderRecovery();
    const user = userEvent.setup();

    await user.type(screen.getByRole("textbox", { name: /Correo electrónico/ }), "  ana@example.com  ");
    await user.click(screen.getByRole("button", { name: "Enviar enlace" }));

    expect(await screen.findByRole("status")).toHaveProperty("textContent", `Solicitud enviada correctamente. ${responseMessage}`);
    expect(forgotPasswordMock).toHaveBeenCalledWith({ email: "ana@example.com" });
    const resend = screen.getByRole("button", { name: "Reenviar enlace" });
    expect(screen.getByRole("timer").textContent).toBe("1:00");
    expect(resend).toHaveProperty("disabled", true);

    await act(() => vi.advanceTimersByTimeAsync(59_000));
    expect(screen.getByRole("timer").textContent).toBe("0:01");
    await user.click(resend);
    expect(forgotPasswordMock).toHaveBeenCalledTimes(1);

    await act(() => vi.advanceTimersByTimeAsync(1_000));
    expect(resend).toHaveProperty("disabled", false);
    await user.click(resend);
    expect((await screen.findByRole("alert")).textContent).toBe("No se pudo enviar el correo.");
    expect(screen.queryByRole("timer")).toBeNull();
    expect(resend).toHaveProperty("disabled", false);

    await user.click(resend);
    expect(await screen.findByRole("status")).toHaveProperty("textContent", `Solicitud enviada correctamente. ${responseMessage}`);
    expect(screen.getByRole("timer").textContent).toBe("1:00");
    expect(resend).toHaveProperty("disabled", true);
    expect(forgotPasswordMock).toHaveBeenCalledTimes(3);
  });

  it("conserva la espera al volver a abrir el formulario para el mismo correo", async () => {
    vi.useFakeTimers({ toFake: ["Date", "setInterval", "clearInterval"] });
    recordAuthEmailRequest("verification", "ana@example.com");
    forgotPasswordMock.mockResolvedValueOnce({ message: responseMessage });
    const user = userEvent.setup();
    const { unmount } = renderRecovery();
    await user.type(screen.getByRole("textbox", { name: /Correo electrónico/ }), "ana@example.com");
    await user.click(screen.getByRole("button", { name: "Enviar enlace" }));
    expect(await screen.findByRole("status")).toBeTruthy();
    unmount();

    await act(() => vi.advanceTimersByTimeAsync(30_000));
    renderRecovery();
    await user.type(screen.getByRole("textbox", { name: /Correo electrónico/ }), "ANA@example.com");

    expect(screen.getByRole("timer").textContent).toBe("0:30");
    expect(screen.getByRole("button", { name: "Reenviar enlace" })).toHaveProperty("disabled", true);
    expect(forgotPasswordMock).toHaveBeenCalledTimes(1);
  });

  it("muestra un error de validación sin enviar una solicitud inválida", async () => {
    renderRecovery();
    const user = userEvent.setup();

    await user.type(screen.getByRole("textbox", { name: /Correo electrónico/ }), "correo-invalido");
    await user.click(screen.getByRole("button", { name: "Enviar enlace" }));

    expect(screen.getByText(/Ingresá un correo válido/)).toBeTruthy();
    expect(forgotPasswordMock).not.toHaveBeenCalled();
  });
});
