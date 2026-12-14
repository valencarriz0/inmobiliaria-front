export const propertyModerationReasons = {
  incorrect_information: "Información incorrecta o desactualizada",
  inappropriate_content: "Contenido inapropiado",
  duplicate: "Publicación duplicada",
  other: "Otro motivo",
} as const;

export type PropertyModerationReason = keyof typeof propertyModerationReasons;
