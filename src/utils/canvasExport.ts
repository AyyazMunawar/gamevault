import type { Game, ThemeMode, TierListState, TierRank } from "../types/gamevault";
import { TIER_RANKS } from "./storage";

export interface WrappedSummaryData {
  ownerName: string;
  year: number;
  archetypeTitle: string;
  archetypeTagline: string;
  totalGames: number;
  completedGames: number;
  completionRate: number;
  totalHours: number;
  topGenre: string;
  topGenres: [string, number][];
  topGames: Game[];
  averageRating: string;
  averagePersonalRating: string;
  personalRatedCount: number;
  journalCount: number;
  journalAverage: string;
  goalCompleted: number;
  goalTarget: number;
}

const TIER_COLORS: Record<TierRank, { bg: string; fg: string; label: string }> = {
  S: { bg: "#c9972c", fg: "#18150b", label: "Masterpiece" },
  A: { bg: "#b7d44b", fg: "#252d0a", label: "Essential" },
  B: { bg: "#4e92a3", fg: "#ffffff", label: "Great" },
  C: { bg: "#8470a8", fg: "#ffffff", label: "Solid" },
  D: { bg: "#b2524f", fg: "#ffffff", label: "Mixed" },
};

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  if (lines.length === maxLines) {
    let last = lines[maxLines - 1];
    while (last.length > 3 && ctx.measureText(`${last}…`).width > maxWidth) {
      last = last.slice(0, -1);
    }
    if (lines.join(" ").length < text.length) {
      lines[maxLines - 1] = `${last}…`;
    }
  }
  return lines;
}

function loadCorsImage(url: string, timeoutMs = 2200): Promise<HTMLImageElement | null> {
  if (!url) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    let settled = false;
    const timer = window.setTimeout(() => {
      if (!settled) {
        settled = true;
        resolve(null);
      }
    }, timeoutMs);

    img.onload = () => {
      if (!settled) {
        settled = true;
        window.clearTimeout(timer);
        resolve(img);
      }
    };
    img.onerror = () => {
      if (!settled) {
        settled = true;
        window.clearTimeout(timer);
        resolve(null);
      }
    };
    img.src = url;
  });
}

function drawBrandMark(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  ctx.save();
  drawRoundedRect(ctx, x, y, size, size, size * 0.24);
  ctx.fillStyle = "#1c1d1b";
  ctx.fill();
  ctx.strokeStyle = "#3c3f37";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const barW = size * 0.14;
  const gap = size * 0.1;
  const startX = x + (size - (barW * 3 + gap * 2)) / 2;
  const padY = size * 0.24;
  const fullH = size - padY * 2;

  ctx.fillStyle = "#b7d44b";
  drawRoundedRect(ctx, startX, y + padY, barW, fullH, 3);
  ctx.fill();

  ctx.fillStyle = "#f4f4f0";
  drawRoundedRect(ctx, startX + barW + gap, y + padY + fullH * 0.2, barW, fullH * 0.8, 3);
  ctx.fill();

  ctx.fillStyle = "rgba(244, 244, 240, 0.5)";
  drawRoundedRect(ctx, startX + (barW + gap) * 2, y + padY, barW, fullH, 3);
  ctx.fill();
  ctx.restore();
}

function triggerCanvasDownload(canvas: HTMLCanvasElement, filename: string): boolean {
  try {
    const dataUrl = canvas.toDataURL("image/png");
    const link = document.createElement("a");
    link.href = dataUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    return true;
  } catch {
    return false;
  }
}

