"use client";

import { Suspense, useEffect, useMemo, useRef } from "react";
import { Clone, useGLTF } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { getKit } from "./kit";

export type Mood = "room" | "studio" | "evening";

const LIGHT: Record<Mood, { sky: number; sun: number; sunColour: string; fill: number; lamp: number; glow: number; exposure: number; back: string }> = {
  room: { sky: 0.95, sun: 1.75, sunColour: "#fff6ea", fill: 0.22, lamp: 0, glow: 0, exposure: 1, back: "#d9d6cf" },
  studio: { sky: 0.7, sun: 1.7, sunColour: "#ffffff", fill: 0.3, lamp: 0, glow: 0, exposure: 1, back: "#e9ebe9" },
  evening: { sky: 0.2, sun: 0.2, sunColour: "#8fa0d8", fill: 0.03, lamp: 7, glow: 2.2, exposure: 1.05, back: "#2a2622" },
};

/** Light for the three moods. Values ease to their targets, and frames are requested only while they are still moving. */
export function Lights({ mood, still, lampAt }: { mood: Mood; still: boolean; lampAt: [number, number, number] }) {
  const sky = useRef<THREE.HemisphereLight>(null);
  const sun = useRef<THREE.DirectionalLight>(null);
  const fill = useRef<THREE.DirectionalLight>(null);
  const lamp = useRef<THREE.PointLight>(null);
  const goalColour = useMemo(() => new THREE.Color(), []);
  const backColour = useMemo(() => new THREE.Color(), []);

  useFrame((state, delta) => {
    const goal = LIGHT[mood];
    const ease = still ? 1 : 1 - Math.exp(-5 * Math.min(delta, 0.05));
    let moving = false;
    const move = (light: THREE.Light | null, target: number) => {
      if (!light) return;
      if (Math.abs(light.intensity - target) < 0.004) light.intensity = target;
      else {
        light.intensity += (target - light.intensity) * ease;
        moving = true;
      }
    };
    move(sky.current, goal.sky);
    move(sun.current, goal.sun);
    move(fill.current, goal.fill);
    move(lamp.current, goal.lamp);
    if (sun.current) sun.current.color.lerp(goalColour.set(goal.sunColour), ease);
    if (Math.abs(state.gl.toneMappingExposure - goal.exposure) > 0.004) {
      state.gl.toneMappingExposure += (goal.exposure - state.gl.toneMappingExposure) * ease;
      moving = true;
    }
    if (mood === "studio") {
      state.scene.background = null;
    } else {
      backColour.set(goal.back);
      if (state.scene.background instanceof THREE.Color) state.scene.background.lerp(backColour, ease);
      else state.scene.background = backColour.clone();
    }
    if (moving) state.invalidate();
  });

  return (
    <>
      <hemisphereLight ref={sky} args={["#ffffff", "#b3a48f", 0]} />
      <directionalLight
        ref={sun}
        position={[-3.4, 4.6, 3.6]}
        intensity={0}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
        shadow-radius={6}
        shadow-camera-left={-3.4}
        shadow-camera-right={3.4}
        shadow-camera-top={3.2}
        shadow-camera-bottom={-2.2}
        shadow-camera-near={1}
        shadow-camera-far={14}
      />
      <directionalLight ref={fill} position={[4, 2.2, 2.5]} intensity={0} color="#eef2ff" />
      <pointLight ref={lamp} position={lampAt} intensity={0} color="#ffb568" distance={9} decay={1.6} />
    </>
  );
}

/** The canvas draws only when asked. This asks once, when something that was still loading has arrived. */
export function Redraw() {
  const invalidate = useThree((three) => three.invalidate);
  useEffect(() => invalidate(), [invalidate]);
  return null;
}

/** A side table, a vase and a plant: modelled and scanned assets from Poly Haven (CC0). */
function SideTable({ at }: { at: [number, number, number] }) {
  const table = useGLTF("/assets/props/side_table_01/side_table_01.gltf");
  const vase = useGLTF("/assets/props/ceramic_vase_01/ceramic_vase_01.gltf");
  const plant = useGLTF("/assets/props/potted_plant_04/potted_plant_04.gltf");
  return (
    <group position={at}>
      <Redraw />
      <Clone object={table.scene} castShadow receiveShadow />
      <Clone object={vase.scene} position={[-0.11, 0.548, -0.04]} scale={0.72} castShadow />
      <Clone object={plant.scene} position={[0.13, 0.548, 0.06]} scale={0.95} castShadow />
    </group>
  );
}

/** The setting: an oak floor, two walls, a rug, a lamp, a side table and a picture. The studio keeps only a floor that catches shadow. */
export function Room({ mood, width, deep }: { mood: Mood; width: number; deep: number }) {
  const kit = getKit();
  const half = width / 2;
  const glow = LIGHT[mood].glow;

  if (mood === "studio") {
    return (
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[30, 30]} />
        <shadowMaterial transparent opacity={0.2} />
      </mesh>
    );
  }

  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 2]} receiveShadow>
        <planeGeometry args={[14, 12]} />
        <meshStandardMaterial map={kit.floor} roughness={0.62} />
      </mesh>
      <mesh position={[0, 1.6, -0.86]} receiveShadow>
        <planeGeometry args={[14, 3.2]} />
        <meshStandardMaterial color="#f4f1ea" roughness={0.95} />
      </mesh>
      <mesh position={[0, 0.05, -0.845]}>
        <boxGeometry args={[14, 0.1, 0.02]} />
        <meshStandardMaterial color="#f1eee8" roughness={0.7} />
      </mesh>
      <mesh rotation={[0, Math.PI / 2, 0]} position={[-half - 2.3, 1.6, 2]} receiveShadow>
        <planeGeometry args={[12, 3.2]} />
        <meshStandardMaterial color="#ece9e2" roughness={0.95} />
      </mesh>

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.006, 0.55]} receiveShadow>
        <planeGeometry args={[width + 1.3, deep + 1.5]} />
        <meshStandardMaterial map={kit.rug} roughness={1} />
      </mesh>

      <group position={[0, 1.66, -0.84]}>
        <mesh castShadow>
          <boxGeometry args={[0.86, 1.06, 0.03]} />
          <meshStandardMaterial color="#2a2623" roughness={0.6} />
        </mesh>
        <mesh position={[0, 0, 0.017]}>
          <planeGeometry args={[0.78, 0.98]} />
          <meshStandardMaterial map={kit.art} roughness={0.9} />
        </mesh>
      </group>

      <group position={[-half - 0.5, 0, -0.4]}>
        <mesh position={[0, 0.012, 0]} castShadow>
          <cylinderGeometry args={[0.15, 0.16, 0.024, 40]} />
          <meshStandardMaterial color="#232527" metalness={0.7} roughness={0.4} />
        </mesh>
        <mesh position={[0, 0.72, 0]} castShadow>
          <cylinderGeometry args={[0.011, 0.011, 1.42, 12]} />
          <meshStandardMaterial color="#232527" metalness={0.7} roughness={0.4} />
        </mesh>
        <mesh position={[0, 1.52, 0]}>
          <cylinderGeometry args={[0.17, 0.23, 0.3, 40, 1, true]} />
          <meshStandardMaterial color="#efe6d6" emissive="#ffb568" emissiveIntensity={glow} roughness={0.9} side={THREE.DoubleSide} />
        </mesh>
      </group>

      <Suspense fallback={null}>
        <SideTable at={[half + 0.5, 0, -0.34]} />
      </Suspense>
    </group>
  );
}
