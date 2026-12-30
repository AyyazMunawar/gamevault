// Pure parsing for the Steam price proxy (api/price.js), kept separate
// so it can be unit-tested without a server. Underscore prefix = not a
// route (same convention as _rate-limit.js).
//
// Steam appdetails price_overview shape:
//   { currency: "PKR"|"USD"|..., initial: 599900, final: 299900,
//     discount_percent: 50, initial_formatted: "Rs 5,999",
//     final_formatted: "Rs 2,999" }
// Amounts are minor units (paisa/cents). Free games have
// data.is_free === true and usually no price_overview. Unreleased /
// delisted games may have neither.

/**
 * Parse one appdetails payload into a price object, or null when Steam
 * has no price for it (unreleased, delisted, region-blocked...).
 * Returns { isFree, currency, initial, final, discountPercent,
 * initialFormatted, finalFormatted }.
 */
export function parseSteamPrice(data, appId) {
  const entry = data?.[String(appId)];
  if (!entry?.success || !entry.data || typeof entry.data !== "object") {
    return null;
  }
  const details = entry.data;
  if (details.is_free === true) {
    return {
      isFree: true,
      currency: null,
      initial: 0,
      final: 0,
      discountPercent: 0,
      initialFormatted: "Free",
      finalFormatted: "Free",
    };
  }
  const price = details.price_overview;
  if (!price || typeof price !== "object") return null;
  const final = Number(price.final);
  const initial = Number(price.initial);
  if (!Number.isFinite(final) || final < 0) return null;
  return {
    isFree: final === 0,
    currency: typeof price.currency === "string" ? price.currency : null,
    initial: Number.isFinite(initial) && initial >= final ? initial : final,
    final,
    discountPercent: Math.min(
      100,
      Math.max(0, Math.round(Number(price.discount_percent) || 0))
    ),
    initialFormatted:
      typeof price.initial_formatted === "string" ? price.initial_formatted : "",
    finalFormatted:
      typeof price.final_formatted === "string" ? price.final_formatted : "",
  };
}
