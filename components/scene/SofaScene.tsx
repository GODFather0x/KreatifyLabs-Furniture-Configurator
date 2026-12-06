"use client";

import { Suspense, useEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Html, Lightformer, Line, OrbitControls } from "@react-three/drei";
import { gsap } from "gsap";
import * as THREE from "three";
import { ARM_OPTIONS, CLOTH_KINDS, LEG_OPTIONS, SEAT_WIDTH, accentFor, findCloth, quote, type Config } from "@/lib/catalog";
import { cushionGeometry, pillowGeometry, pipingGeometry, steelLegGeometry, woodLegGeometry } from "./geometry";
import { dressCloth, getKit, loadScan, surfaceCloth } from "./kit";
import { Lights, Redraw, Room, type Mood } from "./Room";

export type View = "angle" | "front" | "side" | "detail";
export type { Mood };

interface SceneProps {
  config: Config;
  view: View;
  mood: Mood;
  showSizes: boolean;
  still: boolean;
  onReady: () => void;
  onChange: (patch: Partial<Config>) => void;
}

const SEAT = SEAT_WIDTH / 100;
const MEASURE = "#e4461b";
type Triple = [number, number, number];

/** Moves its children towards a position with an exponential ease. New parts settle in from above. */
function Settle({ at, still, turn, children }: { at: Triple; still: boolean; turn?: Triple; children: ReactNode }) {
  const group = useRef<THREE.Group>(null);
  const placed = useRef(false);

  useFrame((state, delta) => {
    const node = group.current;
    if (!node) return;
    if (!placed.current) {
      placed.current = true;
      node.position.set(at[0], at[1] + (still ? 0 : 0.32), at[2]);
    }
    const ease = still ? 1 : 1 - Math.exp(-9 * Math.min(delta, 0.05));
    const dx = at[0] - node.position.x;
    const dy = at[1] - node.position.y;
    const dz = at[2] - node.position.z;
    if (Math.abs(dx) + Math.abs(dy) + Math.abs(dz) < 0.0004) {
      node.position.set(at[0], at[1], at[2]);
      return;
    }
    node.position.set(node.position.x + dx * ease, node.position.y + dy * ease, node.position.z + dz * ease);
    state.invalidate();
  });

  return (
    <group ref={group} rotation={turn}>
      {children}
    </group>
  );
}

/** Keeps the shared cloth materials in step with the build. A new cloth sweeps across the sofa from left to right. */
function useCloth(config: Config, width: number, still: boolean) {
  const invalidate = useThree((three) => three.invalidate);
  const cloth = findCloth(config.cloth);
  const accent = accentFor(config.cloth);

  useEffect(() => {
    const edge = dressCloth(cloth.kind, cloth.hex, { contrast: accent.contrast, calm: accent.calm }, -width / 2 - 0.4);
    const tween = gsap.to(edge, { value: width / 2 + 0.4, duration: still ? 0 : 0.95, ease: "power2.inOut", onUpdate: invalidate });
    const refresh = () => {
      surfaceCloth(cloth.kind);
      invalidate();
    };
    for (const kind of [cloth.kind, "linen", "wool"] as const) loadScan(kind, refresh);
    invalidate();
    return () => {
      tween.kill();
      edge.value = 99;
    };
  }, [accent.calm, accent.contrast, cloth.hex, cloth.kind, invalidate, still, width]);

  return getKit();
}

