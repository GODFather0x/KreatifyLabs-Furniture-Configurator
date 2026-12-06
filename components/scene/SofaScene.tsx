"use client";

import { useEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Html, Line, OrbitControls, RoundedBox } from "@react-three/drei";
import { gsap } from "gsap";
import * as THREE from "three";
import { ARM_OPTIONS, CLOTH_KINDS, LEG_OPTIONS, SEAT_WIDTH, findCloth, quote, type ClothKind, type Config } from "@/lib/catalog";
import { CLOTH_SURFACE, paintCloth } from "./cloth";

export type View = "angle" | "front" | "side";

interface SceneProps {
  config: Config;
  view: View;
  showSizes: boolean;
  still: boolean;
  onReady: () => void;
}

const SEAT = SEAT_WIDTH / 100;
/** Texture tiles per metre of cloth. */
const WEAVE = 1.7;
const TARGET = new THREE.Vector3(0, 0.36, 0.1);
const VIEWS: Record<View, { azimuth: number; polar: number }> = {
  angle: { azimuth: 0.6, polar: 1.2 },
  front: { azimuth: 0, polar: 1.36 },
  side: { azimuth: 1.35, polar: 1.3 },
};

type Triple = [number, number, number];

/** Moves its children towards a position with an exponential ease. New parts settle in from above. */
function Settle({ at, still, children }: { at: Triple; still: boolean; children: ReactNode }) {
  const group = useRef<THREE.Group>(null);
  const placed = useRef(false);

  useFrame((state, delta) => {
    const node = group.current;
    if (!node) return;
    if (!placed.current) {
      placed.current = true;
      node.position.set(at[0], at[1] + (still ? 0 : 0.28), at[2]);
    }
    const ease = still ? 1 : 1 - Math.exp(-10 * Math.min(delta, 0.05));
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

  return <group ref={group}>{children}</group>;
}

/**
 * A rounded upholstered block. Its texture coordinates are rewritten from its real size,
 * so the weave keeps one scale on every part however long or thin the part is.
 */
function Block({ size, radius, at, tilt = 0, material }: { size: Triple; radius: number; at?: Triple; tilt?: number; material: THREE.Material }) {
  const mesh = useRef<THREE.Mesh>(null);
  const [x, y, z] = size;

  useEffect(() => {
    const geometry = mesh.current?.geometry;
    if (!geometry) return;
    const position = geometry.getAttribute("position");
    const normal = geometry.getAttribute("normal");
    const uv = geometry.getAttribute("uv");
    for (let i = 0; i < position.count; i += 1) {
      const nx = Math.abs(normal.getX(i));
      const ny = Math.abs(normal.getY(i));
      const nz = Math.abs(normal.getZ(i));
      if (nx >= ny && nx >= nz) uv.setXY(i, position.getZ(i) * WEAVE, position.getY(i) * WEAVE);
      else if (ny >= nz) uv.setXY(i, position.getX(i) * WEAVE, position.getZ(i) * WEAVE);
      else uv.setXY(i, position.getX(i) * WEAVE, position.getY(i) * WEAVE);
    }
    uv.needsUpdate = true;
  }, [x, y, z, radius]);

  return <RoundedBox ref={mesh} args={size} radius={radius} smoothness={4} position={at} rotation={[tilt, 0, 0]} material={material} />;
}

function useClothMaterial(config: Config, still: boolean) {
  const cloth = findCloth(config.cloth);

  const bumps = useMemo(() => {
    const make = (kind: ClothKind) => {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 256;
      const ctx = canvas.getContext("2d");
      if (ctx) paintCloth(ctx, 256, kind);
      const texture = new THREE.CanvasTexture(canvas);
      texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
      return texture;
    };
    return { linen: make("linen"), boucle: make("boucle"), wool: make("wool"), leather: make("leather") };
  }, []);

  const material = useMemo(
    () => new THREE.MeshPhysicalMaterial({ color: "#cdbfa5", sheenColor: "#8c8c8c", sheenRoughness: 0.7, bumpMap: bumps.boucle }),
    [bumps],
  );
  const goal = useMemo(() => new THREE.Color(), []);

  useEffect(
    () => () => {
      material.dispose();
      Object.values(bumps).forEach((texture) => texture.dispose());
    },
    [bumps, material],
  );

  useFrame((state, delta) => {
    goal.set(cloth.hex);
    if (material.color.equals(goal)) return;
    const gap = Math.abs(material.color.r - goal.r) + Math.abs(material.color.g - goal.g) + Math.abs(material.color.b - goal.b);
    if (still || gap < 0.004) material.color.copy(goal);
    else material.color.lerp(goal, 1 - Math.exp(-7 * Math.min(delta, 0.05)));
    state.invalidate();
  });

  const surface = CLOTH_SURFACE[cloth.kind];
  const settings = { bumpMap: bumps[cloth.kind], bumpScale: surface.bump, roughness: surface.roughness, sheen: surface.sheen };
  return [material, settings] as const;
}

function useGroundShadow() {
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 128;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      const fade = ctx.createRadialGradient(64, 64, 6, 64, 64, 64);
      fade.addColorStop(0, "rgba(0,0,0,0.62)");
      fade.addColorStop(0.55, "rgba(0,0,0,0.28)");
      fade.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = fade;
      ctx.fillRect(0, 0, 128, 128);
    }
    return new THREE.CanvasTexture(canvas);
  }, []);
  useEffect(() => () => texture.dispose(), [texture]);
  return texture;
}

