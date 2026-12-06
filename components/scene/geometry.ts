import * as THREE from "three";

/** Texture coordinates are in metres, so every cloth keeps its real thread size on every part. */
function projectUv(geometry: THREE.BufferGeometry, faceNormal: THREE.BufferAttribute) {
  const position = geometry.getAttribute("position");
  const uv = geometry.getAttribute("uv");
  for (let i = 0; i < position.count; i += 1) {
    const nx = Math.abs(faceNormal.getX(i));
    const ny = Math.abs(faceNormal.getY(i));
    const nz = Math.abs(faceNormal.getZ(i));
    if (nx >= ny && nx >= nz) uv.setXY(i, position.getZ(i), position.getY(i));
    else if (ny >= nz) uv.setXY(i, position.getX(i), position.getZ(i));
    else uv.setXY(i, position.getX(i), position.getY(i));
  }
}

/** A box has split vertices along its edges. Averaging normals at shared positions makes the rounded form read as one soft surface. */
function smoothNormals(geometry: THREE.BufferGeometry) {
  geometry.computeVertexNormals();
  const position = geometry.getAttribute("position");
  const normal = geometry.getAttribute("normal");
  const sums = new Map<string, [number, number, number]>();
  const keys: string[] = [];
  for (let i = 0; i < position.count; i += 1) {
    const key = `${Math.round(position.getX(i) * 2000)},${Math.round(position.getY(i) * 2000)},${Math.round(position.getZ(i) * 2000)}`;
    keys.push(key);
    const sum = sums.get(key) ?? [0, 0, 0];
    sum[0] += normal.getX(i);
    sum[1] += normal.getY(i);
    sum[2] += normal.getZ(i);
    sums.set(key, sum);
  }
  for (let i = 0; i < position.count; i += 1) {
    const sum = sums.get(keys[i]) as [number, number, number];
    const length = Math.hypot(sum[0], sum[1], sum[2]) || 1;
    normal.setXYZ(i, sum[0] / length, sum[1] / length, sum[2] / length);
  }
}

export interface Crown {
  top?: number;
  bottom?: number;
  front?: number;
  back?: number;
  side?: number;
}

/**
 * An upholstered block: a rounded box whose faces swell like a filled cushion, with darker
 * vertex colour low down and near the edges where real cushions sit in their own shade.
 */
export function cushionGeometry(width: number, height: number, depth: number, radius: number, crown: Crown = {}, shade = 0.34) {
  const segments = (length: number) => Math.max(6, Math.min(44, Math.round(length / 0.028)));
  const geometry = new THREE.BoxGeometry(width, height, depth, segments(width), segments(height), segments(depth));
  const position = geometry.getAttribute("position") as THREE.BufferAttribute;
  const faceNormal = (geometry.getAttribute("normal") as THREE.BufferAttribute).clone();
  const r = Math.min(radius, width / 2 - 0.001, height / 2 - 0.001, depth / 2 - 0.001);
  const hx = width / 2;
  const hy = height / 2;
  const hz = depth / 2;
  const colour = new Float32Array(position.count * 3);
  const dome = (a: number, b: number) => Math.pow(Math.max(0, 1 - a * a), 0.75) * Math.pow(Math.max(0, 1 - b * b), 0.75);

  for (let i = 0; i < position.count; i += 1) {
    const x = position.getX(i);
    const y = position.getY(i);
    const z = position.getZ(i);
    const u = x / hx;
    const v = y / hy;
    const w = z / hz;

    const qx = Math.max(-hx + r, Math.min(hx - r, x));
    const qy = Math.max(-hy + r, Math.min(hy - r, y));
    const qz = Math.max(-hz + r, Math.min(hz - r, z));
    const dx = x - qx;
    const dy = y - qy;
    const dz = z - qz;
    const length = Math.hypot(dx, dy, dz) || 1;
    let px = qx + (dx / length) * r;
    let py = qy + (dy / length) * r;
    let pz = qz + (dz / length) * r;

    const nx = faceNormal.getX(i);
    const ny = faceNormal.getY(i);
    const nz = faceNormal.getZ(i);
    if (ny > 0.5) py += (crown.top ?? 0) * dome(u, w);
    if (ny < -0.5) py -= (crown.bottom ?? 0) * dome(u, w);
    if (nz > 0.5) pz += (crown.front ?? 0) * dome(u, v);
    if (nz < -0.5) pz -= (crown.back ?? 0) * dome(u, v);
    if (Math.abs(nx) > 0.5) px += Math.sign(nx) * (crown.side ?? 0) * dome(v, w);
    position.setXYZ(i, px, py, pz);

    const low = 1 - (v + 1) / 2;
    const rim = Math.max(Math.abs(u), Math.abs(w)) ** 6;
    const light = 1 - shade * (0.75 * low * low + 0.25 * rim * low);
    colour[i * 3] = colour[i * 3 + 1] = colour[i * 3 + 2] = light;
  }

  geometry.setAttribute("color", new THREE.BufferAttribute(colour, 3));
  projectUv(geometry, faceNormal);
  smoothNormals(geometry);
  return geometry;
}

