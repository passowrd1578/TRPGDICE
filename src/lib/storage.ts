import type { RollResult } from "./dice";

export type Preset = { id: string; name: string; expression: string; note: string; values: Record<string, number>; updatedAt: string };
export type HistoryItem = { id: string; expression: string; values: Record<string, number>; result: RollResult; time: string };
export const PRESETS_KEY = "trpgdice.presets.v1";
export const HISTORY_KEY = "trpgdice.history.v1";

export function readItems<T>(key: string): T[] {
  try {
    const value = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(value) ? value : [];
  } catch { return []; }
}
export function writeItems<T>(key: string, items: T[]) {
  localStorage.setItem(key, JSON.stringify(items));
}
