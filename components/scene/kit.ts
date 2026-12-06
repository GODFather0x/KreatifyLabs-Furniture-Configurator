import * as THREE from "three";
import type { ClothKind } from "@/lib/catalog";
import { CLOTH_SURFACE, heightToNormal, paintCloth } from "./cloth";

/**
 * Textures and materials that live for the life of the page. They are created once, on the client,
 * the first time the scene renders, and are changed in place by the scene's animations.
 */
export interface Kit {
  normals: Record<ClothKind, THREE.CanvasTexture>;
  cloth: THREE.MeshPhysicalMaterial;
  wipe: { uFrom: { value: THREE.Color }; uTo: { value: THREE.Color }; uEdge: { value: number } };
  contrast: THREE.MeshPhysicalMaterial;
  calm: THREE.MeshPhysicalMaterial;
  floor: THREE.CanvasTexture;
  rug: THREE.CanvasTexture;
  art: THREE.CanvasTexture;
  blob: THREE.CanvasTexture;
}

let kit: Kit | null = null;

function canvasOf(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return [canvas, canvas.getContext("2d") as CanvasRenderingContext2D] as const;
}

function normalFor(kind: ClothKind) {
  const [canvas, ctx] = canvasOf(512, 512);
  paintCloth(ctx, 512, kind);
  const texture = new THREE.CanvasTexture(heightToNormal(canvas, CLOTH_SURFACE[kind].relief));
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.setScalar(1 / CLOTH_SURFACE[kind].tile);
  texture.anisotropy = 8;
  return texture;
}

function clothMaterial(normalMap: THREE.Texture) {
  return new THREE.MeshPhysicalMaterial({ color: "#ffffff", vertexColors: true, normalMap, roughness: 1, sheen: 0.5, sheenRoughness: 0.75 });
}

function floorTexture() {
  const [canvas, ctx] = canvasOf(1024, 1024);
  let seed = 11;
  const next = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const rows = 8;
  const plank = 1024 / rows;
  for (let row = 0; row < rows; row += 1) {
    let x = -next() * 500;
    while (x < 1024) {
      const length = 380 + next() * 420;
      const tone = 0.9 + next() * 0.2;
      ctx.fillStyle = `rgb(${172 * tone},${148 * tone},${120 * tone})`;
      ctx.fillRect(x, row * plank, length, plank);
      for (let grain = 0; grain < 26; grain += 1) {
        const y = row * plank + next() * plank;
        ctx.strokeStyle = `rgba(${96 + next() * 40},${66 + next() * 30},${36 + next() * 20},${0.05 + next() * 0.1})`;
        ctx.lineWidth = 0.6 + next() * 1.4;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.bezierCurveTo(x + length * 0.3, y + (next() - 0.5) * 7, x + length * 0.7, y + (next() - 0.5) * 7, x + length, y + (next() - 0.5) * 4);
        ctx.stroke();
      }
      ctx.fillStyle = "rgba(56,36,20,0.55)";
      ctx.fillRect(x + length - 1.5, row * plank, 1.5, plank);
      x += length;
    }
    ctx.fillStyle = "rgba(56,36,20,0.6)";
    ctx.fillRect(0, row * plank, 1024, 1.5);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(10, 10);
  texture.anisotropy = 8;
  return texture;
}

function rugTexture() {
  const [canvas, ctx] = canvasOf(512, 512);
  let seed = 5;
  const next = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  ctx.fillStyle = "#d9d5cb";
  ctx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 2) {
    const tone = 205 + next() * 26;
    ctx.fillStyle = `rgba(${tone},${tone - 4},${tone - 14},0.6)`;
    ctx.fillRect(0, y, 512, 1);
  }
  ctx.strokeStyle = "rgba(60,66,70,0.55)";
  ctx.lineWidth = 3;
  ctx.strokeRect(22, 22, 468, 468);
  ctx.lineWidth = 1;
  ctx.strokeRect(34, 34, 444, 444);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function artTexture() {
  const [canvas, ctx] = canvasOf(512, 640);
  ctx.fillStyle = "#efece4";
  ctx.fillRect(0, 0, 512, 640);
  ctx.fillStyle = "#c98a3c";
  ctx.beginPath();
  ctx.arc(200, 290, 150, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = "#27353b";
  ctx.beginPath();
  ctx.arc(318, 290, 150, 0, Math.PI);
  ctx.fill();
  ctx.fillStyle = "#b4502c";
  ctx.beginPath();
  ctx.arc(318, 200, 42, 0, Math.PI * 2);
  ctx.fill();
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function blobTexture() {
  const [canvas, ctx] = canvasOf(128, 128);
  const fade = ctx.createRadialGradient(64, 64, 4, 64, 64, 64);
  fade.addColorStop(0, "rgba(0,0,0,0.7)");
  fade.addColorStop(0.5, "rgba(0,0,0,0.3)");
  fade.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}

export function getKit(): Kit {
  if (kit) return kit;
  const normals = { linen: normalFor("linen"), boucle: normalFor("boucle"), wool: normalFor("wool"), leather: normalFor("leather") };
  const wipe = { uFrom: { value: new THREE.Color("#cdbfa5") }, uTo: { value: new THREE.Color("#cdbfa5") }, uEdge: { value: 99 } };
  const cloth = clothMaterial(normals.boucle);
  // The cloth colour is a sweep between two colours along the length of the sofa, so a change of cloth travels across it.
  cloth.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, wipe);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying float vWipe;")
      .replace("#include <fog_vertex>", "#include <fog_vertex>\nvWipe = (modelMatrix * vec4(transformed, 1.0)).x;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vWipe;\nuniform vec3 uFrom;\nuniform vec3 uTo;\nuniform float uEdge;")
      .replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.rgb *= mix(uTo, uFrom, smoothstep(uEdge - 0.22, uEdge + 0.22, vWipe));");
  };
  kit = { normals, cloth, wipe, contrast: clothMaterial(normals.boucle), calm: clothMaterial(normals.linen), floor: floorTexture(), rug: rugTexture(), art: artTexture(), blob: blobTexture() };
  return kit;
}

/** Sets the surface of the three cloth materials for a build and starts the colour sweep from the old cloth to the new one. */
export function dressCloth(kind: ClothKind, hex: string, accent: { contrast: string; calm: string }, startEdge: number) {
  const { normals, cloth, contrast, calm, wipe } = getKit();
  const apply = (material: THREE.MeshPhysicalMaterial, as: ClothKind) => {
    const look = CLOTH_SURFACE[as];
    material.normalMap = normals[as];
    material.roughness = look.roughness;
    material.sheen = look.sheen;
    material.sheenRoughness = look.sheenRoughness;
    material.clearcoat = look.clearcoat;
    material.clearcoatRoughness = 0.5;
    material.needsUpdate = true;
  };
  apply(cloth, kind);
  apply(contrast, kind === "leather" ? "wool" : kind);
  apply(calm, "linen");
  cloth.sheenColor.set(hex).lerp(new THREE.Color("#ffffff"), 0.55);
  contrast.color.set(accent.contrast);
  calm.color.set(accent.calm);
  wipe.uFrom.value.copy(wipe.uTo.value);
  wipe.uTo.value.set(hex);
  wipe.uEdge.value = startEdge;
  return wipe.uEdge;
}