/** A knife-edge scatter cushion: full in the middle, pinched to a seam at the edge, with the corners drawn out. */
export function pillowGeometry(size: number, thickness: number) {
  const geometry = new THREE.BoxGeometry(size, thickness, size, 26, 8, 26);
  const position = geometry.getAttribute("position") as THREE.BufferAttribute;
  const faceNormal = (geometry.getAttribute("normal") as THREE.BufferAttribute).clone();
  const half = size / 2;
  const colour = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i += 1) {
    const u = position.getX(i) / half;
    const w = position.getZ(i) / half;
    const fill = Math.sqrt(Math.max(0, (1 - Math.abs(u) ** 2.6) * (1 - Math.abs(w) ** 2.6)));
    const ear = 1 + 0.07 * Math.abs(u * w) - 0.05 * (1 - Math.abs(u * w)) * Math.max(Math.abs(u), Math.abs(w)) ** 2;
    position.setXYZ(i, position.getX(i) * ear, position.getY(i) * (0.06 + 0.94 * fill), position.getZ(i) * ear);
    colour[i * 3] = colour[i * 3 + 1] = colour[i * 3 + 2] = 0.8 + 0.2 * fill;
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colour, 3));
  projectUv(geometry, faceNormal);
  smoothNormals(geometry);
  return geometry;
}

/** The welt cord sewn around the top edge of a seat cushion. */
export function pipingGeometry(width: number, depth: number, corner: number) {
  const hx = width / 2 - corner;
  const hz = depth / 2 - corner;
  const points: THREE.Vector3[] = [];
  const centres: [number, number, number][] = [
    [hx, hz, 0],
    [-hx, hz, Math.PI / 2],
    [-hx, -hz, Math.PI],
    [hx, -hz, Math.PI * 1.5],
  ];
  for (const [cx, cz, start] of centres) {
    for (let step = 0; step <= 6; step += 1) {
      const angle = start + (step / 6) * (Math.PI / 2);
      points.push(new THREE.Vector3(cx + Math.cos(angle) * corner, 0, cz + Math.sin(angle) * corner));
    }
  }
  const curve = new THREE.CatmullRomCurve3(points, true, "catmullrom", 0.2);
  const geometry = new THREE.TubeGeometry(curve, 160, 0.0045, 6, true);
  geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(geometry.getAttribute("position").count * 3).fill(0.82), 3));
  return geometry;
}

/** A turned, tapered wooden leg. */
export function woodLegGeometry(height: number) {
  const profile = [
    [0.0, 0],
    [0.017, 0],
    [0.019, 0.012],
    [0.03, height - 0.02],
    [0.034, height - 0.012],
    [0.034, height],
    [0, height],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const geometry = new THREE.LatheGeometry(profile, 28);
  geometry.translate(0, -height / 2, 0);
  return geometry;
}

/** A slim steel leg on a small foot. */
export function steelLegGeometry(height: number) {
  const profile = [
    [0, 0],
    [0.02, 0],
    [0.02, 0.006],
    [0.011, 0.01],
    [0.011, height - 0.012],
    [0.026, height - 0.008],
    [0.026, height],
    [0, height],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const geometry = new THREE.LatheGeometry(profile, 24);
  geometry.translate(0, -height / 2, 0);
  return geometry;
}

export function vaseGeometry() {
  const profile = [
    [0, 0],
    [0.05, 0],
    [0.075, 0.05],
    [0.085, 0.13],
    [0.06, 0.22],
    [0.032, 0.27],
    [0.04, 0.3],
    [0.034, 0.3],
    [0.026, 0.27],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  return new THREE.LatheGeometry(profile, 40);
}
