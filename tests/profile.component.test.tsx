import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { expect, it, vi } from "vitest";
import Profile from "../src/pages/User/Profile";
import { ApiError } from "../src/services/api";

const { changePassword, logout } = vi.hoisted(() => ({ changePassword: vi.fn(), logout: vi.fn() }));

vi.mock("../src/hooks/use-auth", () => ({
  useAuth: () => ({
    user: { firstName: "Martina", lastName: "Costa", email: "martina@example.com", role: "publisher", accountStatus: "active" },
    changePassword,
    logout,
  }),
}));
vi.mock("../src/components/HeaderUser", () => ({ default: () => null }));

function PasswordChangedPage() {
  const { state } = useLocation();
  return state?.passwordChanged && <p>Contraseña actualizada</p>;
}

it("abre el formulario de contraseña bajo demanda, limpia los datos al cerrarlo y permite reintentar", async () => {
  changePassword.mockRejectedValueOnce(new ApiError(400, "La contraseña actual es incorrecta.")).mockResolvedValueOnce(undefined);
  const user = userEvent.setup();
  render(
    <MemoryRouter initialEntries={["/profile"]}>
      <Routes>
        <Route path="/profile" element={<Profile />} />
        <Route path="/" element={<PasswordChangedPage />} />
      </Routes>
    </MemoryRouter>,
  );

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
  await user.type(current, "Anterior123");
  await user.type(screen.getByLabelText(/^Nueva contraseña/), "Nueva456");
  await user.type(screen.getByLabelText(/^Repetir nueva contraseña/), "Nueva456");
  const submit = screen.getByRole("button", { name: "Cambiar contraseña" });
  await user.click(submit);
  expect((await screen.findByRole("alert")).textContent).toBe("La contraseña actual es incorrecta.");
  expect(logout).not.toHaveBeenCalled();

  await user.click(submit);
  expect(await screen.findByText("Contraseña actualizada")).toBeTruthy();
  expect(changePassword).toHaveBeenLastCalledWith({ currentPassword: "Anterior123", newPassword: "Nueva456", newPasswordConfirm: "Nueva456" });
  expect(logout).toHaveBeenCalledOnce();
});