function Sofa({ config, still }: { config: Config; still: boolean }) {
  const [cloth, surface] = useClothMaterial(config, still);
  const shadow = useGroundShadow();
  const invalidate = useThree((three) => three.invalidate);
  useEffect(() => invalidate(), [config, invalidate]);
  const legs = LEG_OPTIONS[config.legs];
  const steel = config.legs === "steel";

  const arm = ARM_OPTIONS[config.arms].width / 100;
  const inner = config.seats * SEAT;
  const width = inner + arm * 2;
  const chaiseIndex = config.chaise === "none" ? -1 : config.chaise === "left" ? 0 : config.seats - 1;
  const seatX = (index: number) => -inner / 2 + SEAT / 2 + index * SEAT;

  const feet: { key: string; at: Triple }[] = [];
  const edge = width / 2 - 0.09;
  for (const [name, x] of [["l", -edge], ["r", edge], ...(config.seats === 4 ? [["c", 0] as const] : [])] as const) {
    feet.push({ key: `${name}-back`, at: [x, 0.065, -0.38] }, { key: `${name}-front`, at: [x, 0.065, 0.38] });
  }
  if (chaiseIndex >= 0) {
    feet.push({ key: "chaise-a", at: [seatX(chaiseIndex) - 0.29, 0.065, 1] }, { key: "chaise-b", at: [seatX(chaiseIndex) + 0.29, 0.065, 1] });
  }

  return (
    <group>
      <primitive object={cloth} attach="userData-cloth" {...surface} />
      <Block size={[width, 0.14, 0.96]} radius={0.035} at={[0, 0.2, 0]} material={cloth} />
      <Block size={[width, 0.5, 0.11]} radius={0.04} at={[0, 0.5, -0.425]} material={cloth} />

      {[-1, 1].map((side) => (
        <Settle key={side} still={still} at={[side * (width / 2 - arm / 2), 0.43, 0]}>
          <Block size={[arm, 0.34, 0.96]} radius={Math.min(0.05, arm / 2.4)} material={cloth} />
        </Settle>
      ))}

      {Array.from({ length: config.seats }, (_, index) => {
        const long = index === chaiseIndex;
        return (
          <Settle key={index} still={still} at={[seatX(index), 0, 0]}>
            <Block size={[SEAT - 0.015, 0.2, long ? 1.36 : 0.74]} radius={0.06} at={[0, 0.37, long ? 0.42 : 0.11]} material={cloth} />
            <Block size={[SEAT - 0.03, 0.42, 0.2]} radius={0.07} at={[0, 0.67, -0.27]} tilt={-0.14} material={cloth} />
            {long && <Block size={[SEAT, 0.14, 0.64]} radius={0.035} at={[0, 0.2, 0.78]} material={cloth} />}
          </Settle>
        );
      })}

      {feet.map((foot) => (
        <Settle key={foot.key} still={still} at={foot.at}>
          <mesh>
            {steel ? <boxGeometry args={[0.035, 0.13, 0.035]} /> : <cylinderGeometry args={[0.03, 0.019, 0.13, 20]} />}
            <meshStandardMaterial color={legs.hex} metalness={steel ? 0.7 : 0} roughness={steel ? 0.38 : 0.62} />
          </mesh>
        </Settle>
      ))}

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, chaiseIndex >= 0 ? 0.25 : 0]} scale={[width + 1, chaiseIndex >= 0 ? 2.5 : 1.9, 1]}>
        <planeGeometry />
        <meshBasicMaterial map={shadow} transparent depthWrite={false} opacity={0.55} />
      </mesh>
    </group>
  );
}

