"use client";

import dynamic from "next/dynamic";
import { useEffect, useState, useSyncExternalStore } from "react";
import type { Config } from "@/lib/catalog";
import Poster from "./Poster";
import type { View } from "./scene/SofaScene";

const SofaScene = dynamic(() => import("./scene/SofaScene"), { ssr: false });

const VIEWS: { id: View; label: string }[] = [
  { id: "angle", label: "Angle" },
  { id: "front", label: "Front" },
  { id: "side", label: "Side" },
];

const WAKE_EVENTS = ["pointermove", "pointerdown", "touchstart", "keydown", "scroll"] as const;

function subscribeMotion(onChange: () => void) {
  const query = window.matchMedia("(prefers-reduced-motion: reduce)");
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function canRender3d() {
  const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
  if (saveData) return false;
  try {
    return Boolean(document.createElement("canvas").getContext("webgl2"));
  } catch {
    return false;
  }
}

/**
 * The stage owns the choice between the drawing and the 3D scene. The drawing follows the build from the first paint.
 * The scene (three.js and its shaders) loads on the first pointer move, touch, key press or scroll.
 */
export default function Stage({ config }: { config: Config }) {
  const [mode, setMode] = useState<"poster" | "loading" | "live">("poster");
  const [view, setView] = useState<View>("angle");
  const [showSizes, setShowSizes] = useState(false);
  const still = useSyncExternalStore(
    subscribeMotion,
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    () => false,
  );

  useEffect(() => {
    const wake = () => {
      WAKE_EVENTS.forEach((name) => window.removeEventListener(name, wake));
      if (canRender3d()) setMode("loading");
    };
    WAKE_EVENTS.forEach((name) => window.addEventListener(name, wake, { passive: true }));
    return () => WAKE_EVENTS.forEach((name) => window.removeEventListener(name, wake));
  }, []);

  const live = mode === "live";

  return (
    <div className="stage" data-live={live}>
      <div className="stage-poster" aria-hidden={live}>
        <Poster config={config} />
      </div>
      {mode !== "poster" && (
        <div className="stage-scene">
          <SofaScene config={config} view={view} showSizes={showSizes} still={still} onReady={() => setMode("live")} />
        </div>
      )}
      {live && (
        <div className="stage-tools">
          <div role="group" aria-label="Camera view" className="segmented">
            {VIEWS.map((item) => (
              <button key={item.id} type="button" aria-pressed={view === item.id} onClick={() => setView(item.id)}>
                {item.label}
              </button>
            ))}
          </div>
          <button type="button" className="tool" aria-pressed={showSizes} onClick={() => setShowSizes((on) => !on)}>
            Sizes
          </button>
        </div>
      )}
      <p className="stage-hint">{live ? "Drag to turn the sofa" : "Front view, drawn to scale"}</p>
    </div>
  );
}
