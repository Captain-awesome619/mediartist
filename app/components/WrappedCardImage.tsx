"use client";

import { useEffect, useRef, useState } from "react";
import { FiDownload } from "react-icons/fi";
import { TailSpin } from "react-loader-spinner";
import {
  updateShareablePermission,
  type WrapDetailsDoc,
  type WrapFeedbackResponseItem,
} from "../lib/appwrite";

interface Props {
  details: WrapDetailsDoc | null;
  responses: WrapFeedbackResponseItem[];
}

const EXPORT_W = 1080;

const FONT_DISPLAY =
  '"Space Grotesk", "Plus Jakarta Sans", "Outfit", "Segoe UI", system-ui, sans-serif';
const FONT_BODY =
  '"Plus Jakarta Sans", "Inter", "Segoe UI", system-ui, sans-serif';

interface CardLayout {
  item: WrapFeedbackResponseItem;
  index: number;
  secLine: string;
  qLines: string[];
  aLines: string[];
  height: number;
  isFullWidth: boolean;
  col: 0 | 1;
  x: number;
  y: number;
  w: number;
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [""];
  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i += 1) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
    }
  }
  lines.push(current);
  return lines;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function resolveBackgroundSrc(gender?: string | null): string {
  const normalized = (gender || "").trim().toLowerCase();
  if (
    normalized === "female" ||
    normalized === "f" ||
    normalized === "woman"
  ) {
    return "/female.jpeg";
  }
  return "/male.jpeg";
}

function isMobileViewport(): boolean {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia("(max-width: 767px)").matches ||
    /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)
  );
}

function isIOSDevice(): boolean {
  if (typeof navigator === "undefined") return false;
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  );
}

function measureGrid(
  ctx: CanvasRenderingContext2D,
  items: WrapFeedbackResponseItem[],
  padX: number,
  contentW: number,
  startY: number,
  scale: number,
  mobileBoost: number
): { cards: CardLayout[]; totalHeight: number } {
  const colGap = Math.round(16 * scale);
  const rowGap = Math.round(14 * scale);
  const colW = (contentW - colGap) / 2;

  const tagSize = Math.round(16 * scale * mobileBoost);
  const qSize = Math.round(18 * scale * mobileBoost);
  const aSize = Math.round(23 * scale * mobileBoost);
  const qLineH = Math.round(qSize * 1.28);
  const aLineH = Math.round(aSize * 1.28);
  const padTop = Math.round(18 * scale);
  const padBottom = Math.round(18 * scale);
  const innerPadX = Math.round(22 * scale);

  const measured: Omit<CardLayout, "x" | "y" | "w" | "col">[] = items.map(
    (item, index) => {
      const isFullWidth = index === items.length - 1 && items.length % 2 === 1;
      const cardW = isFullWidth ? contentW : colW;
      const innerW = cardW - innerPadX * 2 - 10;

      const num = String(index + 1).padStart(2, "0");
      const sec = (item.sectionTitle || "PROMPT").toUpperCase();
      ctx.font = `800 ${tagSize}px ${FONT_DISPLAY}`;
      const secLine = wrapText(ctx, `${num} · ${sec}`, innerW).join(" ");

      ctx.font = `600 ${qSize}px ${FONT_BODY}`;
      const qLines = wrapText(ctx, item.question || "", innerW);

      ctx.font = `800 ${aSize}px ${FONT_DISPLAY}`;
      const aLines = wrapText(ctx, item.answer || "—", innerW);

      const height =
        padTop +
        Math.round(tagSize * 1.2) +
        8 +
        qLines.length * qLineH +
        8 +
        aLines.length * aLineH +
        padBottom;

      return {
        item,
        index,
        secLine,
        qLines,
        aLines,
        height,
        isFullWidth,
      };
    }
  );

  // Pair rows (0+1, 2+3, 4+5, and optional 6 full-width)
  const cards: CardLayout[] = [];
  let y = startY;

  for (let i = 0; i < measured.length; i += 2) {
    const left = measured[i];
    const right = measured[i + 1];

    if (!right || left.isFullWidth) {
      cards.push({
        ...left,
        col: 0,
        x: padX,
        y,
        w: contentW,
      });
      y += left.height + rowGap;
    } else {
      const rowH = Math.max(left.height, right.height);
      cards.push({
        ...left,
        height: rowH,
        col: 0,
        x: padX,
        y,
        w: colW,
      });
      cards.push({
        ...right,
        height: rowH,
        col: 1,
        x: padX + colW + colGap,
        y,
        w: colW,
      });
      y += rowH + rowGap;
    }
  }

  const totalHeight = Math.max(y - rowGap - startY, 0);
  return { cards, totalHeight };
}

