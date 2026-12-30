// Phase F actions: per-game hour-estimate overrides, want-to-buy
// wishlist, followed releases, public-profile opt-in flag, and the
// on-load wishlist price-drop check (capped; 6h price cache makes
// repeat loads cheap). All persisted fields are additive schema-v2.
import { useCallback, useEffect, useRef, useState } from "react";
import type {
  Game,
  GameVaultDataPayload,
  LastSeenPrice,
} from "../../types/gamevault";
import { toggleId } from "../../utils/releases";
import {
  checkWishlistPrices,
  formatPrice,
  type SteamPrice,
} from "../../utils/steamPrice";
import { sanitizeEstimatedHours } from "../../utils/storage";
import type { SetVaultData, ShowToast } from "./types";

export interface PriceDrop {
  gameId: string;
  title: string;
  previous: LastSeenPrice;
  current: SteamPrice;
}

interface UseWishlistOptions {
  vaultData: GameVaultDataPayload;
  setVaultData: SetVaultData;
  gamesById: Map<string, Game>;
  catalogReady: boolean;
  showToast: ShowToast;
}

export function useWishlist({
  vaultData,
  setVaultData,
  gamesById,
  catalogReady,
  showToast,
}: UseWishlistOptions) {
  const [priceDrops, setPriceDrops] = useState<PriceDrop[]>([]);
  const checkedRef = useRef(false);
  const vaultRef = useRef(vaultData);
  vaultRef.current = vaultData;
  const gamesRef = useRef(gamesById);
  gamesRef.current = gamesById;

  const setEstimatedHours = useCallback(
    (gameId: string, hours: number | null) => {
      const clean = hours === null ? null : sanitizeEstimatedHours(hours);
      setVaultData((prev) => {
        const next = { ...(prev.estimatedHours ?? {}) };
        if (clean === null) delete next[gameId];
        else next[gameId] = clean;
        return { ...prev, estimatedHours: next };
      });
    },
    [setVaultData]
  );

  const toggleWantToBuy = useCallback(
    (gameId: string) => {
      const target = gamesRef.current.get(gameId);
      const isWanted = (vaultRef.current.wantToBuy ?? []).includes(gameId);
      setVaultData((prev) => ({
        ...prev,
        wantToBuy: toggleId(prev.wantToBuy ?? [], gameId),
      }));
      if (target) {
        showToast(
          isWanted
            ? `${target.title} removed from your wishlist.`
            : `${target.title} added to your wishlist. We'll watch its Steam price.`
        );
      }
    },
    [setVaultData, showToast]
  );

  const toggleFollowing = useCallback(
    (gameId: string) => {
      const target = gamesRef.current.get(gameId);
      const isFollowing = (vaultRef.current.followingIds ?? []).includes(gameId);
      setVaultData((prev) => ({
        ...prev,
        followingIds: toggleId(prev.followingIds ?? [], gameId),
      }));
      if (target) {
        showToast(
          isFollowing
            ? `Stopped following ${target.title}.`
            : `Following ${target.title} (${target.releaseYear}).`
        );
      }
    },
    [setVaultData, showToast]
  );

  const setPublicProfileEnabled = useCallback(
    (enabled: boolean) => {
      setVaultData((prev) => ({ ...prev, publicProfileEnabled: enabled }));
    },
    [setVaultData]
  );

  const recordLastSeenPrice = useCallback(
    (gameId: string, price: LastSeenPrice) => {
      setVaultData((prev) => {
        const existing = (prev.lastSeenPrices ?? {})[gameId];
        if (
          existing &&
          existing.final === price.final &&
          existing.currency === price.currency
        ) {
          return prev;
        }
        return {
          ...prev,
          lastSeenPrices: { ...(prev.lastSeenPrices ?? {}), [gameId]: price },
        };
      });
    },
    [setVaultData]
  );

  const dismissPriceDrops = useCallback(() => setPriceDrops([]), []);

  // On-load price-drop check: once per session, after the catalog is
  // in (wishlist games may live there), capped inside the helper.
  useEffect(() => {
    if (!catalogReady || checkedRef.current) return;
    const wantToBuy = vaultRef.current.wantToBuy ?? [];
    if (wantToBuy.length === 0) {
      checkedRef.current = true;
      return;
    }
    checkedRef.current = true;
    const wishlistGames = wantToBuy
      .map((id) => gamesRef.current.get(id))
      .filter((g): g is Game => Boolean(g));
    if (wishlistGames.length === 0) return;
    let cancelled = false;
    void checkWishlistPrices(wishlistGames, vaultRef.current.lastSeenPrices ?? {})
      .then(({ updates, drops }) => {
        if (cancelled) return;
        if (Object.keys(updates).length > 0) {
          setVaultData((prev) => ({
            ...prev,
            lastSeenPrices: { ...(prev.lastSeenPrices ?? {}), ...updates },
          }));
        }
        if (drops.length > 0) {
          setPriceDrops(
            drops.map((d) => ({
              gameId: d.game.id,
              title: d.game.title,
              previous: d.previous,
              current: d.current,
            }))
          );
          const first = drops[0];
          showToast(
            drops.length === 1
              ? `Price drop: ${first.game.title} is now ${formatPrice(first.current)} (was ${first.previous.formatted || first.previous.final / 100}).`
              : `${drops.length} wishlist games dropped in price.`
          );
        }
      })
      .catch(() => {
        // Price checks are best-effort; never block the library.
      });
    return () => {
      cancelled = true;
    };
  }, [catalogReady, setVaultData, showToast]);

  return {
    priceDrops,
    dismissPriceDrops,
    setEstimatedHours,
    toggleWantToBuy,
    toggleFollowing,
    setPublicProfileEnabled,
    recordLastSeenPrice,
  };
}
