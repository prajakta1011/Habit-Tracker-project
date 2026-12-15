import type { LocalTime, Minutes } from "./types";

const HH_MM = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function isLocalTime(value: string): value is LocalTime {
  return HH_MM.test(value);
}

/** "12:30" → 750. Throws on anything that isn't a valid 24h "HH:MM". */
export function toMinutes(time: LocalTime): Minutes {
  const m = HH_MM.exec(time);
  if (!m) throw new Error(`Invalid time "${time}", expected 24h "HH:MM"`);
  return Number(m[1]) * 60 + Number(m[2]);
}

/** 750 → "12:30". */
export function toLocalTime(minutes: Minutes): LocalTime {
  if (!Number.isInteger(minutes) || minutes < 0 || minutes >= 24 * 60) {
    throw new Error(`Minutes out of range: ${minutes}`);
  }
  const hh = String(Math.floor(minutes / 60)).padStart(2, "0");
  const mm = String(minutes % 60).padStart(2, "0");
  return `${hh}:${mm}`;
}
