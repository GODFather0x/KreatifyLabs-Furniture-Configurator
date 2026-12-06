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

/** Scanned cloth from Poly Haven (CC0). Sizes are the real size of one tile in metres, from the asset data. */
const SCAN: Record<ClothKind, { file: string; size: [number, number]; depth: number }> = {
  linen: { file: "rough_linen", size: [0.271, 0.271], depth: 1 },
  boucle: { file: "wool_boucle", size: [0.315, 0.39], depth: 1.15 },
  wool: { file: "poly_wool_herringbone", size: [0.27, 0.276], depth: 1 },
  leather: { file: "leather_white", size: [0.3, 0.3], depth: 0.9 },
};

const scans: Partial<Record<ClothKind, { normal: THREE.Texture; arm: THREE.Texture }>> = {};
const asked = new Set<ClothKind>();

/** Loads the scanned normal and occlusion-roughness maps for one cloth the first time it is chosen. The generated maps show until they arrive. */
export function loadScan(kind: ClothKind, done: () => void) {
  if (scans[kind] || asked.has(kind)) return;
  asked.add(kind);
  const loader = new THREE.TextureLoader();
  const open = (map: string) =>
    loader.loadAsync(`/assets/cloth/${SCAN[kind].file}_${map}_1k.jpg`).then((texture) => {
      texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
      texture.repeat.set(1 / SCAN[kind].size[0], 1 / SCAN[kind].size[1]);
      texture.anisotropy = 8;
      return texture;
    });
  Promise.all([open("nor_gl"), open("arm")])
    .then(([normal, arm]) => {
      scans[kind] = { normal, arm };
      done();
    })
    .catch(() => asked.delete(kind));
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
  const board = (x: number, y: number, length: number) => {
    const tone = 0.9 + next() * 0.2;
    ctx.fillStyle = `rgb(${172 * tone},${148 * tone},${120 * tone})`;
    ctx.fillRect(x, y, length, plank);
    for (let grain = 0; grain < 26; grain += 1) {
      const line = y + next() * plank;
      ctx.strokeStyle = `rgba(${96 + next() * 40},${66 + next() * 30},${36 + next() * 20},${0.05 + next() * 0.1})`;
      ctx.lineWidth = 0.6 + next() * 1.4;
      ctx.beginPath();
      ctx.moveTo(x, line);
      ctx.bezierCurveTo(x + length * 0.3, line + (next() - 0.5) * 7, x + length * 0.7, line + (next() - 0.5) * 7, x + length, line + (next() - 0.5) * 4);
      ctx.stroke();
    }
    ctx.fillStyle = "rgba(56,36,20,0.55)";
    ctx.fillRect(x + length - 1.5, y, 1.5, plank);
  };
  for (let row = 0; row < rows; row += 1) {
    // Boards in a row add up to exactly one tile and each is drawn twice, a tile apart, so the floor repeats with no join.
    let x = -next() * 500;
    let left = 1024;
    while (left > 0) {
      const length = left > 800 ? 380 + next() * 420 : left;
      const mark = seed;
      board(x, row * plank, length);
      seed = mark;
      board(x + 1024, row * plank, length);
      x += length;
      left -= length;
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

/** Gives the three cloth materials the surface of a cloth type: scanned maps when they have loaded, generated ones until then. */
export function surfaceCloth(kind: ClothKind) {
  const { normals, cloth, contrast, calm } = getKit();
  const apply = (material: THREE.MeshPhysicalMaterial, as: ClothKind) => {
    const look = CLOTH_SURFACE[as];
    const scan = scans[as];
    material.normalMap = scan ? scan.normal : normals[as];
    material.normalScale.setScalar(scan ? SCAN[as].depth : 1);
    material.aoMap = scan ? scan.arm : null;
    material.roughnessMap = scan ? scan.arm : null;
    material.roughness = scan ? 1 : look.roughness;
    material.sheen = look.sheen;
    material.sheenRoughness = look.sheenRoughness;
    material.clearcoat = look.clearcoat;
    material.clearcoatRoughness = 0.5;
    material.needsUpdate = true;
  };
  apply(cloth, kind);
  apply(contrast, kind === "leather" ? "wool" : kind);
  apply(calm, "linen");
}

/** Dresses the sofa in a cloth and starts the colour sweep from the old cloth to the new one. */
export function dressCloth(kind: ClothKind, hex: string, accent: { contrast: string; calm: string }, startEdge: number) {
  const { cloth, contrast, calm, wipe } = getKit();
  surfaceCloth(kind);
  cloth.sheenColor.set(hex).lerp(new THREE.Color("#ffffff"), 0.55);
  contrast.color.set(accent.contrast);
  calm.color.set(accent.calm);
  wipe.uFrom.value.copy(wipe.uTo.value);
  wipe.uTo.value.set(hex);
  wipe.uEdge.value = startEdge;
  return wipe.uEdge;
}
