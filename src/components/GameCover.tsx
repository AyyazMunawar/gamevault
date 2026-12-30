import { useEffect, useMemo, useRef, useState } from "react";
import type React from "react";
import {
  artworkImageUrls,
  extractSteamAppId,
  fetchGameArtwork,
  IMAGE_SIZES,
  imageCandidates,
  isPortraitArtwork,
  steamCoverSmallUrl,
  steamCoverSrcSet,
} from "../utils/gameImages";

interface GameCoverProps {
  src: string;
  alt: string;
  title: string;
  genre?: string;
  fallbackSrc?: string;
  className?: string;
  loading?: "lazy" | "eager";
  /**
   * Responsive `sizes` hint for Steam portrait covers. Defaults to
   * card size (browser picks the 600w variant); pass IMAGE_SIZES.hero
   * for full-width heroes so they get the 1200w variant.
   */
  sizes?: string;
}

export function GameCover({
  src,
  alt,
  title,
  genre,
  fallbackSrc,
  className,
  loading = "lazy",
  sizes = IMAGE_SIZES.card,
}: GameCoverProps) {
  const expectsPortrait = isPortraitArtwork(src);

  // Quality-ordered fallback chain: 1200x1800 cover -> 600x900 ->
  // capsule -> header -> styled placeholder. Never a broken-image icon.
  const candidates = useMemo(
    () => imageCandidates(src, fallbackSrc),
    [src, fallbackSrc]
  );

  const [index, setIndex] = useState(0);
  const [loaded, setLoaded] = useState(false);
  // Once a srcSet variant 404s, drop srcSet for the rest of the chain:
  // otherwise the browser would keep re-picking the failed 1200w
  // variant instead of falling through to the next candidate.
  const [srcSetDisabled, setSrcSetDisabled] = useState(false);
  // Extra URLs discovered via /api/artwork when every predictable CDN
  // path 404s (hashed store_item_assets artwork, common for new games).
  const [discovered, setDiscovered] = useState<string[]>([]);
  const artworkRequestedFor = useRef<string | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    setIndex(0);
    setLoaded(false);
    setSrcSetDisabled(false);
    setDiscovered([]);
    artworkRequestedFor.current = null;
  }, [src, fallbackSrc]);

  const allCandidates = useMemo(
    () => [...candidates, ...discovered.filter((url) => !candidates.includes(url))],
    [candidates, discovered]
  );
  const activeUrl = allCandidates[index];
  const chainExhausted = index >= allCandidates.length;

  // Responsive variants only for Steam portrait covers; wide artwork,
  // screenshots, and custom covers load exactly as before.
  const srcSet = srcSetDisabled ? undefined : steamCoverSrcSet(activeUrl);
  // Base src is the small variant: browsers with srcSet support pick
  // by `sizes`, and the fallback src never forces the 1200w download.
  const displaySrc = srcSet ? steamCoverSmallUrl(activeUrl) : activeUrl;

  const handleImageError = (event: React.SyntheticEvent<HTMLImageElement>) => {
    setLoaded(false);
    const failedUrl = event.currentTarget.currentSrc || activeUrl;
    if (srcSet && failedUrl.includes("library_600x900_2x.jpg")) {
      // The 1200w variant is missing but 600w may exist: retry the
      // small variant plainly (next candidate) without srcSet.
      setSrcSetDisabled(true);
      setIndex((prev) => prev + 1);
      return;
    }
    if (srcSet && failedUrl.includes("library_600x900.jpg")) {
      // The 600w variant failed too: skip both portrait variants and
      // continue the chain at capsule/header.
      setSrcSetDisabled(true);
      setIndex((prev) => {
        let next = prev + 1;
        while (
          next < allCandidates.length &&
          isPortraitArtwork(allCandidates[next])
        ) {
          next += 1;
        }
        return next;
      });
      return;
    }
    setIndex((prev) => prev + 1);
  };

  useEffect(() => {
    if (!chainExhausted) return;
    const appId = extractSteamAppId(src) ?? extractSteamAppId(fallbackSrc);
    if (!appId || artworkRequestedFor.current === appId) return;
    artworkRequestedFor.current = appId;
    let cancelled = false;
    void fetchGameArtwork(appId).then((artwork) => {
      if (cancelled) return;
      const urls = artworkImageUrls(artwork);
      if (urls.length > 0) setDiscovered(urls);
    });
    return () => {
      cancelled = true;
    };
  }, [chainExhausted, src, fallbackSrc]);
  const isLandscapeInPortrait =
    expectsPortrait && Boolean(activeUrl) && !isPortraitArtwork(activeUrl);

  // Immediately reveal cached images so they never get stuck at opacity: 0
  useEffect(() => {
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth > 0) {
      setLoaded(true);
    }
  }, [activeUrl]);

  if (!activeUrl) {
    const initials = title
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((word) => word[0]?.toUpperCase())
      .join("");
    return (
      <div className={`cover-fallback ${className || ""}`} role="img" aria-label={alt}>
        <span className="cover-fallback-genre">{genre || "GameVault"}</span>
        <span className="cover-fallback-initials" aria-hidden="true">
          {initials}
        </span>
        <span className="cover-fallback-title">{title}</span>
      </div>
    );
  }

  // If a vertical 2:3 Steam cover fell back to a wide header.jpg, frame it cleanly
  // over a blurred ambient backdrop instead of harshly cropping the title
  if (isLandscapeInPortrait) {
    return (
      <div className={`cover-framed ${className || ""}`}>
        <img
          src={activeUrl}
          alt=""
          aria-hidden="true"
          className="cover-framed-blur"
          loading={loading}
          decoding="async"
          referrerPolicy="no-referrer"
        />
        <img
          ref={imgRef}
          src={displaySrc}
          srcSet={srcSet}
          sizes={srcSet ? sizes : undefined}
          alt={alt}
          className={`cover-image cover-framed-fg ${loaded ? "is-loaded" : ""}`}
          loading={loading}
          decoding="async"
          referrerPolicy="no-referrer"
          onLoad={() => setLoaded(true)}
          onError={handleImageError}
        />
      </div>
    );
  }

  return (
    <img
      ref={imgRef}
      src={displaySrc}
      srcSet={srcSet}
      sizes={srcSet ? sizes : undefined}
      alt={alt}
      className={`cover-image ${loaded ? "is-loaded" : ""} ${className || ""}`}
      loading={loading}
      decoding="async"
      referrerPolicy="no-referrer"
      onLoad={() => setLoaded(true)}
      onError={handleImageError}
    />
  );
}
