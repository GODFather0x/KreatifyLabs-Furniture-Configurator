import type { ClothKind } from "@/lib/catalog";

function random(seed: number) {
  let state = seed;
  return () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Paints a greyscale height pattern for one cloth type. The 3D scene uses it as a bump map
 * and the swatches multiply it over the cloth colour, so both show the same surface.
 */
export function paintCloth(ctx: CanvasRenderingContext2D, size: number, kind: ClothKind) {
  const next = random(kind.length * 7919);
  ctx.fillStyle = "#808080";
  ctx.fillRect(0, 0, size, size);

  if (kind === "linen") {
    const step = size / 48;
    for (let i = 0; i < 48; i += 1) {
      for (let j = 0; j < 48; j += 1) {
        const over = (i + j) % 2 === 0;
        const shade = (over ? 150 : 96) + next() * 40;
        ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
        ctx.fillRect(i * step, j * step, step * (over ? 1 : 0.8), step * (over ? 0.8 : 1));
      }
    }
    return;
  }

  if (kind === "boucle") {
    for (let i = 0; i < 1500; i += 1) {
      const x = next() * size;
      const y = next() * size;
      const r = size * (0.012 + next() * 0.022);
      const shade = 70 + next() * 170;
      ctx.strokeStyle = `rgb(${shade},${shade},${shade})`;
      ctx.lineWidth = r * 0.55;
      ctx.beginPath();
      ctx.arc(x, y, r, next() * 6.3, next() * 6.3 + 4);
      ctx.stroke();
    }
    return;
  }

  if (kind === "wool") {
    for (let i = 0; i < 9000; i += 1) {
      const shade = 96 + next() * 70;
      ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
      ctx.fillRect(next() * size, next() * size, 1 + next() * 2.5, 1);
    }
    return;
  }

  for (let i = 0; i < 260; i += 1) {
    const x = next() * size;
    const y = next() * size;
    const r = size * (0.02 + next() * 0.05);
    const glow = ctx.createRadialGradient(x, y, 0, x, y, r);
    const shade = next() > 0.5 ? 150 : 108;
    glow.addColorStop(0, `rgba(${shade},${shade},${shade},0.5)`);
    glow.addColorStop(1, "rgba(128,128,128,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
}

export const CLOTH_SURFACE: Record<ClothKind, { roughness: number; sheen: number; bump: number }> = {
  linen: { roughness: 0.95, sheen: 0.2, bump: 0.5 },
  boucle: { roughness: 1, sheen: 0.4, bump: 1.3 },
  wool: { roughness: 0.9, sheen: 0.6, bump: 0.45 },
  leather: { roughness: 0.42, sheen: 0, bump: 0.25 },
};
