"use client";

import { useEffect, useRef } from "react";
import { CLOTHS, CLOTH_KINDS, formatPrice, type ClothId, type ClothKind } from "@/lib/catalog";
import { useConfig } from "@/lib/useConfig";
import { paintCloth } from "./scene/cloth";

function Swatch({ kind, hex }: { kind: ClothKind; hex: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    const tile = document.createElement("canvas");
    tile.width = tile.height = 256;
    const pattern = tile.getContext("2d");
    if (!ctx || !pattern) return;
    paintCloth(pattern, 256, kind);
    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = hex;
    ctx.fillRect(0, 0, 640, 400);
    ctx.globalCompositeOperation = "soft-light";
    for (let x = 0; x < 640; x += 128) {
      for (let y = 0; y < 400; y += 128) ctx.drawImage(tile, x, y, 128, 128);
    }
  }, [hex, kind]);
  return <canvas ref={canvas} width={640} height={400} aria-hidden="true" className="swatch" style={{ background: hex }} />;
}

/** Each cloth at close range, painted from the same pattern the 3D scene uses. A colour button puts it on the sofa. */
export default function ClothList() {
  const [config, update] = useConfig();
  const kinds = Object.keys(CLOTH_KINDS) as ClothKind[];

  const tryOn = (id: ClothId) => {
    update({ cloth: id });
    document.getElementById("build")?.scrollIntoView({ block: "start" });
  };

  return (
    <ul className="cloth-list">
      {kinds.map((kind) => {
        const colours = CLOTHS.filter((cloth) => cloth.kind === kind);
        const lead = colours.find((cloth) => cloth.id === config.cloth) ?? colours[0];
        const info = CLOTH_KINDS[kind];
        return (
          <li key={kind}>
            <Swatch kind={kind} hex={lead.hex} />
            <div>
              <h3 className="display text-3xl">{info.name}</h3>
              <p className="mt-2 text-[var(--muted)]">{info.note}</p>
              <p className="mt-2">
                {info.perSeat === 0 ? "Included in the frame price" : `${formatPrice(info.perSeat)} more for each seat`}, made in about {info.weeks} weeks.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                {colours.map((cloth) => (
                  <button key={cloth.id} type="button" className="try" aria-pressed={config.cloth === cloth.id} onClick={() => tryOn(cloth.id)}>
                    <span className="dot" style={{ background: cloth.hex }} />
                    Try {cloth.name}
                  </button>
                ))}
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