function drawGamePosterTile(
  ctx: CanvasRenderingContext2D,
  game: Game,
  img: HTMLImageElement | null,
  x: number,
  y: number,
  w: number,
  h: number
) {
  ctx.save();
  drawRoundedRect(ctx, x, y, w, h, 10);
  ctx.clip();

  if (img && img.naturalWidth > 0) {
    // Cover-fit image
    const imgRatio = img.naturalWidth / img.naturalHeight;
    const boxRatio = w / h;
    let sx = 0;
    let sy = 0;
    let sw = img.naturalWidth;
    let sh = img.naturalHeight;
    if (imgRatio > boxRatio) {
      sw = img.naturalHeight * boxRatio;
      sx = (img.naturalWidth - sw) / 2;
    } else {
      sh = img.naturalWidth / boxRatio;
      sy = (img.naturalHeight - sh) / 2;
    }
    try {
      ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
    } catch {
      ctx.fillStyle = "#252723";
      ctx.fillRect(x, y, w, h);
    }
    const grad = ctx.createLinearGradient(x, y + h * 0.45, x, y + h);
    grad.addColorStop(0, "rgba(14, 15, 13, 0)");
    grad.addColorStop(1, "rgba(14, 15, 13, 0.92)");
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, w, h);
  } else {
    const grad = ctx.createLinearGradient(x, y, x + w, y + h);
    grad.addColorStop(0, "#262823");
    grad.addColorStop(1, "#181917");
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, w, h);

    ctx.fillStyle = "#b7d44b";
    ctx.font = "600 10px 'JetBrains Mono', monospace";
    ctx.fillText(game.genre.toUpperCase().slice(0, 12), x + 10, y + 20);
  }

  ctx.fillStyle = "#ffffff";
  ctx.font = "700 12px 'Plus Jakarta Sans', sans-serif";
  const titleLines = wrapText(ctx, game.title, w - 16, 2);
  titleLines.forEach((line, idx) => {
    ctx.fillText(line, x + 8, y + h - 10 - (titleLines.length - 1 - idx) * 14);
  });

  ctx.restore();

  ctx.strokeStyle = "rgba(255, 255, 255, 0.12)";
  ctx.lineWidth = 1;
  drawRoundedRect(ctx, x, y, w, h, 10);
  ctx.stroke();
}