function Sizes({ config }: { config: Config }) {
  const size = quote(config);
  const half = size.width / 200;
  const front = size.depth / 100 - 0.48 + 0.16;
  const sideX = half + 0.16;
  const label = "pointer-events-none whitespace-nowrap rounded-full bg-[var(--ink)] px-3 py-1 text-sm font-medium text-[var(--paper)]";
  return (
    <group>
      <Line points={[[-half, 0.01, front], [half, 0.01, front]]} color="#e4461b" lineWidth={2} />
      <Line points={[[-half, 0.01, front - 0.06], [-half, 0.01, front + 0.06]]} color="#e4461b" lineWidth={2} />
      <Line points={[[half, 0.01, front - 0.06], [half, 0.01, front + 0.06]]} color="#e4461b" lineWidth={2} />
      <Html center position={[0, 0.01, front]}>
        <span className={label}>{size.width} cm wide</span>
      </Html>
      <Line points={[[sideX, 0.01, -0.48], [sideX, 0.01, front - 0.16]]} color="#e4461b" lineWidth={2} />
      <Html center position={[sideX, 0.01, (front - 0.64) / 2]}>
        <span className={label}>{size.depth} cm deep</span>
      </Html>
    </group>
  );
}

/** Frames the sofa for the chosen view and width. A drag takes over; the next view button eases back from wherever the camera is. */
function Rig({ config, view, still, roomy }: { config: Config; view: View; still: boolean; roomy: boolean }) {
  const camera = useThree((three) => three.camera);
  const aspect = useThree((three) => three.size.width / three.size.height);
  const invalidate = useThree((three) => three.invalidate);
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null);
  const framed = useRef(false);
  const size = quote(config);

  useEffect(() => {
    const base = view === "side" ? size.depth / 100 + 1 : view === "front" ? size.width / 100 + 0.5 : size.width / 100 + 1.15;
    const span = base + (roomy ? 0.9 : 0);
    const vertical = THREE.MathUtils.degToRad((camera as THREE.PerspectiveCamera).fov);
    const horizontal = 2 * Math.atan(Math.tan(vertical / 2) * aspect);
    const distance = Math.max(span / 2 / Math.tan(horizontal / 2), 1.05 / Math.tan(vertical / 2));

    const offset = camera.position.clone().sub(TARGET);
    const from = new THREE.Spherical().setFromVector3(offset);
    const state = { radius: from.radius, polar: from.phi, azimuth: from.theta };
    const apply = () => {
      camera.position.setFromSphericalCoords(state.radius, state.polar, state.azimuth).add(TARGET);
      camera.lookAt(TARGET);
      controls.current?.update();
      invalidate();
    };
    const tween = gsap.to(state, {
      radius: distance,
      polar: VIEWS[view].polar,
      azimuth: VIEWS[view].azimuth,
      duration: still || !framed.current ? 0 : 1.1,
      ease: "power3.inOut",
      onUpdate: apply,
    });
    framed.current = true;
    return () => {
      tween.kill();
    };
  }, [aspect, camera, invalidate, roomy, size.depth, size.width, still, view]);

  return (
    <OrbitControls
      ref={controls}
      makeDefault
      target={TARGET}
      enablePan={false}
      enableZoom={false}
      enableDamping={false}
      minPolarAngle={0.5}
      maxPolarAngle={1.5}
    />
  );
}

export default function SofaScene({ config, view, showSizes, still, onReady }: SceneProps) {
  // The first paint is one frame with everything in place. Parts only travel after that.
  const [opened, setOpened] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setOpened(true));
    return () => cancelAnimationFrame(id);
  }, []);
  const calm = still || !opened;
  const kind = CLOTH_KINDS[findCloth(config.cloth).kind].name;
  return (
    <Canvas
      flat
      frameloop="demand"
      dpr={[1, 1.75]}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      camera={{ fov: 30, near: 0.1, far: 40, position: [3.4, 2.1, 4.6] }}
      onCreated={onReady}
      role="img"
      aria-label={`The Sill sofa with ${config.seats} seats in ${kind}. Drag to turn it.`}
    >
      <hemisphereLight args={["#ffffff", "#8a8780", 1.5]} />
      <directionalLight position={[3, 5, 4]} intensity={1.9} />
      <directionalLight position={[-4, 2.5, -2]} intensity={0.6} />
      <Sofa config={config} still={calm} />
      {showSizes && <Sizes config={config} />}
      <Rig config={config} view={view} still={calm} roomy={showSizes} />
    </Canvas>
  );
}