function Sofa({ config, still }: { config: Config; still: boolean }) {
  const invalidate = useThree((three) => three.invalidate);
  useEffect(() => invalidate(), [config, invalidate]);

  const legs = LEG_OPTIONS[config.legs];
  const steel = config.legs === "steel";
  const arm = ARM_OPTIONS[config.arms].width / 100;
  const inner = config.seats * SEAT;
  const width = inner + arm * 2;
  const chaiseIndex = config.chaise === "none" ? -1 : config.chaise === "left" ? 0 : config.seats - 1;
  const seatX = (index: number) => -inner / 2 + SEAT / 2 + index * SEAT;
  const kit = useCloth(config, width, still);

  const parts = useMemo(
    () => ({
      base: cushionGeometry(width, 0.13, 0.95, 0.03, { front: 0.004 }, 0.5),
      rail: cushionGeometry(width, 0.52, 0.13, 0.05, { back: 0.006, top: 0.006 }, 0.42),
      arm: cushionGeometry(arm, 0.37, 0.95, Math.min(0.06, arm / 2.2), { top: 0.012, side: 0.006, front: 0.008 }, 0.4),
      seat: cushionGeometry(SEAT - 0.012, 0.19, 0.75, 0.06, { top: 0.034, front: 0.014, side: 0.003 }, 0.5),
      long: cushionGeometry(SEAT - 0.012, 0.19, 1.37, 0.06, { top: 0.03, front: 0.014, side: 0.003 }, 0.5),
      back: cushionGeometry(SEAT - 0.03, 0.45, 0.2, 0.08, { front: 0.045, back: 0.012, top: 0.02, side: 0.004 }, 0.46),
      foot: cushionGeometry(SEAT, 0.13, 0.64, 0.03, { front: 0.004 }, 0.5),
      seatPipe: pipingGeometry(SEAT - 0.02, 0.742, 0.05),
      longPipe: pipingGeometry(SEAT - 0.02, 1.362, 0.05),
      pillow: pillowGeometry(0.44, 0.2),
      wood: woodLegGeometry(0.135),
      steel: steelLegGeometry(0.135),
    }),
    [arm, width],
  );
  useEffect(() => () => Object.values(parts).forEach((geometry) => geometry.dispose()), [parts]);

  const feet: { key: string; at: Triple; lean: Triple }[] = [];
  const edge = width / 2 - 0.085;
  for (const [name, x] of [["l", -edge], ["r", edge], ...(config.seats === 4 ? [["c", 0] as const] : [])] as const) {
    const out = steel ? 0 : Math.sign(x) * 0.09;
    feet.push({ key: `${name}-back`, at: [x, 0.0675, -0.38], lean: [-0.07, 0, -out] }, { key: `${name}-front`, at: [x, 0.0675, 0.38], lean: [0.07, 0, -out] });
  }
  if (chaiseIndex >= 0) {
    feet.push(
      { key: "chaise-a", at: [seatX(chaiseIndex) - 0.3, 0.0675, 1.0], lean: [steel ? 0 : 0.07, 0, steel ? 0 : 0.09] },
      { key: "chaise-b", at: [seatX(chaiseIndex) + 0.3, 0.0675, 1.0], lean: [steel ? 0 : 0.07, 0, steel ? 0 : -0.09] },
    );
  }

  const last = config.seats - 1;
  return (
    <group>
      <mesh geometry={parts.base} material={kit.cloth} position={[0, 0.2, 0]} castShadow receiveShadow />
      <mesh geometry={parts.rail} material={kit.cloth} position={[0, 0.51, -0.415]} castShadow receiveShadow />

      {[-1, 1].map((side) => (
        <Settle key={side} still={still} at={[side * (width / 2 - arm / 2), 0.44, 0]}>
          <mesh geometry={parts.arm} material={kit.cloth} castShadow receiveShadow />
        </Settle>
      ))}

      {Array.from({ length: config.seats }, (_, index) => {
        const long = index === chaiseIndex;
        return (
          <Settle key={index} still={still} at={[seatX(index), 0, 0]}>
            <mesh geometry={long ? parts.long : parts.seat} material={kit.cloth} position={[0, 0.372, long ? 0.42 : 0.11]} castShadow receiveShadow />
            <mesh geometry={long ? parts.longPipe : parts.seatPipe} material={kit.cloth} position={[0, 0.448, long ? 0.42 : 0.11]} castShadow />
            <mesh geometry={parts.back} material={kit.cloth} position={[0, 0.685, -0.25]} rotation={[-0.17, 0, 0]} castShadow receiveShadow />
            {long && <mesh geometry={parts.foot} material={kit.cloth} position={[0, 0.2, 0.78]} castShadow receiveShadow />}
          </Settle>
        );
      })}

      {config.scatter === "pair" && (
        <>
          <Settle still={still} at={[seatX(0) - 0.1, 0.64, -0.04]} turn={[-0.42 + Math.PI / 2, 0.22, 0.06]}>
            <mesh geometry={parts.pillow} material={kit.contrast} castShadow receiveShadow />
          </Settle>
          <Settle still={still} at={[seatX(last) + 0.07, 0.635, -0.02]} turn={[-0.5 + Math.PI / 2, -0.3, -0.08]}>
            <mesh geometry={parts.pillow} material={kit.calm} castShadow receiveShadow />
          </Settle>
        </>
      )}

      {feet.map((foot) => (
        <Settle key={foot.key} still={still} at={foot.at} turn={foot.lean}>
          <mesh geometry={steel ? parts.steel : parts.wood} castShadow>
            <meshStandardMaterial color={legs.hex} metalness={steel ? 0.85 : 0} roughness={steel ? 0.32 : 0.5} />
          </mesh>
        </Settle>
      ))}

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, chaiseIndex >= 0 ? 0.22 : 0]} scale={[width + 0.5, chaiseIndex >= 0 ? 2.1 : 1.45, 1]}>
        <planeGeometry />
        <meshBasicMaterial map={kit.blob} transparent depthWrite={false} opacity={0.5} />
      </mesh>
    </group>
  );
}

