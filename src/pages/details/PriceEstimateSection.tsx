// Phase F details section: Steam price + wishlist, rough time
// estimate with user override, follow (upcoming), and copy-link share.
import { Clock3, Link2, Pin, PinOff, ShoppingCart, Tag } from "lucide-react";
import { useEffect, useState } from "react";
import { useVault } from "../../context/VaultContext";
import type { Game } from "../../types/gamevault";
import { estimateForGame, remainingEstimatedHours } from "../../utils/estimates";
import {
  fetchSteamPrice,
  formatPrice,
  isPriceDrop,
  toLastSeenPrice,
  type SteamPrice,
} from "../../utils/steamPrice";

export function PriceEstimateSection({ game }: { game: Game }) {
  const {
    estimatedHours,
    setEstimatedHours,
    wantToBuyIds,
    toggleWantToBuy,
    followingIds,
    toggleFollowing,
    lastSeenPrices,
    recordLastSeenPrice,
    showToast,
  } = useVault();
  const [price, setPrice] = useState<SteamPrice | null>(null);
  const [priceState, setPriceState] = useState<"loading" | "done" | "none">(
    "none"
  );
  const [overrideDraft, setOverrideDraft] = useState("");
  const estimate = estimateForGame(game, estimatedHours);
  const remaining = remainingEstimatedHours(game, estimatedHours);
  const wanted = wantToBuyIds.has(game.id);
  const following = followingIds.has(game.id);
  const isUpcoming = game.releaseYear >= new Date().getFullYear();
  const previous = lastSeenPrices[game.id];
  const dropped = isPriceDrop(previous, price);

  useEffect(() => {
    setPrice(null);
    setOverrideDraft(
      estimatedHours[game.id] ? String(estimatedHours[game.id]) : ""
    );
    // Prices are wishlist-only: never fetch or show a price for a
    // game that is not on the want-to-buy list.
    if (!game.steamAppId || !wantToBuyIds.has(game.id)) {
      setPriceState("none");
      return;
    }
    let cancelled = false;
    setPriceState("loading");
    void fetchSteamPrice(game.steamAppId).then((result) => {
      if (cancelled) return;
      setPrice(result);
      setPriceState(result ? "done" : "none");
      // Keep the wishlist baseline fresh when viewing a wanted game.
      if (result && wantToBuyIds.has(game.id)) {
        recordLastSeenPrice(game.id, toLastSeenPrice(result));
      }
    });
    return () => {
      cancelled = true;
    };
    // Re-run per game only; wishlist baseline handled on toggle/load.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game.id, game.steamAppId, wanted]);

  const handleToggleWishlist = () => {
    toggleWantToBuy(game.id);
    if (!wanted && price) recordLastSeenPrice(game.id, toLastSeenPrice(price));
  };

  const handleCopyLink = async () => {
    const url = `${window.location.origin}/game/${encodeURIComponent(game.id)}`;
    try {
      await navigator.clipboard.writeText(url);
      showToast("Game link copied — share it anywhere.");
    } catch {
      showToast(`Copy this link: ${url}`, true);
    }
  };

  const handleSaveOverride = () => {
    const value = Number(overrideDraft);
    if (!overrideDraft.trim() || !Number.isFinite(value) || value <= 0) {
      setEstimatedHours(game.id, null);
      showToast("Estimate reset to the genre average.");
      return;
    }
    setEstimatedHours(game.id, value);
    showToast(`Your estimate for ${game.title}: ${value}h.`);
  };

  return (
    <section className="details-section" aria-labelledby="price-estimate-title">
      <p className="section-kicker">{wanted ? "Wishlist price & time" : "Time estimate"}</p>
      <h2 id="price-estimate-title" className="details-section-heading">
        {wanted ? "Steam price & rough time estimate" : "Rough time estimate"}
      </h2>
      <div className="info-grid price-estimate-grid">
        {wanted && (
        <div className="info-cell price-estimate-cell">
          <span>Steam price</span>
          <strong>
            {priceState === "loading"
              ? "Checking Steam…"
              : price
                ? formatPrice(price)
                : "Not listed on Steam"}
          </strong>
          {price && !price.isFree && price.discountPercent > 0 && (
            <small className="phasef-discount">
              <Tag size={13} aria-hidden="true" /> -{price.discountPercent}%
              {price.initialFormatted ? ` (was ${price.initialFormatted})` : ""}
            </small>
          )}
          {price && (
            <small>
              {price.region === "PK"
                ? `Pakistan region price${price.currency ? ` (${price.currency})` : ""}`
                : price.region === "US"
                  ? "US region price — no PK price on Steam"
                  : "Steam store price"}
              {" · cached up to 6h"}
            </small>
          )}
          {dropped && previous && (
            <small className="phasef-drop-badge">
              Price drop since last seen ({previous.formatted})
            </small>
          )}
          {wanted && previous && !dropped && (
            <small>Last seen: {previous.formatted}</small>
          )}
        </div>
        )}
        <div className="info-cell price-estimate-cell">
          <span>
            <Clock3 size={13} aria-hidden="true" /> Estimated time to finish
          </span>
          <strong>~{estimate.hours}h{remaining !== estimate.hours && game.status !== "completed" ? ` (${remaining}h left)` : ""}</strong>
          <small>
            {estimate.isOverride
              ? "Your own estimate"
              : `Rough ${game.genre} genre average — an estimate, not measured data`}
          </small>
          <form
            className="phasef-override"
            onSubmit={(e) => {
              e.preventDefault();
              handleSaveOverride();
            }}
          >
            <label className="phasef-hours-field">
              <span>Your estimate</span>
              <span className="phasef-hours-input">
                <input
                  type="number"
                  min={0.5}
                  step={0.5}
                  inputMode="decimal"
                  value={overrideDraft}
                  onChange={(e) => setOverrideDraft(e.target.value)}
                  placeholder="e.g. 60"
                  aria-label={`Your estimated hours for ${game.title}`}
                />
                <span aria-hidden="true">hours</span>
              </span>
            </label>
            <button type="submit" className="outline-button phasef-save-estimate">
              Save estimate
            </button>
          </form>
        </div>
      </div>
      <div className="detail-actions phasef-actions">
        <button
          type="button"
          className={`outline-button ${wanted ? "is-favorite" : ""}`}
          onClick={handleToggleWishlist}
          aria-pressed={wanted}
        >
          <ShoppingCart size={15} /> {wanted ? "On wishlist" : "Want to buy"}
        </button>
        {isUpcoming && (
          <button
            type="button"
            className={`outline-button ${following ? "is-favorite" : ""}`}
            onClick={() => toggleFollowing(game.id)}
            aria-pressed={following}
          >
            {following ? <PinOff size={15} /> : <Pin size={15} />}
            {following
              ? "Pinned to release calendar"
              : `Pin ${game.releaseYear} release`}
          </button>
        )}
        <button type="button" className="outline-button" onClick={() => void handleCopyLink()}>
          <Link2 size={15} /> Copy game link
        </button>
      </div>
      {isUpcoming && (
        <p className="phasef-note">
          Pinning only sorts this game first in the release calendar — no
          notifications are sent.
        </p>
      )}
    </section>
  );
}
