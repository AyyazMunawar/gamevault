import { useEffect, useMemo, useRef, useState } from "react";

interface GameCoverProps {
  src: string;
  alt: string;
  title: string;
  genre?: string;
  fallbackSrc?: string;
  className?: string;
  loading?: "lazy" | "eager";
}

export function GameCover({
  src,
  alt,
  title,
  genre,
  fallbackSrc,
  className,
  loading = "lazy",
}: GameCoverProps) {
  const expectsPortrait = src.includes("library_600x900");

  const candidates = useMemo(() => {
    const urls: string[] = [];
    if (src) urls.push(src);

    // Derive official Steam fallback assets when vertical 600x900 art is missing
    const match = src.match(/apps\/(\d+)\/([^/?]+)/);
    if (match) {
      const [, appId, file] = match;
      if (file !== "header.jpg") {
        urls.push(`https://cdn.cloudflare.steamstatic.com/steam/apps/${appId}/header.jpg`);
      }
      if (file !== "capsule_616x353.jpg") {
        urls.push(
          `https://cdn.cloudflare.steamstatic.com/steam/apps/${appId}/capsule_616x353.jpg`
        );
      }
    }

    if (fallbackSrc && !urls.includes(fallbackSrc)) {
      urls.push(fallbackSrc);
    }

    return urls;
  }, [src, fallbackSrc]);

  const [index, setIndex] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const imgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    setIndex(0);
    setLoaded(false);
  }, [src, fallbackSrc]);

  const activeUrl = candidates[index];
  const isLandscapeInPortrait = expectsPortrait && index > 0 && Boolean(activeUrl);

  // Immediately reveal cached images so they never get stuck at opacity: 0
  useEffect(() => {
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth > 0) {
      setLoaded(true);
    }
  }, [activeUrl]);

  if (!activeUrl) {
    return (
      <div className={`cover-fallback ${className || ""}`} role="img" aria-label={alt}>
        <span className="cover-fallback-genre">{genre || "GameVault"}</span>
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
          src={activeUrl}
          alt={alt}
          className={`cover-image cover-framed-fg ${loaded ? "is-loaded" : ""}`}
          loading={loading}
          decoding="async"
          referrerPolicy="no-referrer"
          onLoad={() => setLoaded(true)}
          onError={() => {
            setLoaded(false);
            setIndex((prev) => prev + 1);
          }}
        />
      </div>
    );
  }

  return (
    <img
      ref={imgRef}
      src={activeUrl}
      alt={alt}
      className={`cover-image ${loaded ? "is-loaded" : ""} ${className || ""}`}
      loading={loading}
      decoding="async"
      referrerPolicy="no-referrer"
      onLoad={() => setLoaded(true)}
      onError={() => {
        setLoaded(false);
        setIndex((prev) => prev + 1);
      }}
    />
  );
}