function Sizes({ config }: { config: Config }) {
  const size = quote(config);
  const half = size.width / 200;
  const front = size.depth / 100 - 0.48 + 0.2;
  const sideX = half + 0.2;
  const label = "tag";
  return (
    <group>
      <Line points={[[-half, 0.02, front], [half, 0.02, front]]} color={MEASURE} lineWidth={2} />
      <Line points={[[-half, 0.02, front - 0.06], [-half, 0.02, front + 0.06]]} color={MEASURE} lineWidth={2} />
      <Line points={[[half, 0.02, front - 0.06], [half, 0.02, front + 0.06]]} color={MEASURE} lineWidth={2} />
      <Html center position={[0, 0.02, front]} zIndexRange={[8, 0]}>
        <span className={label}>{size.width} cm wide</span>
      </Html>
      <Line points={[[sideX, 0.02, -0.48], [sideX, 0.02, front - 0.2]]} color={MEASURE} lineWidth={2} />
      <Html center position={[sideX, 0.02, (front - 0.68) / 2]} zIndexRange={[8, 0]}>
        <span className={label}>{size.depth} cm deep</span>
      </Html>
    </group>
  );
}

/** Controls that sit on the sofa itself: grow or shrink it at the right end, and add a chaise at either front corner. */
function Handles({ config, onChange }: { config: Config; onChange: (patch: Partial<Config>) => void }) {
  const arm = ARM_OPTIONS[config.arms].width / 100;
  const inner = config.seats * SEAT;
  const right = inner / 2 + arm + 0.26;
  const seatX = (index: number) => -inner / 2 + SEAT / 2 + index * SEAT;
  const seats = config.seats;
  return (
    <>
      <Html center position={[right, 0.5, 0.1]} zIndexRange={[6, 0]}>
        <div className="handle-stack">
          {seats < 4 && (
            <button type="button" className="handle" aria-label="Add a seat" onClick={() => onChange({ seats: (seats + 1) as Config["seats"] })}>
              +
            </button>
          )}
          {seats > 2 && (
            <button type="button" className="handle" aria-label="Remove a seat" onClick={() => onChange({ seats: (seats - 1) as Config["seats"] })}>
              −
            </button>
          )}
        </div>
      </Html>
      {(["left", "right"] as const).map((side) => {
        const on = config.chaise === side;
        return (
          <Html key={side} center position={[seatX(side === "left" ? 0 : seats - 1), 0.06, on ? 1.32 : 0.74]} zIndexRange={[6, 0]}>
            <button type="button" className="handle" aria-label={on ? "Remove the chaise" : `Add a chaise on the ${side}`} title={on ? "Remove the chaise" : "Add a chaise here"} onClick={() => onChange({ chaise: on ? "none" : side })}>
              {on ? "−" : "+"}
            </button>
          </Html>
        );
      })}
    </>
  );
}

const VIEWS: Record<Exclude<View, "detail">, { azimuth: number; polar: number }> = {
  angle: { azimuth: 0.58, polar: 1.2 },
  front: { azimuth: 0, polar: 1.4 },
  side: { azimuth: 1.32, polar: 1.3 },
};

