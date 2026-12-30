// Play Next picker filter types, mood options, and era matching helper.

export type PickerSource = "backlog" | "collection" | "catalog";
export type PickerMood = "any" | "story" | "adrenaline" | "strategy" | "horror" | "indie";
export type PickerEra = "any" | "modern" | "2010s" | "retro";

export const MOOD_OPTIONS: { key: PickerMood; label: string; genres: string[] }[] = [
  { key: "any", label: "Any mood", genres: [] },
  { key: "story", label: "Story & Worlds", genres: ["RPG", "Adventure"] },
  { key: "adrenaline", label: "High-Adrenaline", genres: ["Action", "Shooter", "Racing"] },
  { key: "strategy", label: "Tactical & Deep", genres: ["Strategy", "Simulation"] },
  { key: "horror", label: "Late-Night Chills", genres: ["Horror"] },
  { key: "indie", label: "Indie & Platform", genres: ["Indie", "Platformer", "Sports"] },
];

export function matchesEra(year: number, era: PickerEra): boolean {
  if (era === "modern") return year >= 2020;
  if (era === "2010s") return year >= 2010 && year <= 2019;
  if (era === "retro") return year < 2010;
  return true;
}
