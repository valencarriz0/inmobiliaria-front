import type { AdminUser, ProfileCorrectionField, PublisherRevocationReason } from "../types/admin";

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

export const publisherRevocationReasonLabels: Record<PublisherRevocationReason, string> = {
  inappropriate_information_or_conduct: "Información y/o conductas inapropiadas",
  granted_by_error: "Permisos de publicación otorgados por error",
  other: "Otro motivo",
};

export const publisherRevocationHistoryLabels = {
  ...publisherRevocationReasonLabels,
  user_request: "Solicitud del propio usuario",
};

export function adminUserError(error: unknown) {
  return error instanceof Error ? error.message : "No se pudo completar la operación.";
}