/** Frames the sofa for the chosen view and width. A drag takes over; the next view button eases back from wherever the camera is. */
function Rig({ config, view, still, roomy, wide: airy }: { config: Config; view: View; still: boolean; roomy: boolean; wide: boolean }) {
  const camera = useThree((three) => three.camera);
  const aspect = useThree((three) => three.size.width / three.size.height);
  const invalidate = useThree((three) => three.invalidate);
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null);
  const framed = useRef(false);
  const aim = useRef(new THREE.Vector3(0, 0.42, 0.1));
  const size = quote(config);
  const firstSeat = -(config.seats * SEAT) / 2 + SEAT / 2;

  useEffect(() => {
    const vertical = THREE.MathUtils.degToRad((camera as THREE.PerspectiveCamera).fov);
    const horizontal = 2 * Math.atan(Math.tan(vertical / 2) * aspect);
    const wide = size.width / 100;
    const deep = size.depth / 100;
    const margin = airy && aspect > 1 ? 1.5 : 0.7;
    const base = view === "side" ? deep + margin : view === "front" ? wide + margin * 1.4 : wide * 0.92 + deep * 0.5 + margin * 1.2;
    const span = base + (roomy ? 0.9 : 0);
    const goal =
      view === "detail"
        ? { radius: 1.15, polar: 0.98, azimuth: 0.55, x: firstSeat + SEAT, y: 0.47, z: 0.3 }
        : { radius: Math.max(span / 2 / Math.tan(horizontal / 2), 1.15 / Math.tan(vertical / 2)), polar: VIEWS[view].polar, azimuth: VIEWS[view].azimuth, x: 0, y: 0.42, z: deep > 1 ? 0.3 : 0.1 };

    const from = new THREE.Spherical().setFromVector3(camera.position.clone().sub(aim.current));
    const state = { radius: from.radius, polar: from.phi, azimuth: from.theta, x: aim.current.x, y: aim.current.y, z: aim.current.z };
    const opening = !framed.current;
    if (opening && !still) Object.assign(state, { radius: goal.radius * 1.22, polar: goal.polar - 0.1, azimuth: goal.azimuth + 0.42, x: goal.x, y: goal.y, z: goal.z });
    const apply = () => {
      aim.current.set(state.x, state.y, state.z);
      camera.position.setFromSphericalCoords(state.radius, state.polar, state.azimuth).add(aim.current);
      camera.lookAt(aim.current);
      if (controls.current) {
        controls.current.target.copy(aim.current);
        controls.current.update();
      }
      invalidate();
    };
    apply();
    const tween = gsap.to(state, { ...goal, duration: still ? 0 : opening ? 2 : 1.2, ease: opening ? "power3.out" : "power3.inOut", onUpdate: apply });
    framed.current = true;
    return () => {
      tween.kill();
    };
  }, [airy, aspect, camera, firstSeat, invalidate, roomy, size.depth, size.width, still, view]);

  return <OrbitControls ref={controls} makeDefault enablePan={false} enableZoom={false} enableDamping dampingFactor={0.08} rotateSpeed={0.7} minPolarAngle={0.45} maxPolarAngle={1.5} />;
}

export default function SofaScene({ config, view, mood, showSizes, still, onReady, onChange }: SceneProps) {
  // The first paint is one frame with everything in place. Parts only travel after that.
  const [opened, setOpened] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setOpened(true));
    return () => cancelAnimationFrame(id);
  }, []);
  const calm = still || !opened;
  const kind = CLOTH_KINDS[findCloth(config.cloth).kind].name;
  const size = quote(config);
  const half = size.width / 200;

  return (
    <Canvas
      shadows
      frameloop="demand"
      dpr={[1, 2]}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance", toneMapping: THREE.NeutralToneMapping }}
      camera={{ fov: 28, near: 0.1, far: 60, position: [3.4, 2.1, 4.6] }}
      onCreated={onReady}
      role="img"
      aria-label={`The Sill sofa with ${config.seats} seats in ${kind}. Drag to turn it.`}
    >
      <Lights mood={mood} still={calm} lampAt={[-half - 0.5, 1.5, -0.4]} />
      <Suspense
        fallback={
          <Environment resolution={128} environmentIntensity={mood === "evening" ? 0.1 : mood === "studio" ? 0.5 : 0.42}>
            <Lightformer form="rect" intensity={3.2} color="#fff6ea" position={[-5, 3, 2]} rotation={[0, Math.PI / 2, 0]} scale={[7, 5, 1]} />
            <Lightformer form="rect" intensity={1.4} position={[0, 5.5, 1]} rotation={[-Math.PI / 2, 0, 0]} scale={[10, 8, 1]} />
            <Lightformer form="rect" intensity={0.5} color="#dfe8ff" position={[5, 2, 3]} rotation={[0, -Math.PI / 2, 0]} scale={[6, 4, 1]} />
            <Lightformer form="rect" intensity={0.35} color="#c9a57c" position={[0, -3, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[12, 12, 1]} />
          </Environment>
        }
      >
        <Environment files="/assets/hdri/studio_small_09_1k.hdr" environmentRotation={[0, 0.6, 0]} environmentIntensity={mood === "evening" ? 0.08 : mood === "studio" ? 0.5 : 0.4} />
        <Redraw />
      </Suspense>
      <Room mood={mood} width={size.width / 100} deep={size.depth / 100} />
      <Sofa config={config} still={calm} />
      {showSizes && <Sizes config={config} />}
      {!showSizes && view !== "detail" && opened && <Handles config={config} onChange={onChange} />}
      <Rig config={config} view={view} still={calm} roomy={showSizes} wide={mood !== "studio"} />
    </Canvas>
  );
}
