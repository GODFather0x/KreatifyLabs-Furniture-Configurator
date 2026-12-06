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

/** How each cloth is rendered: tile size in metres, relief depth and how the surface takes light. */
export const CLOTH_SURFACE: Record<ClothKind, { tile: number; relief: number; roughness: number; sheen: number; sheenRoughness: number; clearcoat: number }> = {
  linen: { tile: 0.11, relief: 1.5, roughness: 0.96, sheen: 0.25, sheenRoughness: 0.9, clearcoat: 0 },
  boucle: { tile: 0.17, relief: 1.9, roughness: 1, sheen: 0.55, sheenRoughness: 0.75, clearcoat: 0 },
  wool: { tile: 0.14, relief: 1.1, roughness: 0.9, sheen: 0.9, sheenRoughness: 0.55, clearcoat: 0 },
  leather: { tile: 0.3, relief: 0.9, roughness: 0.5, sheen: 0, sheenRoughness: 1, clearcoat: 0.18 },
};

/**
 * Paints a greyscale height field for one cloth type. It tiles, so the 3D scene can repeat it,
 * and the same field shades the swatches in the page.
 */
export function paintCloth(ctx: CanvasRenderingContext2D, size: number, kind: ClothKind) {
  const next = random(kind.length * 7919);
  ctx.fillStyle = "#7a7a7a";
  ctx.fillRect(0, 0, size, size);
  const wrap = (draw: (dx: number, dy: number) => void) => {
    for (const dx of [-size, 0, size]) for (const dy of [-size, 0, size]) draw(dx, dy);
  };

  if (kind === "linen") {
    const count = 80;
    const step = size / count;
    for (let i = 0; i < count; i += 1) {
      const slub = 0.85 + next() * 0.3;
      for (let j = 0; j < count; j += 1) {
        const over = (i + j) % 2 === 0;
        const shade = (over ? 168 : 84) * (over ? slub : 1) + next() * 26;
        ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
        ctx.fillRect(i * step, j * step, step * (over ? 1 : 0.72), step * (over ? 0.72 : 1));
      }
    }
    return;
  }

  if (kind === "boucle") {
    for (let i = 0; i < 2600; i += 1) {
      const x = next() * size;
      const y = next() * size;
      const r = size * (0.008 + next() * 0.017);
      const shade = 60 + next() * 190;
      const from = next() * 6.3;
      ctx.strokeStyle = `rgb(${shade},${shade},${shade})`;
      ctx.lineWidth = r * 0.62;
      ctx.lineCap = "round";
      wrap((dx, dy) => {
        ctx.beginPath();
        ctx.arc(x + dx, y + dy, r, from, from + 4.4);
        ctx.stroke();
      });
    }
    return;
  }

  if (kind === "wool") {
    for (let i = 0; i < 26000; i += 1) {
      const shade = 92 + next() * 76;
      const angle = next() * 3.14;
      const length = 2 + next() * 5;
      const x = next() * size;
      const y = next() * size;
      ctx.strokeStyle = `rgba(${shade},${shade},${shade},0.7)`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(angle) * length, y + Math.sin(angle) * length);
      ctx.stroke();
    }
    return;
  }

  // Leather: soft pebbles broken by fine creases.
  for (let i = 0; i < 1500; i += 1) {
    const x = next() * size;
    const y = next() * size;
    const r = size * (0.012 + next() * 0.02);
    wrap((dx, dy) => {
      const glow = ctx.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
      glow.addColorStop(0, "rgba(176,176,176,0.55)");
      glow.addColorStop(0.75, "rgba(128,128,128,0.2)");
      glow.addColorStop(1, "rgba(70,70,70,0)");
      ctx.fillStyle = glow;
      ctx.fillRect(x + dx - r, y + dy - r, r * 2, r * 2);
    });
  }
  ctx.strokeStyle = "rgba(48,48,48,0.5)";
  ctx.lineWidth = 1;
  for (let i = 0; i < 240; i += 1) {
    let x = next() * size;
    let y = next() * size;
    let angle = next() * 6.3;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let step = 0; step < 8; step += 1) {
      angle += (next() - 0.5) * 1.2;
      x += Math.cos(angle) * size * 0.012;
      y += Math.sin(angle) * size * 0.012;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
}

/** Turns a height field into a tangent-space normal map with a wrapping Sobel pass. */
export function heightToNormal(source: HTMLCanvasElement, strength: number) {
  const size = source.width;
  const input = source.getContext("2d")?.getImageData(0, 0, size, size).data;
  const out = document.createElement("canvas");
  out.width = out.height = size;
  const ctx = out.getContext("2d");
  if (!input || !ctx) return out;
  const image = ctx.createImageData(size, size);
  const at = (x: number, y: number) => input[(((y + size) % size) * size + ((x + size) % size)) * 4] / 255;
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const dx = (at(x + 1, y - 1) + 2 * at(x + 1, y) + at(x + 1, y + 1) - at(x - 1, y - 1) - 2 * at(x - 1, y) - at(x - 1, y + 1)) * strength;
      const dy = (at(x - 1, y + 1) + 2 * at(x, y + 1) + at(x + 1, y + 1) - at(x - 1, y - 1) - 2 * at(x, y - 1) - at(x + 1, y - 1)) * strength;
      const length = Math.hypot(dx, dy, 1);
      const i = (y * size + x) * 4;
      image.data[i] = (-dx / length) * 127.5 + 127.5;
      image.data[i + 1] = (dy / length) * 127.5 + 127.5;
      image.data[i + 2] = (1 / length) * 127.5 + 127.5;
      image.data[i + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  return out;
}
