// Shared tier rank labels/tones for the Tier List page (extracted from TierListPage).
import type { TierRank } from "../../types/gamevault";

export const TIER_META: Record<TierRank, { subtitle: string; toneClass: string }> = {
  S: { subtitle: "Masterpieces", toneClass: "tier-s" },
  A: { subtitle: "Essential", toneClass: "tier-a" },
  B: { subtitle: "Great", toneClass: "tier-b" },
  C: { subtitle: "Solid", toneClass: "tier-c" },
  D: { subtitle: "Mixed", toneClass: "tier-d" },
};
