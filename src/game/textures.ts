import * as THREE from 'three';

function createCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  isSRGB: boolean,
  repeatX = 1,
  repeatY = 1,
  maxAnisotropy = 8
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isSRGB ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export interface TextureBundle {
  rockAlbedo: THREE.CanvasTexture;
  rockBump: THREE.CanvasTexture;
  titaniumAlbedo: THREE.CanvasTexture;
  titaniumBump: THREE.CanvasTexture;
  titaniumRoughness: THREE.CanvasTexture;
  goldFoilAlbedo: THREE.CanvasTexture;
  goldFoilBump: THREE.CanvasTexture;
  gratingAlbedo: THREE.CanvasTexture;
  gratingBump: THREE.CanvasTexture;
  solarAlbedo: THREE.CanvasTexture;
  gasGiantAlbedo: THREE.CanvasTexture;
  planetRingAlbedo: THREE.CanvasTexture;
  holoMapTexture: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  dispose: () => void;
}

export function createProceduralTextures(maxAnisotropy: number): TextureBundle {
  // 1. Iron-Nickel Cratered Asteroid Rock
  const [rockC, rockCtx] = createCanvas(512);
  const [rockBC, rockBCtx] = createCanvas(512);
  rockCtx.fillStyle = '#2b2d34';
  rockCtx.fillRect(0, 0, 512, 512);
  rockBCtx.fillStyle = '#808080';
  rockBCtx.fillRect(0, 0, 512, 512);

  // Mineral grain & metallic iron flecks
  for (let i = 0; i < 4200; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const r = 1 + Math.random() * 3.5;
    const shade = 28 + Math.floor(Math.random() * 44);
    const warm = Math.random() > 0.85 ? 10 : 0;
    rockCtx.fillStyle = `rgb(${shade + warm}, ${shade}, ${shade + 5})`;
    rockCtx.beginPath();
    rockCtx.arc(x, y, r, 0, Math.PI * 2);
    rockCtx.fill();

    const b = 90 + Math.floor(Math.random() * 80);
    rockBCtx.fillStyle = `rgb(${b},${b},${b})`;
    rockBCtx.beginPath();
    rockBCtx.arc(x, y, r, 0, Math.PI * 2);
    rockBCtx.fill();
  }

  // Impact craters
  for (let i = 0; i < 36; i++) {
    const cx = Math.random() * 512;
    const cy = Math.random() * 512;
    const cr = 10 + Math.random() * 34;

    const grad = rockCtx.createRadialGradient(cx, cy, cr * 0.15, cx, cy, cr);
    grad.addColorStop(0, 'rgba(14, 15, 20, 0.85)');
    grad.addColorStop(0.72, 'rgba(34, 37, 45, 0.45)');
    grad.addColorStop(0.9, 'rgba(92, 96, 108, 0.5)');
    grad.addColorStop(1, 'rgba(43, 45, 52, 0)');
    rockCtx.fillStyle = grad;
    rockCtx.beginPath();
    rockCtx.arc(cx, cy, cr, 0, Math.PI * 2);
    rockCtx.fill();

    const bGrad = rockBCtx.createRadialGradient(cx, cy, cr * 0.15, cx, cy, cr);
    bGrad.addColorStop(0, 'rgba(20, 20, 20, 0.9)');
    bGrad.addColorStop(0.85, 'rgba(215, 215, 215, 0.7)');
    bGrad.addColorStop(1, 'rgba(128, 128, 128, 0)');
    rockBCtx.fillStyle = bGrad;
    rockBCtx.beginPath();
    rockBCtx.arc(cx, cy, cr, 0, Math.PI * 2);
    rockBCtx.fill();
  }

  // 2. Scratched Brushed Titanium Hull Plates
  const [tiC, tiCtx] = createCanvas(512);
  const [tiBC, tiBCtx] = createCanvas(512);
  const [tiRC, tiRCtx] = createCanvas(512);
  tiCtx.fillStyle = '#47505e';
  tiCtx.fillRect(0, 0, 512, 512);
  tiBCtx.fillStyle = '#909090';
  tiBCtx.fillRect(0, 0, 512, 512);
  tiRCtx.fillStyle = '#686868';
  tiRCtx.fillRect(0, 0, 512, 512);

  // Brushed horizontal streaks & micro-scratches
  for (let i = 0; i < 1600; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const len = 12 + Math.random() * 64;
    const v = 60 + Math.floor(Math.random() * 45);
    tiCtx.strokeStyle = `rgba(${v + 12}, ${v + 18}, ${v + 28}, 0.25)`;
    tiCtx.lineWidth = 1;
    tiCtx.beginPath();
    tiCtx.moveTo(x, y);
    tiCtx.lineTo(x + len, y + (Math.random() - 0.5) * 1.5);
    tiCtx.stroke();

    const rv = 75 + Math.floor(Math.random() * 85);
    tiRCtx.strokeStyle = `rgba(${rv},${rv},${rv},0.35)`;
    tiRCtx.beginPath();
    tiRCtx.moveTo(x, y);
    tiRCtx.lineTo(x + len, y);
    tiRCtx.stroke();
  }

  // Panel grid seams + rivets
  const grid = [0, 128, 256, 384, 512];
  tiCtx.strokeStyle = '#1f242c';
  tiCtx.lineWidth = 3;
  tiBCtx.strokeStyle = '#202020';
  tiBCtx.lineWidth = 4;
  for (const g of grid) {
    tiCtx.beginPath();
    tiCtx.moveTo(g, 0);
    tiCtx.lineTo(g, 512);
    tiCtx.stroke();
    tiCtx.beginPath();
    tiCtx.moveTo(0, g);
    tiCtx.lineTo(512, g);
    tiCtx.stroke();

    tiBCtx.beginPath();
    tiBCtx.moveTo(g, 0);
    tiBCtx.lineTo(g, 512);
    tiBCtx.stroke();
    tiBCtx.beginPath();
    tiBCtx.moveTo(0, g);
    tiBCtx.lineTo(512, g);
    tiBCtx.stroke();
  }
  // Copper accent corner rivets
  for (let gx = 0; gx < 512; gx += 128) {
    for (let gy = 0; gy < 512; gy += 128) {
      for (const [ox, oy] of [
        [10, 10],
        [118, 10],
        [10, 118],
        [118, 118],
      ]) {
        tiCtx.fillStyle = '#8b96a8';
        tiCtx.beginPath();
        tiCtx.arc(gx + ox, gy + oy, 2.3, 0, Math.PI * 2);
        tiCtx.fill();
        tiBCtx.fillStyle = '#d8d8d8';
        tiBCtx.beginPath();
        tiBCtx.arc(gx + ox, gy + oy, 2.5, 0, Math.PI * 2);
        tiBCtx.fill();
      }
    }
  }

  // 3. Crinkled Kapton Gold Thermal Space Foil
  const [goldC, goldCtx] = createCanvas(512);
  const [goldBC, goldBCtx] = createCanvas(512);
  goldCtx.fillStyle = '#d49a2a';
  goldCtx.fillRect(0, 0, 512, 512);
  goldBCtx.fillStyle = '#808080';
  goldBCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 650; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const s = 14 + Math.random() * 28;
    const a = Math.random() * Math.PI * 2;
    const l = 0.55 + Math.random() * 0.45;
    goldCtx.fillStyle = `rgb(${Math.floor(235 * l)}, ${Math.floor(172 * l)}, ${Math.floor(42 * l)})`;
    goldCtx.beginPath();
    goldCtx.moveTo(x, y);
    goldCtx.lineTo(x + Math.cos(a) * s, y + Math.sin(a) * s);
    goldCtx.lineTo(x + Math.cos(a + 1.3) * s * 0.8, y + Math.sin(a + 1.3) * s * 0.8);
    goldCtx.closePath();
    goldCtx.fill();

    const bv = 60 + Math.floor(Math.random() * 165);
    goldBCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    goldBCtx.beginPath();
    goldBCtx.moveTo(x, y);
    goldBCtx.lineTo(x + Math.cos(a) * s, y + Math.sin(a) * s);
    goldBCtx.lineTo(x + Math.cos(a + 1.3) * s * 0.8, y + Math.sin(a + 1.3) * s * 0.8);
    goldBCtx.closePath();
    goldBCtx.fill();
  }

  // 4. Industrial Deck Grating & Magnetic Walkways
  const [grateC, grateCtx] = createCanvas(512);
  const [grateBC, grateBCtx] = createCanvas(512);
  grateCtx.fillStyle = '#1f252f';
  grateCtx.fillRect(0, 0, 512, 512);
  grateBCtx.fillStyle = '#505050';
  grateBCtx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 32) {
    for (let x = 0; x < 512; x += 32) {
      const even = ((x + y) / 32) % 2 === 0;
      grateCtx.save();
      grateCtx.translate(x + 16, y + 16);
      grateCtx.rotate(even ? Math.PI / 4 : -Math.PI / 4);
      grateCtx.fillStyle = '#525d6e';
      grateCtx.fillRect(-9, -3, 18, 6);
      grateCtx.restore();

      grateBCtx.save();
      grateBCtx.translate(x + 16, y + 16);
      grateBCtx.rotate(even ? Math.PI / 4 : -Math.PI / 4);
      grateBCtx.fillStyle = '#dcdcdc';
      grateBCtx.fillRect(-9, -3, 18, 6);
      grateBCtx.restore();
    }
  }
  // Subtle copper-amber safety stripe along edges
  grateCtx.fillStyle = '#b4691e';
  grateCtx.fillRect(0, 0, 512, 10);
  grateCtx.fillRect(0, 502, 512, 10);

  // 5. Photovoltaic Solar Array Texture
  const [solC, solCtx] = createCanvas(512);
  solCtx.fillStyle = '#09172e';
  solCtx.fillRect(0, 0, 512, 512);
  solCtx.strokeStyle = '#1f4e8c';
  solCtx.lineWidth = 2;
  for (let i = 0; i <= 512; i += 32) {
    solCtx.beginPath();
    solCtx.moveTo(i, 0);
    solCtx.lineTo(i, 512);
    solCtx.stroke();
    solCtx.beginPath();
    solCtx.moveTo(0, i);
    solCtx.lineTo(512, i);
    solCtx.stroke();
  }
  solCtx.strokeStyle = '#60a5fa';
  solCtx.lineWidth = 1;
  for (let i = 16; i < 512; i += 64) {
    solCtx.beginPath();
    solCtx.moveTo(i, 0);
    solCtx.lineTo(i, 512);
    solCtx.stroke();
  }

  // 6. Ringed Gas Giant Planet Texture (Banded Storms)
  const [planetC, planetCtx] = createCanvas(1024);
  const bands = [
    '#1b2a3c',
    '#2c435c',
    '#6a5d52',
    '#9d7b56',
    '#c7a26d',
    '#7d624d',
    '#344b63',
    '#b58f5e',
    '#d9b986',
    '#5c4f49',
    '#203247',
  ];
  for (let y = 0; y < 1024; y++) {
    const t = (y / 1024) * (bands.length - 1);
    const idx = Math.floor(t);
    const frac = t - idx;
    const c1 = new THREE.Color(bands[idx]);
    const c2 = new THREE.Color(bands[Math.min(idx + 1, bands.length - 1)]);
    c1.lerp(c2, frac);
    planetCtx.fillStyle = `#${c1.getHexString()}`;
    planetCtx.fillRect(0, y, 1024, 1);
  }
  // Swirling atmospheric vortices
  for (let i = 0; i < 180; i++) {
    const x = Math.random() * 1024;
    const y = 120 + Math.random() * 784;
    const w = 40 + Math.random() * 180;
    const h = 4 + Math.random() * 14;
    planetCtx.fillStyle =
      Math.random() > 0.5 ? 'rgba(245, 215, 165, 0.14)' : 'rgba(20, 32, 48, 0.16)';
    planetCtx.beginPath();
    planetCtx.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
    planetCtx.fill();
  }

  // 7. Planetary Rings Radial Texture
  const [ringC, ringCtx] = createCanvas(512);
  ringCtx.clearRect(0, 0, 512, 512);
  for (let r = 110; r < 252; r++) {
    const n = (r - 110) / 142;
    const gap =
      (n > 0.54 && n < 0.6) || (n > 0.25 && n < 0.28) ? 0.1 : 1.0;
    const alpha =
      Math.sin(n * Math.PI) *
      (0.32 + 0.35 * Math.sin(r * 0.45) * Math.cos(r * 0.18)) *
      gap;
    if (alpha > 0.02) {
      ringCtx.strokeStyle = `rgba(218, 195, 158, ${Math.min(0.75, alpha)})`;
      ringCtx.lineWidth = 1.4;
      ringCtx.beginPath();
      ringCtx.arc(256, 256, r, 0, Math.PI * 2);
      ringCtx.stroke();
    }
  }

  // 8. Anatolia-7 Command Bridge Hologram Texture
  const [holoC, holoCtx] = createCanvas(512);
  holoCtx.fillStyle = '#03121c';
  holoCtx.fillRect(0, 0, 512, 512);
  holoCtx.strokeStyle = '#38bdf8';
  holoCtx.lineWidth = 2;
  for (let r = 50; r <= 220; r += 42) {
    holoCtx.beginPath();
    holoCtx.arc(256, 256, r, 0, Math.PI * 2);
    holoCtx.stroke();
  }
  holoCtx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
  for (let i = 0; i < 12; i++) {
    const ang = (i / 12) * Math.PI * 2;
    holoCtx.beginPath();
    holoCtx.moveTo(256, 256);
    holoCtx.lineTo(256 + Math.cos(ang) * 235, 256 + Math.sin(ang) * 235);
    holoCtx.stroke();
  }
  holoCtx.fillStyle = '#f59e0b';
  holoCtx.font = 'bold 20px sans-serif';
  holoCtx.textAlign = 'center';
  holoCtx.fillText('ANATOLIA-7', 256, 250);
  holoCtx.fillStyle = '#38bdf8';
  holoCtx.font = '14px sans-serif';
  holoCtx.fillText('ÇEKİRDEK REAKTÖRÜ · 5 KATMAN', 256, 274);

  // 9. Soft Contact Shadow Texture
  const [shadC, shadCtx] = createCanvas(128);
  const sGrad = shadCtx.createRadialGradient(64, 64, 4, 64, 64, 62);
  sGrad.addColorStop(0, 'rgba(0,0,0,0.72)');
  sGrad.addColorStop(0.55, 'rgba(0,0,0,0.28)');
  sGrad.addColorStop(1, 'rgba(0,0,0,0)');
  shadCtx.fillStyle = sGrad;
  shadCtx.fillRect(0, 0, 128, 128);

  const rockAlbedo = finalizeTexture(rockC, true, 4, 4, maxAnisotropy);
  const rockBump = finalizeTexture(rockBC, false, 4, 4, maxAnisotropy);
  const titaniumAlbedo = finalizeTexture(tiC, true, 2, 2, maxAnisotropy);
  const titaniumBump = finalizeTexture(tiBC, false, 2, 2, maxAnisotropy);
  const titaniumRoughness = finalizeTexture(tiRC, false, 2, 2, maxAnisotropy);
  const goldFoilAlbedo = finalizeTexture(goldC, true, 2, 2, maxAnisotropy);
  const goldFoilBump = finalizeTexture(goldBC, false, 2, 2, maxAnisotropy);
  const gratingAlbedo = finalizeTexture(grateC, true, 3, 3, maxAnisotropy);
  const gratingBump = finalizeTexture(grateBC, false, 3, 3, maxAnisotropy);
  const solarAlbedo = finalizeTexture(solC, true, 2, 4, maxAnisotropy);
  const gasGiantAlbedo = finalizeTexture(planetC, true, 1, 1, maxAnisotropy);
  const planetRingAlbedo = finalizeTexture(ringC, true, 1, 1, maxAnisotropy);
  const holoMapTexture = finalizeTexture(holoC, true, 1, 1, maxAnisotropy);
  const contactShadow = finalizeTexture(shadC, true, 1, 1, 1);

  return {
    rockAlbedo,
    rockBump,
    titaniumAlbedo,
    titaniumBump,
    titaniumRoughness,
    goldFoilAlbedo,
    goldFoilBump,
    gratingAlbedo,
    gratingBump,
    solarAlbedo,
    gasGiantAlbedo,
    planetRingAlbedo,
    holoMapTexture,
    contactShadow,
    dispose: () => {
      rockAlbedo.dispose();
      rockBump.dispose();
      titaniumAlbedo.dispose();
      titaniumBump.dispose();
      titaniumRoughness.dispose();
      goldFoilAlbedo.dispose();
      goldFoilBump.dispose();
      gratingAlbedo.dispose();
      gratingBump.dispose();
      solarAlbedo.dispose();
      gasGiantAlbedo.dispose();
      planetRingAlbedo.dispose();
      holoMapTexture.dispose();
      contactShadow.dispose();
    },
  };
}