export async function exportTierListPng(
  tierList: TierListState,
  gamesById: Map<string, Game>,
  theme: ThemeMode
): Promise<boolean> {
  const isPlayStation = theme === "playstation";
  const isDark = theme === "dark" || isPlayStation;
  const width = 1440;
  const padX = 56;
  const badgeW = 128;
  const tileW = 104;
  const tileH = 140;
  const tileGap = 12;
  const rowPad = 14;
  const contentW = width - padX * 2 - badgeW - rowPad * 2;
  const perRow = Math.max(1, Math.floor((contentW + tileGap) / (tileW + tileGap)));

  const rowHeights = TIER_RANKS.map((rank) => {
    const count = tierList[rank].filter((id) => gamesById.has(id)).length;
    const lines = Math.max(1, Math.ceil(count / perRow));
    return lines * tileH + (lines - 1) * tileGap + rowPad * 2;
  });

  const headerH = 144;
  const footerH = 64;
  const rowGap = 14;
  const totalHeight =
    headerH +
    rowHeights.reduce((sum, h) => sum + h, 0) +
    rowGap * (TIER_RANKS.length - 1) +
    footerH;

  // Attempt CORS-safe cover preloading
  const allRankedIds = TIER_RANKS.flatMap((rank) => tierList[rank]);
  const loadedImages = new Map<string, HTMLImageElement | null>();
  await Promise.all(
    allRankedIds.map(async (id) => {
      const game = gamesById.get(id);
      if (!game) return;
      const img = await loadCorsImage(game.cover);
      loadedImages.set(id, img);
    })
  );

  const renderCanvas = (useImages: boolean) => {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = totalHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    // Background
    ctx.fillStyle = isPlayStation ? "#050814" : isDark ? "#151614" : "#f4f4f0";
    ctx.fillRect(0, 0, width, totalHeight);

    if (isPlayStation) {
      const psAura = ctx.createRadialGradient(width * 0.5, 0, 20, width * 0.5, 0, width * 0.65);
      psAura.addColorStop(0, "rgba(0, 112, 209, 0.28)");
      psAura.addColorStop(1, "rgba(5, 8, 20, 0)");
      ctx.fillStyle = psAura;
      ctx.fillRect(0, 0, width, totalHeight);
    }

    // Header
    drawBrandMark(ctx, padX, 42, 46);
    ctx.fillStyle = isPlayStation ? "#f4f8ff" : isDark ? "#f3f3ec" : "#1c1d1b";
    ctx.font = "800 30px 'Plus Jakarta Sans', sans-serif";
    ctx.fillText("GameVault Tier List", padX + 62, 66);

    ctx.fillStyle = isPlayStation ? "#8a9bb8" : isDark ? "#989c91" : "#6d7068";
    ctx.font = "500 14px 'DM Sans', sans-serif";
    const totalRanked = allRankedIds.filter((id) => gamesById.has(id)).length;
    ctx.fillText(
      `${totalRanked} ranked ${totalRanked === 1 ? "title" : "titles"} · Exported ${new Date().toLocaleDateString("en", { month: "short", day: "numeric", year: "numeric" })}`,
      padX + 62,
      89
    );

    let cursorY = headerH;
    TIER_RANKS.forEach((rank, idx) => {
      const rowH = rowHeights[idx];
      const rankGames = tierList[rank]
        .map((id) => gamesById.get(id))
        .filter((g): g is Game => Boolean(g));
      const tierMeta = TIER_COLORS[rank];

      // Row container
      drawRoundedRect(ctx, padX, cursorY, width - padX * 2, rowH, 16);
      ctx.fillStyle = isPlayStation ? "#0d1426" : isDark ? "#1d1e1b" : "#ffffff";
      ctx.fill();
      ctx.strokeStyle = isPlayStation ? "rgba(148, 186, 255, 0.2)" : isDark ? "#31332d" : "#e3e4dd";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Rank badge column
      ctx.save();
      drawRoundedRect(ctx, padX, cursorY, badgeW, rowH, 16);
      ctx.clip();
      ctx.fillStyle = tierMeta.bg;
      ctx.fillRect(padX, cursorY, badgeW, rowH);
      ctx.restore();

      ctx.fillStyle = tierMeta.fg;
      ctx.font = "800 42px 'Plus Jakarta Sans', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(rank, padX + badgeW / 2, cursorY + rowH / 2 + 8);
      ctx.font = "600 11px 'DM Sans', sans-serif";
      ctx.globalAlpha = 0.82;
      ctx.fillText(tierMeta.label, padX + badgeW / 2, cursorY + rowH / 2 + 28);
      ctx.globalAlpha = 1;
      ctx.textAlign = "left";

      if (rankGames.length === 0) {
        ctx.fillStyle = isDark ? "#6d7068" : "#989c91";
        ctx.font = "500 14px 'DM Sans', sans-serif";
        ctx.fillText("No games assigned", padX + badgeW + 24, cursorY + rowH / 2 + 5);
      } else {
        rankGames.forEach((game, gIdx) => {
          const col = gIdx % perRow;
          const line = Math.floor(gIdx / perRow);
          const tx = padX + badgeW + rowPad + col * (tileW + tileGap);
          const ty = cursorY + rowPad + line * (tileH + tileGap);
          drawGamePosterTile(
            ctx,
            game,
            useImages ? loadedImages.get(game.id) || null : null,
            tx,
            ty,
            tileW,
            tileH
          );
        });
      }

      cursorY += rowH + rowGap;
    });

    // Footer
    ctx.fillStyle = isDark ? "#989c91" : "#6d7068";
    ctx.font = "500 13px 'DM Sans', sans-serif";
    ctx.fillText("GAMEVAULT · Personal Gaming Archive", padX, totalHeight - 26);

    return canvas;
  };

  const filename = `GameVault-TierList-${new Date().toISOString().slice(0, 10)}.png`;
  const primary = renderCanvas(true);
  if (primary && triggerCanvasDownload(primary, filename)) {
    return true;
  }
  // Safe untainted fallback if any remote image tainted the canvas
  const fallback = renderCanvas(false);
  return fallback ? triggerCanvasDownload(fallback, filename) : false;
}

