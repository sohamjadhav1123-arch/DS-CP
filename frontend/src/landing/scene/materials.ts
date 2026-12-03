import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export const PALETTE = {
  alabaster: '#F6F4EF',
  ivory: '#FFFFFF',
  warmStone: '#E6E1D6',
  sage: '#2D5E4F',
  sageLight: '#DCE9E3',
  champagne: '#C8A870',
  brassDark: '#9A7B4F',
  obsidian: '#121A24',
  slateDark: '#1E2836',
  asphalt: '#222A33',
  lawn: '#4C7461',
  foliageA: '#3A6B58',
  foliageB: '#2D5949',
  wood: '#6E5540',
  icuBlue: '#3A7CA5',
  triage: ['#9E2A2B', '#B85D19', '#A67B1E', '#2E6F5E', '#5B6570'] as const,
};

export interface SceneResourcePool {
  geometries: THREE.BufferGeometry[];
  materials: THREE.Material[];
  textures: THREE.Texture[];
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T;
  trackMat: <T extends THREE.Material>(m: T) => T;
  trackTex: <T extends THREE.Texture>(t: T) => T;
  disposeAll: () => void;
}

export function createResourcePool(): SceneResourcePool {
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  return {
    geometries,
    materials,
    textures,
    trackGeo: <T extends THREE.BufferGeometry>(g: T) => {
      geometries.push(g);
      return g;
    },
    trackMat: <T extends THREE.Material>(m: T) => {
      materials.push(m);
      return m;
    },
    trackTex: <T extends THREE.Texture>(t: T) => {
      textures.push(t);
      return t;
    },
    disposeAll: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
      geometries.length = 0;
      materials.length = 0;
      textures.length = 0;
    },
  };
}

export function createRoundedSlabGeometry(
  width: number,
  depth: number,
  height: number,
  radius: number,
  bevel = 0.14
): THREE.ExtrudeGeometry {
  const hw = width / 2;
  const hd = depth / 2;
  const r = Math.min(radius, hw, hd);
  const shape = new THREE.Shape();

  shape.moveTo(-hw + r, -hd);
  shape.lineTo(hw - r, -hd);
  shape.quadraticCurveTo(hw, -hd, hw, -hd + r);
  shape.lineTo(hw, hd - r);
  shape.quadraticCurveTo(hw, hd, hw - r, hd);
  shape.lineTo(-hw + r, hd);
  shape.quadraticCurveTo(-hw, hd, -hw, hd - r);
  shape.lineTo(-hw, -hd + r);
  shape.quadraticCurveTo(-hw, -hd, -hw + r, -hd);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: height,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3,
    curveSegments: 8,
  });
  geo.rotateX(-Math.PI / 2);
  return geo;
}

export function createRoundedBox(
  w: number,
  h: number,
  d: number,
  radius = 0.08,
  segments = 3
): THREE.BufferGeometry {
  return new RoundedBoxGeometry(w, h, d, segments, radius);
}

export function createBrassSignTexture(label: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#18202A';
    ctx.fillRect(0, 0, 256, 64);
    ctx.strokeStyle = '#C8A870';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, 248, 56);
    ctx.fillStyle = '#DFC496';
    ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label.toUpperCase(), 128, 33);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createHelipadTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#242D38';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = '#C8A870';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(128, 128, 96, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#F6F4EF';
    ctx.font = '700 112px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('H', 128, 134);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createQueueBoardTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0F151D';
    ctx.fillRect(0, 0, 256, 128);
    ctx.fillStyle = '#C8A870';
    ctx.font = '600 16px monospace';
    ctx.fillText('EMERGENCY QUEUE · MIN-HEAP', 16, 26);

    const rows = [
      { id: '1002', name: 'P. PATEL', color: '#9E2A2B', lvl: 'T1' },
      { id: '1001', name: 'R. SHARMA', color: '#B85D19', lvl: 'T2' },
      { id: '1004', name: 'V. PATEL', color: '#A67B1E', lvl: 'T3' },
    ];
    rows.forEach((r, i) => {
      const y = 52 + i * 24;
      ctx.fillStyle = r.color;
      ctx.fillRect(16, y - 10, 26, 16);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 12px monospace';
      ctx.fillText(r.lvl, 21, y + 2);
      ctx.fillStyle = '#E5E0D5';
      ctx.fillText(`${r.id}  ${r.name}`, 52, y + 2);
    });
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createEcgMonitorTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#091214';
    ctx.fillRect(0, 0, 128, 64);
    ctx.strokeStyle = '#3FE0A8';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, 34);
    ctx.lineTo(30, 34);
    ctx.lineTo(38, 12);
    ctx.lineTo(46, 52);
    ctx.lineTo(54, 24);
    ctx.lineTo(62, 34);
    ctx.lineTo(94, 34);
    ctx.lineTo(100, 16);
    ctx.lineTo(106, 48);
    ctx.lineTo(112, 34);
    ctx.lineTo(128, 34);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
