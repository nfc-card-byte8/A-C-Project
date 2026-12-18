import { ECUADOR_PROVINCES } from "@/db/ecuador";

/** Las 24 provincias de Ecuador (fuente única: src/db/ecuador.ts). */
export const PROVINCES = ECUADOR_PROVINCES;

/** Fecha y hora en formato local de Ecuador (UTC-5, sin horario de verano). */
const dateTime = new Intl.DateTimeFormat("es-EC", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "America/Guayaquil",
});
const dateOnly = new Intl.DateTimeFormat("es-EC", { dateStyle: "medium", timeZone: "America/Guayaquil" });

export function formatDateTime(value: Date | string): string {
  return dateTime.format(new Date(value));
}

export function formatDate(value: Date | string): string {
  return dateOnly.format(new Date(value));
}
