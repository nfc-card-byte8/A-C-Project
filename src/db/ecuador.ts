/**
 * Datos de referencia de Ecuador usados por direcciones, envíos y facturación.
 * Se guardan como texto en la base de datos (addresses.province, shipping_rates.province);
 * valida contra esta lista en los formularios y en el backend.
 */
export const ECUADOR_PROVINCES = [
  "Azuay",
  "Bolívar",
  "Cañar",
  "Carchi",
  "Chimborazo",
  "Cotopaxi",
  "El Oro",
  "Esmeraldas",
  "Galápagos",
  "Guayas",
  "Imbabura",
  "Loja",
  "Los Ríos",
  "Manabí",
  "Morona Santiago",
  "Napo",
  "Orellana",
  "Pastaza",
  "Pichincha",
  "Santa Elena",
  "Santo Domingo de los Tsáchilas",
  "Sucumbíos",
  "Tungurahua",
  "Zamora Chinchipe",
] as const;

export type EcuadorProvince = (typeof ECUADOR_PROVINCES)[number];

/** IVA general vigente, en puntos básicos (1500 = 15 %). */
export const IVA_RATE_BPS = 1500;

/** Identificación genérica de "consumidor final" en facturas del SRI. */
export const CONSUMIDOR_FINAL_ID = "9999999999999";
