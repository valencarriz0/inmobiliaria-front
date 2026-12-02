import type { AdminUser, ProfileCorrectionField } from "../types/admin";

export const adminRoleLabels: Record<AdminUser["role"], string> = {
  interested: "Interesado",
  publisher: "Publicador",
  admin: "Administrador",
};

export const profileCorrectionLabels: Record<ProfileCorrectionField, string> = {
  name: "Nombre y apellido",
  email: "Correo electrónico",
  phone: "Teléfono",
  taxId: "CUIT/CUIL",
  agencyName: "Razón social",
};

export function adminUserError(error: unknown) {
  return error instanceof Error ? error.message : "No se pudo completar la operación.";
}