export async function exportWrappedCardPng(
  summary: WrappedSummaryData,
  theme: ThemeMode
): Promise<boolean> {
  const isPlayStation = theme === "playstation";
  const isDark = theme === "dark" || isPlayStation;
  const accentColor = isPlayStation ? "#47adff" : isDark ? "#b7d44b" : "#6f8618";
  const textPrimary = isPlayStation ? "#f4f8ff" : isDark ? "#f3f3ec" : "#1c1d1b";
  const textMuted = isPlayStation ? "#8a9bb8" : isDark ? "#989c91" : "#6d7068";
  const textSecondary = isPlayStation ? "#c8d6ee" : isDark ? "#c5c8be" : "#4d5048";
  const cardBg = isPlayStation ? "#0b1121" : isDark ? "#1d1e1b" : "#ffffff";
  const tileBg = isPlayStation ? "#10192e" : isDark ? "#232521" : "#f7f7f3";
  const borderCol = isPlayStation ? "rgba(148, 186, 255, 0.2)" : isDark ? "#31332d" : "#dcded5";
  const width = 1200;
  const height = 1500;

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return false;

  // Background
  const bgGrad = ctx.createLinearGradient(0, 0, width, height);
  if (isPlayStation) {
    bgGrad.addColorStop(0, "#050814");
    bgGrad.addColorStop(1, "#0a1329");
  } else if (isDark) {
    bgGrad.addColorStop(0, "#151614");
    bgGrad.addColorStop(1, "#1e201b");
  } else {
    bgGrad.addColorStop(0, "#f4f4f0");
    bgGrad.addColorStop(1, "#ebece4");
  }
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle decorative ambient glow in top-right corner
  const glow = ctx.createRadialGradient(width - 140, 140, 20, width - 140, 140, 460);
  if (isPlayStation) {
    glow.addColorStop(0, "rgba(0, 112, 209, 0.36)");
    glow.addColorStop(1, "rgba(0, 112, 209, 0)");
  } else {
    glow.addColorStop(0, isDark ? "rgba(183, 212, 75, 0.14)" : "rgba(183, 212, 75, 0.24)");
    glow.addColorStop(1, "rgba(183, 212, 75, 0)");
  }
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  // Outer card frame
  const pad = 64;
  drawRoundedRect(ctx, pad, pad, width - pad * 2, height - pad * 2, 28);
  ctx.fillStyle = cardBg;
  ctx.fill();
  ctx.strokeStyle = borderCol;
  ctx.lineWidth = 2;
  ctx.stroke();

  const innerX = pad + 56;
  const innerW = width - (pad + 56) * 2;
  let y = pad + 64;

  // Top Header Row
  drawBrandMark(ctx, innerX, y, 48);
  ctx.fillStyle = textPrimary;
  ctx.font = "800 24px 'Plus Jakarta Sans', sans-serif";
  ctx.fillText("GAMEVAULT WRAPPED", innerX + 64, y + 24);
  ctx.fillStyle = textMuted;
  ctx.font = "500 15px 'DM Sans', sans-serif";
  ctx.fillText(`${summary.ownerName} · ${summary.year} Edition`, innerX + 64, y + 45);

  ctx.textAlign = "right";
  ctx.fillStyle = accentColor;
  ctx.font = "700 20px 'JetBrains Mono', monospace";
  ctx.fillText(String(summary.year), innerX + innerW, y + 32);
  ctx.textAlign = "left";

  y += 96;

  // Divider
  ctx.strokeStyle = borderCol;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(innerX, y);
  ctx.lineTo(innerX + innerW, y);
  ctx.stroke();

  y += 52;

  // Archetype Hero
  ctx.fillStyle = accentColor;
  ctx.font = "700 16px 'DM Sans', sans-serif";
  ctx.fillText("YOUR GAMER ARCHETYPE", innerX, y);

  y += 58;
  ctx.fillStyle = textPrimary;
  ctx.font = "800 54px 'Plus Jakarta Sans', sans-serif";
  ctx.fillText(summary.archetypeTitle, innerX, y);

  y += 38;
  ctx.fillStyle = textSecondary;
  ctx.font = "400 20px 'DM Sans', sans-serif";
  const taglineLines = wrapText(ctx, summary.archetypeTagline, innerW, 2);
  taglineLines.forEach((line) => {
    ctx.fillText(line, innerX, y);
    y += 28;
  });

  y += 26;

  // 4 Key Stat Tiles (2x2)
  const statGap = 20;
  const statW = (innerW - statGap) / 2;
  const statH = 128;
  const statItems = [
    { label: "Total Playtime", value: `${summary.totalHours.toLocaleString("en-US")}h`, sub: `Across ${summary.totalGames} collected games` },
    { label: "Completion Rate", value: `${summary.completionRate}%`, sub: `${summary.completedGames} titles finished` },
    { label: "Top Genre", value: summary.topGenre, sub: `Your avg ★ ${summary.averagePersonalRating} · Catalog ★ ${summary.averageRating}` },
    { label: `${summary.year} Challenge`, value: `${summary.goalCompleted} / ${summary.goalTarget}`, sub: `${Math.min(100, Math.round((summary.goalCompleted / Math.max(1, summary.goalTarget)) * 100))}% of annual target` },
  ];

  statItems.forEach((item, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const sx = innerX + col * (statW + statGap);
    const sy = y + row * (statH + statGap);

    drawRoundedRect(ctx, sx, sy, statW, statH, 18);
    ctx.fillStyle = tileBg;
    ctx.fill();
    ctx.strokeStyle = borderCol;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = textMuted;
    ctx.font = "600 15px 'DM Sans', sans-serif";
    ctx.fillText(item.label, sx + 26, sy + 36);

    ctx.fillStyle = textPrimary;
    ctx.font = "800 36px 'Plus Jakarta Sans', sans-serif";
    ctx.fillText(item.value, sx + 26, sy + 82);

    ctx.fillStyle = textMuted;
    ctx.font = "400 14px 'DM Sans', sans-serif";
    ctx.fillText(item.sub, sx + 26, sy + 108);
  });

  y += statH * 2 + statGap + 48;

  // Top Played Leaderboard
  ctx.fillStyle = textPrimary;
  ctx.font = "700 24px 'Plus Jakarta Sans', sans-serif";
  ctx.fillText("Most Played Titles", innerX, y);
  y += 32;

  const topList = summary.topGames.slice(0, 5);
  const maxHrs = Math.max(1, ...topList.map((g) => g.hoursPlayed || 0));

  if (topList.length === 0) {
    ctx.fillStyle = textMuted;
    ctx.font = "400 17px 'DM Sans', sans-serif";
    ctx.fillText("Add games and log hours to populate your Hall of Fame.", innerX, y + 20);
    y += 60;
  } else {
    topList.forEach((game, idx) => {
      const rowY = y + idx * 72;
      ctx.fillStyle = accentColor;
      ctx.font = "700 18px 'JetBrains Mono', monospace";
      ctx.fillText(`0${idx + 1}`, innerX, rowY + 24);

      ctx.fillStyle = textPrimary;
      ctx.font = "700 19px 'Plus Jakarta Sans', sans-serif";
      const safeTitle = wrapText(ctx, game.title, innerW - 180, 1)[0];
      ctx.fillText(safeTitle, innerX + 46, rowY + 24);

      ctx.textAlign = "right";
      ctx.fillStyle = textSecondary;
      ctx.font = "600 17px 'JetBrains Mono', monospace";
      ctx.fillText(`${game.hoursPlayed}h · ${game.progress}%`, innerX + innerW, rowY + 24);
      ctx.textAlign = "left";

      // Progress bar
      const barY = rowY + 38;
      const barW = innerW - 46;
      drawRoundedRect(ctx, innerX + 46, barY, barW, 10, 5);
      ctx.fillStyle = isPlayStation ? "#172440" : isDark ? "#2c2e29" : "#e3e4dd";
      ctx.fill();

      const fillW = Math.max(18, Math.round(((game.hoursPlayed || 0) / maxHrs) * barW));
      drawRoundedRect(ctx, innerX + 46, barY, fillW, 10, 5);
      ctx.fillStyle = isPlayStation
        ? idx === 0
          ? "#47adff"
          : idx === 1
            ? "#0070d1"
            : "#63d4ea"
        : idx === 0
          ? "#b7d44b"
          : idx === 1
            ? "#4e92a3"
            : "#8470a8";
      ctx.fill();
    });
    y += topList.length * 72 + 20;
  }

  // Footer
  const footerY = height - pad - 44;
  ctx.strokeStyle = borderCol;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(innerX, footerY - 30);
  ctx.lineTo(innerX + innerW, footerY - 30);
  ctx.stroke();

  ctx.fillStyle = textMuted;
  ctx.font = "500 15px 'DM Sans', sans-serif";
  ctx.fillText(
    `${summary.journalCount} journal entries · Personal avg ${summary.journalAverage}/10`,
    innerX,
    footerY
  );
  ctx.textAlign = "right";
  ctx.fillText("gamevault.app", innerX + innerW, footerY);
  ctx.textAlign = "left";

  return triggerCanvasDownload(canvas, `GameVault-Wrapped-${summary.year}.png`);
}