export default function WrappedCardImage({ details, responses }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const blobRef = useRef<Blob | null>(null);
  const objectUrlRef = useRef<string>("");
  const [imageUrl, setImageUrl] = useState<string>("");
  const [rendering, setRendering] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const [shareable, setShareable] = useState(Boolean(details?.shareable));
  const [updatingShareable, setUpdatingShareable] = useState(false);
  const [shareableError, setShareableError] = useState<string | null>(null);

  const isAnonymous = Boolean(details?.annoynimty);
  const profession = details?.profession?.trim() || "Healthcare Professional";
  const initials = details?.intials?.trim().toUpperCase() || "";
  const location = [details?.city?.trim(), details?.state?.trim()]
    .filter(Boolean)
    .join(", ");
  const bgSrc = resolveBackgroundSrc(details?.gender);

  useEffect(() => {
    setShareable(Boolean(details?.shareable));
  }, [details?.$id, details?.shareable]);

  useEffect(() => {
    return () => {
      if (objectUrlRef.current.startsWith("blob:")) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = "";
      }
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    const renderCard = async () => {
      setRendering(true);
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      if (typeof document !== "undefined" && "fonts" in document) {
        try {
          await document.fonts.ready;
        } catch {
          // Fallback to available fonts
        }
      }

      const bg = new Image();
      bg.crossOrigin = "anonymous";
      bg.src = bgSrc;

      await new Promise<void>((resolve) => {
        bg.onload = () => resolve();
        bg.onerror = () => resolve();
      });

      if (cancelled) return;

      const mobileBoost = isMobileViewport() ? 1.14 : 1.0;

      const hasBg = bg.complete && bg.naturalWidth > 0 && bg.naturalHeight > 0;
      const canvasW = EXPORT_W;
      const baseH = hasBg
        ? Math.round((bg.naturalHeight / bg.naturalWidth) * EXPORT_W)
        : 1920;

      // White card box coordinates calibrated below the doctor portraits & headers
      const boxX = Math.round(canvasW * 0.048);
      const boxY = Math.round(baseH * 0.355);
      const boxW = Math.round(canvasW * 0.904);
      const baseBoxH = Math.round(baseH * 0.592);
      const boxR = 26;

      const padX = boxX + 28;
      const contentW = boxW - 56;
      const headerH = 84;
      const identityH = isAnonymous ? 64 : 78;
      const innerTop = boxY + headerH + 16 + identityH + 14;
      const bottomMargin = 26;
      const availableBoxBodyH = boxY + baseBoxH - bottomMargin - innerTop;

      const items = responses.slice(0, 7);

      // Pick the largest scale (down to 0.78) that fits without expanding the canvas
      const candidateScales = [1.0, 0.94, 0.88, 0.82, 0.78];
      let chosenScale = 0.78;
      let measuredGrid = measureGrid(
        ctx,
        items,
        padX,
        contentW,
        innerTop,
        0.78,
        mobileBoost
      );

      for (const scale of candidateScales) {
        const trial = measureGrid(
          ctx,
          items,
          padX,
          contentW,
          innerTop,
          scale,
          mobileBoost
        );
        chosenScale = scale;
        measuredGrid = trial;
        if (trial.totalHeight <= availableBoxBodyH) {
          break;
        }
      }

      // If even the smallest scale overflows, extend the card & canvas downward (never stretching bg)
      const overflowPx = Math.max(0, measuredGrid.totalHeight - availableBoxBodyH);
      const boxH = baseBoxH + overflowPx;
      const canvasH = baseH + overflowPx;

      canvas.width = canvasW;
      canvas.height = canvasH;

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";

      // Seamless lavender frame fill so bottom extensions match the footer
      const frameGrad = ctx.createLinearGradient(0, 0, 0, canvasH);
      frameGrad.addColorStop(0, "#D8C9F0");
      frameGrad.addColorStop(1, "#C3B0E6");
      ctx.fillStyle = frameGrad;
      ctx.fillRect(0, 0, canvasW, canvasH);

      // Draw background at its exact 1:1 aspect ratio so portraits & headers stay unstretched
      if (hasBg) {
        ctx.drawImage(bg, 0, 0, canvasW, baseH);
      }

      // Clip & draw the white card panel starting below the portraits/headers
      ctx.save();
      drawRoundedRect(ctx, boxX, boxY, boxW, boxH, boxR);
      ctx.clip();

      const panelGrad = ctx.createLinearGradient(0, boxY, 0, boxY + boxH);
      panelGrad.addColorStop(0, "#FFFFFF");
      panelGrad.addColorStop(0.82, "#FCFBFD");
      panelGrad.addColorStop(1, "#F5EFFC");
      ctx.fillStyle = panelGrad;
      ctx.fillRect(boxX, boxY, boxW, boxH);

      // Header strip
      const headerTitle = isAnonymous
        ? "THE UNFILTERED EDITION"
        : "YOUR YEAR IN 7 STATS";
      ctx.fillStyle = "#24163D";
      ctx.font = `800 ${Math.round(34 * mobileBoost)}px ${FONT_DISPLAY}`;
      ctx.fillText(headerTitle, padX, boxY + 54);

      const badgeText = isAnonymous ? "ANON · 2026" : "VERIFIED · 2026";
      ctx.font = `700 ${Math.round(20 * mobileBoost)}px ${FONT_DISPLAY}`;
      const badgeW = ctx.measureText(badgeText).width + 32;
      const badgeH = 42;
      const badgeX = boxX + boxW - 28 - badgeW;
      const badgeY = boxY + Math.round((headerH - badgeH) / 2);
      drawRoundedRect(ctx, badgeX, badgeY, badgeW, badgeH, 8);
      ctx.fillStyle = "#F4C95D";
      ctx.fill();
      ctx.strokeStyle = "#24163D";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = "#24163D";
      ctx.fillText(badgeText, badgeX + 16, badgeY + 28);

      ctx.strokeStyle = "#E4DCF2";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(padX, boxY + headerH);
      ctx.lineTo(boxX + boxW - 28, boxY + headerH);
      ctx.stroke();

      let cursorY = boxY + headerH + 16;

      // Identity strip (anonymous shows ONLY profession)
      if (isAnonymous) {
        drawRoundedRect(ctx, padX, cursorY, contentW, identityH, 12);
        ctx.fillStyle = "#F4EFFC";
        ctx.fill();

        ctx.fillStyle = "#5B21B6";
        ctx.font = `800 ${Math.round(30 * mobileBoost)}px ${FONT_DISPLAY}`;
        const profLines = wrapText(ctx, profession, contentW - 36);
        ctx.fillText(profLines[0] || profession, padX + 18, cursorY + 42);
      } else {
        drawRoundedRect(ctx, padX, cursorY, contentW, identityH, 12);
        ctx.fillStyle = "#F7F4FC";
        ctx.fill();
        ctx.strokeStyle = "#E9E1F7";
        ctx.lineWidth = 1.5;
        ctx.stroke();

        const chipLabel = initials || "MD";
        ctx.font = `800 ${Math.round(26 * mobileBoost)}px ${FONT_DISPLAY}`;
        const chipW = Math.max(ctx.measureText(chipLabel).width + 30, 74);
        drawRoundedRect(ctx, padX + 12, cursorY + 14, chipW, 50, 10);
        ctx.fillStyle = "#3B0E6E";
        ctx.fill();
        ctx.fillStyle = "#F4C95D";
        ctx.fillText(
          chipLabel,
          padX + 12 + (chipW - ctx.measureText(chipLabel).width) / 2,
          cursorY + 48
        );

        const metaX = padX + 12 + chipW + 16;
        const metaMaxW = contentW - (metaX - padX) - 16;
        ctx.fillStyle = "#181028";
        ctx.font = `800 ${Math.round(27 * mobileBoost)}px ${FONT_DISPLAY}`;
        const profLine = wrapText(ctx, profession, metaMaxW)[0] || profession;
        ctx.fillText(profLine, metaX, cursorY + 37);

        ctx.fillStyle = location ? "#174E43" : "#6D5B8A";
        ctx.font = `700 ${Math.round(20 * mobileBoost)}px ${FONT_BODY}`;
        const locLine =
          wrapText(ctx, location || "DocWrapped · 2026 Edition", metaMaxW)[0] ||
          "";
        ctx.fillText(locLine, metaX, cursorY + 64);
      }

      // Draw all 7 Q&A cards with full multi-line wrapping
      const accents = [
        { bar: "#5B21B6", bg: "#FAF7FF", tag: "#5B21B6" },
        { bar: "#0F766E", bg: "#F4FBF9", tag: "#0F766E" },
        { bar: "#D97706", bg: "#FFFBF2", tag: "#B45309" },
        { bar: "#7C3AED", bg: "#F9F5FF", tag: "#6D28D9" },
        { bar: "#15803D", bg: "#F3FBF6", tag: "#15803D" },
        { bar: "#BE185D", bg: "#FDF4F8", tag: "#9D174D" },
        { bar: "#3B0E6E", bg: "#F6F3FA", tag: "#3B0E6E" },
      ];

      const tagSize = Math.round(16 * chosenScale * mobileBoost);
      const qSize = Math.round(18 * chosenScale * mobileBoost);
      const aSize = Math.round(23 * chosenScale * mobileBoost);
      const qLineH = Math.round(qSize * 1.28);
      const aLineH = Math.round(aSize * 1.28);
      const padTop = Math.round(18 * chosenScale);
      const innerPadX = Math.round(22 * chosenScale);

      for (const card of measuredGrid.cards) {
        const palette = accents[card.index % accents.length];

        drawRoundedRect(ctx, card.x, card.y, card.w, card.height, 12);
        ctx.fillStyle = palette.bg;
        ctx.fill();
        ctx.strokeStyle = "rgba(59, 14, 110, 0.12)";
        ctx.lineWidth = 1.5;
        ctx.stroke();

        drawRoundedRect(ctx, card.x, card.y, 8, card.height, 5);
        ctx.fillStyle = palette.bar;
        ctx.fill();

        const innerX = card.x + innerPadX;
        let ty = card.y + padTop + tagSize;

        ctx.fillStyle = palette.tag;
        ctx.font = `800 ${tagSize}px ${FONT_DISPLAY}`;
        ctx.fillText(card.secLine, innerX, ty);

        ty += 12 + qSize * 0.75;
        ctx.fillStyle = "#3E3354";
        ctx.font = `600 ${qSize}px ${FONT_BODY}`;
        for (const line of card.qLines) {
          ctx.fillText(line, innerX, ty);
          ty += qLineH;
        }

        ty += 6 + aSize * 0.55;
        ctx.fillStyle = "#140D24";
        ctx.font = `800 ${aSize}px ${FONT_DISPLAY}`;
        for (const line of card.aLines) {
          ctx.fillText(line, innerX, ty);
          ty += aLineH;
        }
      }

      ctx.restore();

      canvas.toBlob((blob) => {
        if (cancelled) return;

        if (blob) {
          blobRef.current = blob;
          const nextUrl = URL.createObjectURL(blob);
          if (objectUrlRef.current.startsWith("blob:")) {
            URL.revokeObjectURL(objectUrlRef.current);
          }
          objectUrlRef.current = nextUrl;
          setImageUrl(nextUrl);
        } else {
          const fallbackUrl = canvas.toDataURL("image/png");
          blobRef.current = null;
          setImageUrl(fallbackUrl);
        }

        setRendering(false);
      }, "image/png");
    };

    renderCard();
    return () => {
      cancelled = true;
    };
  }, [bgSrc, isAnonymous, profession, initials, location, responses]);

  const getFilename = () => {
    const genderSlug = resolveBackgroundSrc(details?.gender).includes("female")
      ? "female"
      : "male";
    return isAnonymous
      ? `docwrapped-2026-${genderSlug}-anonymous.png`
      : `docwrapped-2026-${genderSlug}-${(initials || "medic").toLowerCase()}.png`;
  };

  const handleDownload = async () => {
    if (!blobRef.current && !imageUrl && !canvasRef.current) return;
    setDownloading(true);

    const filename = getFilename();
    const ios = isIOSDevice();

    try {
      let blob = blobRef.current;
      if (!blob && canvasRef.current) {
        blob = await new Promise<Blob | null>((resolve) =>
          canvasRef.current?.toBlob((b) => resolve(b), "image/png")
        );
        if (blob) {
          blobRef.current = blob;
        }
      }

      if (!blob) {
        if (imageUrl) {
          window.open(imageUrl, "_blank", "noopener,noreferrer");
        }
        return;
      }

      const file = new File([blob], filename, { type: "image/png" });

      // Preserve user-gesture timing on iOS by invoking Web Share directly with pre-built Blob
      if (
        ios &&
        typeof navigator !== "undefined" &&
        typeof navigator.share === "function" &&
        navigator.canShare?.({ files: [file] })
      ) {
        await navigator.share({
          files: [file],
          title: "DocWrapped 2026",
        });
        return;
      }

      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = objectUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();

      if (ios) {
        window.open(objectUrl, "_blank", "noopener,noreferrer");
      }

      setTimeout(() => URL.revokeObjectURL(objectUrl), 15000);
    } catch (err: any) {
      if (err?.name !== "AbortError") {
        console.error("Download failed:", err);
        const fallbackUrl =
          objectUrlRef.current ||
          imageUrl ||
          canvasRef.current?.toDataURL("image/png") ||
          "";
        if (fallbackUrl) {
          window.open(fallbackUrl, "_blank", "noopener,noreferrer");
        }
      }
    } finally {
      setDownloading(false);
    }
  };

  const handleShareableCheckbox = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    if (!details?.$id) return;

    const checked = e.target.checked;
    const previous = shareable;

    setShareableError(null);
    setShareable(checked);
    setUpdatingShareable(true);

    try {
      await updateShareablePermission(details.$id, checked);
    } catch (err) {
      console.error("Shareable toggle failed:", err);
      setShareable(previous);
      setShareableError("Couldn't save sharing preference. Please try again.");
    } finally {
      setUpdatingShareable(false);
    }
  };

  return (
    <div className="space-y-4">
      <canvas ref={canvasRef} className="hidden" />

      {imageUrl ? (
        <div className="overflow-hidden rounded-3xl shadow-2xl max-w-xl mx-auto">
          <img
            src={imageUrl}
            alt="Your 2026 DocWrapped card"
            className="w-full h-auto block"
          />
        </div>
      ) : (
        <div className="rounded-3xl bg-[#F7F9F5] p-12 text-center text-sm font-semibold text-[#5B6B62]">
          Generating your Wrapped image...
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 max-w-xl mx-auto rounded-2xl border border-[#E7ECE8] bg-[#F7F9F7] px-4 py-3">
        <label className="inline-flex items-center gap-3 text-xs font-semibold text-[#183D35] cursor-pointer select-none">
          <input
            type="checkbox"
            checked={shareable}
            disabled={updatingShareable || !details?.$id}
            onChange={handleShareableCheckbox}
            className="h-4 w-4 rounded border-[#B7C7BE] accent-[#174E43] disabled:opacity-50 cursor-pointer"
          />
          <span>Allow @Diaryofanaijamedic to share my card</span>
          {updatingShareable && (
            <span className="inline-flex items-center gap-1.5 text-[#299B79]">
              <TailSpin
                visible={true}
                height="16"
                width="16"
                color="#174E43"
                ariaLabel="updating-shareable"
              />
              <span>Saving...</span>
            </span>
          )}
        </label>

        <button
          type="button"
          onClick={handleDownload}
          disabled={!imageUrl || rendering || downloading}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#174E43] px-5 py-3 text-xs font-bold text-white transition hover:bg-[#216B59] disabled:opacity-50 cursor-pointer shrink-0"
        >
          <FiDownload size={15} />
          {downloading ? "Preparing..." : "Download PNG"}
        </button>
      </div>

      {shareableError && (
        <p className="max-w-xl mx-auto text-xs font-medium text-red-600">
          {shareableError}
        </p>
      )}
    </div>
  );
}