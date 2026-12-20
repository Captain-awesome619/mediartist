"use client";

import { useEffect, useRef, useState } from "react";
import { FiDownload } from "react-icons/fi";
import type { WrapDetailsDoc, WrapFeedbackResponseItem } from "../lib/appwrite";

interface Props {
  details: WrapDetailsDoc | null;
  responses: WrapFeedbackResponseItem[];
}

const CANVAS_W = 1080;
const CANVAS_H = 1920;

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

export default function WrappedCardImage({ details, responses }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [imageUrl, setImageUrl] = useState<string>("");
  const [rendering, setRendering] = useState(true);

  const isAnonymous = Boolean(details?.annoynimty);
  const profession = details?.profession?.trim() || "Healthcare Professional";
  const initials = details?.intials?.trim().toUpperCase() || "";
  const location = [details?.city?.trim(), details?.state?.trim()]
    .filter(Boolean)
    .join(", ");

  useEffect(() => {
    let cancelled = false;

    const renderCard = async () => {
      setRendering(true);
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      canvas.width = CANVAS_W;
      canvas.height = CANVAS_H;

      const bg = new Image();
      bg.crossOrigin = "anonymous";
      bg.src = "/sample.jpg";

      await new Promise<void>((resolve) => {
        bg.onload = () => resolve();
        bg.onerror = () => resolve();
      });

      if (cancelled) return;

      ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
      if (bg.complete && bg.naturalWidth > 0) {
        ctx.drawImage(bg, 0, 0, CANVAS_W, CANVAS_H);
      } else {
        ctx.fillStyle = "#F5F7FA";
        ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      }

      // Soft edge-only feathering so text floats cleanly over the frame center
      const topGrad = ctx.createLinearGradient(0, 140, 0, 420);
      topGrad.addColorStop(0, "rgba(247, 249, 245, 0.72)");
      topGrad.addColorStop(1, "rgba(247, 249, 245, 0)");
      ctx.fillStyle = topGrad;
      ctx.fillRect(0, 140, CANVAS_W, 280);

      const bottomGrad = ctx.createLinearGradient(0, CANVAS_H - 360, 0, CANVAS_H - 140);
      bottomGrad.addColorStop(0, "rgba(247, 249, 245, 0)");
      bottomGrad.addColorStop(1, "rgba(247, 249, 245, 0.72)");
      ctx.fillStyle = bottomGrad;
      ctx.fillRect(0, CANVAS_H - 360, CANVAS_W, 220);

      const padX = 112;
      const topY = 196;
      const bottomLimit = CANVAS_H - 196;
      const contentW = CANVAS_W - padX * 2;

      // Crisp text shadow helper
      const setShadow = (blur = 8, color = "rgba(255, 255, 255, 0.9)") => {
        ctx.shadowColor = color;
        ctx.shadowBlur = blur;
        ctx.shadowOffsetX = 0;
        ctx.shadowOffsetY = 1;
      };
      const clearShadow = () => {
        ctx.shadowColor = "transparent";
        ctx.shadowBlur = 0;
        ctx.shadowOffsetX = 0;
        ctx.shadowOffsetY = 0;
      };

      // Header tag pill (compact accent, not a full card)
      const tagText = "DOCWRAPPED · 2026";
      ctx.font = "800 20px system-ui, -apple-system, sans-serif";
      const tagW = ctx.measureText(tagText).width + 34;
      setShadow(6, "rgba(59, 14, 110, 0.18)");
      drawRoundedRect(ctx, padX, topY, tagW, 40, 20);
      ctx.fillStyle = "#174E43";
      ctx.fill();
      clearShadow();

      ctx.fillStyle = "#A8E7C9";
      ctx.fillText(tagText, padX + 17, topY + 27);

      let cursorY = topY + 96;

      if (isAnonymous) {
        // Anonymous: ONLY profession from details
        setShadow(12, "rgba(255, 255, 255, 0.95)");
        ctx.fillStyle = "#181028";
        ctx.font = "900 58px system-ui, -apple-system, sans-serif";
        const profLines = wrapText(ctx, profession, contentW).slice(0, 2);
        for (const line of profLines) {
          ctx.fillText(line, padX, cursorY);
          cursorY += 64;
        }
        clearShadow();
      } else {
        // Non-anonymous: initials, profession, city & state
        setShadow(12, "rgba(255, 255, 255, 0.95)");
        ctx.fillStyle = "#181028";
        ctx.font = "900 68px system-ui, -apple-system, sans-serif";
        ctx.fillText(initials || "MEDIC", padX, cursorY);
        cursorY += 48;

        ctx.fillStyle = "#198754";
        ctx.font = "800 32px system-ui, -apple-system, sans-serif";
        ctx.fillText(profession, padX, cursorY);
        cursorY += 40;

        if (location) {
          ctx.fillStyle = "#3B0E6E";
          ctx.font = "700 25px system-ui, -apple-system, sans-serif";
          ctx.fillText(location, padX, cursorY);
          cursorY += 40;
        }
        clearShadow();
      }

      // Vibrant gradient accent rule
      const ruleGrad = ctx.createLinearGradient(padX, cursorY, padX + contentW, cursorY);
      ruleGrad.addColorStop(0, "#5BE584");
      ruleGrad.addColorStop(0.55, "#7C3AED");
      ruleGrad.addColorStop(1, "rgba(124, 58, 237, 0)");
      ctx.fillStyle = ruleGrad;
      drawRoundedRect(ctx, padX, cursorY, contentW, 5, 3);
      ctx.fill();
      cursorY += 34;

      // All 7 Q&As placed directly on the canvas with thin left-accent bars
      const items = responses.slice(0, 7);
      const count = Math.max(items.length, 1);
      const totalGap = 18 * Math.max(count - 1, 0);
      const slotH = (bottomLimit - cursorY - totalGap) / count;

      const barColors = [
        "#299B79",
        "#7C3AED",
        "#16A34A",
        "#6D28D9",
        "#0D9488",
        "#8B5CF6",
        "#174E43",
      ];

      for (let i = 0; i < items.length; i += 1) {
        const item = items[i];
        const accent = barColors[i % barColors.length];
        const rowTop = cursorY;

        // Subtle left accent stripe
        drawRoundedRect(ctx, padX, rowTop + 4, 6, Math.max(slotH - 8, 24), 3);
        ctx.fillStyle = accent;
        ctx.fill();

        const textX = padX + 24;
        const maxW = contentW - 28;

        // Section + index micro-label
        setShadow(8, "rgba(255, 255, 255, 0.95)");
        ctx.fillStyle = accent;
        ctx.font = "800 17px system-ui, -apple-system, sans-serif";
        const sectionLabel = `${String(i + 1).padStart(2, "0")} · ${(item.sectionTitle || "PROMPT").toUpperCase()}`;
        ctx.fillText(sectionLabel, textX, rowTop + 20);

        // Question
        ctx.fillStyle = "#2D2342";
        ctx.font = "700 22px system-ui, -apple-system, sans-serif";
        const qLines = wrapText(ctx, item.question, maxW).slice(0, 2);
        let y = rowTop + 48;
        for (const line of qLines) {
          ctx.fillText(line, textX, y);
          y += 26;
        }

        // Answer (punchy hero ink)
        ctx.fillStyle = "#112E28";
        ctx.font = "800 29px system-ui, -apple-system, sans-serif";
        const aLines = wrapText(ctx, item.answer || "-", maxW).slice(0, 2);
        y += 6;
        for (const line of aLines) {
          ctx.fillText(line, textX, y);
          y += 33;
        }
        clearShadow();

        // Hairline separator between rows (except last)
        if (i < items.length - 1) {
          ctx.strokeStyle = "rgba(59, 14, 110, 0.12)";
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(textX, rowTop + slotH + 9);
          ctx.lineTo(padX + contentW, rowTop + slotH + 9);
          ctx.stroke();
        }

        cursorY += slotH + 18;
      }

      if (!cancelled) {
        setImageUrl(canvas.toDataURL("image/png"));
        setRendering(false);
      }
    };

    renderCard();
    return () => {
      cancelled = true;
    };
  }, [isAnonymous, profession, initials, location, responses]);

  const handleDownload = () => {
    if (!imageUrl) return;
    const link = document.createElement("a");
    link.href = imageUrl;
    link.download = isAnonymous
      ? "docwrapped-2026-anonymous.png"
      : `docwrapped-2026-${(initials || "medic").toLowerCase()}.png`;
    link.click();
  };

  return (
    <div className="space-y-4">
          {console.log(details)}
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

      <div className="flex items-center justify-end max-w-xl mx-auto">
        <button
          type="button"
          onClick={handleDownload}
          disabled={!imageUrl || rendering}
          className="inline-flex items-center gap-2 rounded-xl bg-[#174E43] px-5 py-3 text-xs font-bold text-white transition hover:bg-[#216B59] disabled:opacity-50 cursor-pointer"
        >
          <FiDownload size={15} />
          Download PNG
        </button>
      </div>
    </div>
  );
}