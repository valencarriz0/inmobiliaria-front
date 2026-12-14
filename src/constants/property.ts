export const OPERATION_TYPES = {
  sale: "Venta",
  rent: "Alquiler",
  temporary_rent: "Alquiler temporario",
} as const;

export const PROPERTY_TYPES = {
  house: "Casa",
  apartment: "Departamento",
  land: "Terreno",
  commercial: "Local Comercial",
} as const;

export const CURRENCIES = ["ARS", "USD"] as const;

export const PUBLICATION_STATUSES = {
  active: "Activa",
  paused: "Pausada",
  deleted: "Eliminada",
} as const;

export const PROPERTY_CONDITIONS = {
  new: "Nuevo",
  excellent: "Excelente",
  good: "Bueno",
  "to-renovate": "A refaccionar",
} as const;

export const PROPERTY_IMAGE_RULES = {
  min: 2,
  max: 5,
  maxSizeMB: 5,
  mimeTypes: ["image/jpeg", "image/png", "image/webp"],
  formatsLabel: "JPEG/JPG, PNG o WebP",
} as const;

export const PROPERTY_SERVICES = {
  electricity: "Luz",
  gas: "Gas",
  water: "Agua",
  sewer: "Cloacas",
} as const;

export const BUILDING_AMENITIES = {
  large_patio: "Patio",
  balcony: "Balcón",
  air_conditioning: "Aire acondicionado",
  heating: "Calefacción",
  grill: "Parrilla",
  pool: "Pileta",
  parking: "Estacionamiento",
} as const;

export const LAND_AMENITIES = {
  perimeter_fence: "Cercado perimetral",
  boundary_walls: "Medianeras",
  leveled_lot: "Terreno nivelado",
  corner_lot: "Terreno en esquina",
  paved_access: "Acceso pavimentado",
} as const;

export const PROPERTY_AMENITIES = {
  ...BUILDING_AMENITIES,
  ...LAND_AMENITIES,
} as const;
