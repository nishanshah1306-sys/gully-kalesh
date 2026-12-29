import * as THREE from 'three';
import { CITY_HALF, LOOP_OFFSET, ROAD_LINES, ROAD_WIDTH } from './config.js';

const SHOP_SIGNS = [
  { text: 'HSR LAYOUT', bg: '#0f766e', fg: '#f8fafc' },
  { text: 'BELLANDUR', bg: '#15803d', fg: '#f8fafc' },
  { text: 'KORAMANGALA', bg: '#0f766e', fg: '#f8fafc' },
  { text: 'INDIRANAGAR', bg: '#15803d', fg: '#f8fafc' },
  { text: 'SHARMA CHAI', bg: '#d97706', fg: '#1c1917' },
  { text: 'DARSHINI', bg: '#047857', fg: '#fef3c7' },
  { text: 'METRO MART', bg: '#2563eb', fg: '#ffffff' },
  { text: 'BIRYANI HUB', bg: '#b91c1c', fg: '#fef9c3' },
];

function createSignTexture(text, bg, fg, isHighway = false) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.strokeStyle = isHighway ? '#e2e8f0' : fg;
  ctx.lineWidth = isHighway ? 8 : 6;
  ctx.strokeRect(8, 8, c.width - 16, c.height - 16);
  ctx.fillStyle = fg;
  ctx.font = `800 ${isHighway ? 52 : 44}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, c.width / 2, c.height / 2 + 3, c.width - 48);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWindowTexture(seed = 0) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d');

  // Deep twilight glass facade base
  const baseGrad = ctx.createLinearGradient(0, 0, 0, c.height);
  baseGrad.addColorStop(0, seed % 2 === 0 ? '#1e2240' : '#231c3d');
  baseGrad.addColorStop(1, '#121528');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, c.width, c.height);

  // Subtle horizontal floor bands
  const cols = 8;
  const rows = 20;
  const padX = 8;
  const padY = 8;
  const cellW = (c.width - padX * 2) / cols;
  const cellH = (c.height - padY * 2) / rows;
  const litColors = ['#fde68a', '#fbbf24', '#93c5fd', '#f9a8d4', '#c4b5fd', '#fed7aa', '#fffbeb'];

  let rng = (seed + 1) * 9301 + 49297;
  const rand = () => {
    rng = (rng * 16807) % 2147483647;
    return (rng - 1) / 2147483646;
  };

  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      const lit = rand() > 0.56;
      ctx.fillStyle = lit ? litColors[Math.floor(rand() * litColors.length)] : 'rgba(15, 23, 42, 0.72)';
      ctx.fillRect(padX + col * cellW + 3, padY + r * cellH + 4, cellW - 6, cellH - 8);
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createAsphaltTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#4c4f63';
  ctx.fillRect(0, 0, 256, 256);

  // Fine weathered road grain
  for (let i = 0; i < 4200; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const v = 60 + Math.floor(Math.random() * 48);
    ctx.fillStyle = `rgba(${v},${v + 2},${v + 12},0.35)`;
    ctx.fillRect(x, y, 2, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 18);
  return tex;
}

function createCurbTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 16;
  const ctx = c.getContext('2d');
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#e5e7eb' : '#1e293b';
    ctx.fillRect(i * 16, 0, 16, 16);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.repeat.set(16, 1);
  return tex;
}

function createSkyDome() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0.0, '#13132b');
  g.addColorStop(0.32, '#241c4a');
  g.addColorStop(0.55, '#462c63');
  g.addColorStop(0.76, '#6f4270');
  g.addColorStop(1.0, '#36274f');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle stars in upper twilight sky
  for (let i = 0; i < 160; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 220;
    const r = 0.6 + Math.random() * 1.4;
    ctx.fillStyle = `rgba(255,255,240,${0.35 + Math.random() * 0.6})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(
    new THREE.SphereGeometry(260, 24, 16),
    new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false })
  );
}

export function buildCity(scene) {
  const colliders = [];

  // Twilight sky dome with stars
  scene.add(createSkyDome());

  // Rich dusk ground plane
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(CITY_HALF * 2 + 180, CITY_HALF * 2 + 180),
    new THREE.MeshStandardMaterial({ color: 0x26293d, roughness: 0.92 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  const asphaltTex = createAsphaltTexture();
  const roadMat = new THREE.MeshStandardMaterial({
    map: asphaltTex,
    roughness: 0.72,
    metalness: 0.08,
  });
  const dashMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.85 });
  const curbTex = createCurbTexture();
  const curbStripeMat = new THREE.MeshBasicMaterial({ map: curbTex });
  const sidewalkMat = new THREE.MeshStandardMaterial({ color: 0x3b3f54, roughness: 0.9 });
  const roadLen = LOOP_OFFSET * 2 + ROAD_WIDTH;

  // Horizontal & vertical roads at -64, 0, +64
  ROAD_LINES.forEach((coord) => {
    const hRoad = new THREE.Mesh(new THREE.BoxGeometry(roadLen + 60, 0.08, ROAD_WIDTH), roadMat);
    hRoad.position.set(0, 0.02, coord);
    hRoad.receiveShadow = true;
    scene.add(hRoad);

    const vRoad = new THREE.Mesh(new THREE.BoxGeometry(ROAD_WIDTH, 0.09, roadLen + 60), roadMat);
    vRoad.position.set(coord, 0.025, 0);
    vRoad.receiveShadow = true;
    scene.add(vRoad);

    // Double center white lines (Bengaluru arterial road look!)
    for (let p = -LOOP_OFFSET; p <= LOOP_OFFSET; p += 10) {
      if (ROAD_LINES.some((r) => Math.abs(p - r) < ROAD_WIDTH * 0.62)) continue;
      // Double center line
      [-0.36, 0.36].forEach((off) => {
        const lH = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.02, 0.16), dashMat);
        lH.position.set(p, 0.075, coord + off);
        scene.add(lH);
        const lV = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.02, 9.6), dashMat);
        lV.position.set(coord + off, 0.075, p);
        scene.add(lV);
      });
      // Outer dashed lane dividers
      [-4.2, 4.2].forEach((off) => {
        const dH = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.02, 0.18), dashMat);
        dH.position.set(p, 0.075, coord + off);
        scene.add(dH);
        const dV = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.02, 3.8), dashMat);
        dV.position.set(coord + off, 0.075, p);
        scene.add(dV);
      });
    }
  });

  // Zebra crossings around central (0,0) junction + start line on z=30
  const addZebra = (cx, cz, isVertical) => {
    for (let i = -3; i <= 3; i++) {
      const s = i * 2.0;
      const bar = new THREE.Mesh(
        new THREE.BoxGeometry(isVertical ? 1.0 : 2.9, 0.025, isVertical ? 2.9 : 1.0),
        new THREE.MeshBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.72 })
      );
      bar.position.set(cx + (isVertical ? s : 0), 0.085, cz + (isVertical ? 0 : s));
      scene.add(bar);
    }
  };
  addZebra(0, -11, true);
  addZebra(0, 11, true);
  addZebra(-11, 0, false);
  addZebra(11, 0, false);
  addZebra(0, 31, true); // Start pack zebra crossing!

  // Overhead Bengaluru green road gantry signs
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6, metalness: 0.4 });
  const addGantry = (x, z, rotY, text) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    [-ROAD_WIDTH / 2 - 0.8, ROAD_WIDTH / 2 + 0.8].forEach((px) => {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 9.2, 8), poleMat);
      p.position.set(px, 4.6, 0);
      g.add(p);
    });
    const beam = new THREE.Mesh(new THREE.BoxGeometry(ROAD_WIDTH + 2.4, 0.38, 0.38), poleMat);
    beam.position.y = 8.8;
    g.add(beam);

    const signTex = createSignTexture(text, '#0f766e', '#ffffff', true);
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(10.5, 2.3, 0.25),
      new THREE.MeshBasicMaterial({ map: signTex })
    );
    board.position.set(0, 7.9, 0.16);
    g.add(board);
    scene.add(g);
  };
  addGantry(0, -24, 0, 'HSR LAYOUT');
  addGantry(0, 24, Math.PI, 'BELLANDUR');
  addGantry(-26, 0, Math.PI / 2, 'KORAMANGALA');
  addGantry(26, 0, -Math.PI / 2, 'INDIRANAGAR');

  // Elevated Namma Metro viaduct crossing overhead at z = -42
  const metroMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.8 });
  const viaduct = new THREE.Mesh(new THREE.BoxGeometry(210, 2.4, 8.5), metroMat);
  viaduct.position.set(0, 14.5, -42);
  scene.add(viaduct);
  const metroAccent = new THREE.Mesh(
    new THREE.BoxGeometry(210, 0.5, 8.8),
    new THREE.MeshBasicMaterial({ color: 0x7c3aed })
  );
  metroAccent.position.set(0, 15.6, -42);
  scene.add(metroAccent);
  [-74, -22, 22, 74].forEach((px) => {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.8, 14, 10), metroMat);
    pillar.position.set(px, 7, -42);
    scene.add(pillar);
  });

  // Central traffic signal poles with clearly visible glowing bulbs
  const signalMeshes = [];
  [[10, 10], [-10, 10], [10, -10], [-10, -10]].forEach(([x, z]) => {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.26, 7.2, 8), poleMat);
    pole.position.set(x, 3.6, z);
    scene.add(pole);

    const box = new THREE.Mesh(new THREE.BoxGeometry(0.95, 2.3, 0.95), new THREE.MeshStandardMaterial({ color: 0x0f172a }));
    box.position.set(x, 6.4, z);
    scene.add(box);

    const red = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.54, 0.42, 12), new THREE.MeshBasicMaterial({ color: 0x450a0a }));
    red.position.set(x, 7.1, z);
    const yellow = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.54, 0.42, 12), new THREE.MeshBasicMaterial({ color: 0x422006 }));
    yellow.position.set(x, 6.4, z);
    const green = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.54, 0.42, 12), new THREE.MeshBasicMaterial({ color: 0x052e16 }));
    green.position.set(x, 5.7, z);
    scene.add(red, yellow, green);
    signalMeshes.push({ red, yellow, green });
  });

  // Shared lit window textures for high-rise glass towers
  const winTextures = [0, 1, 2, 3].map((i) => createWindowTexture(i));

  // 4 inner city blocks with illuminated towers, striped curbs, planters, and trees
  const blockCenters = [[-32, -32], [32, -32], [-32, 32], [32, 32]];
  let signIdx = 0;

  blockCenters.forEach(([bx, bz]) => {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(44, 0.34, 44), sidewalkMat);
    slab.position.set(bx, 0.17, bz);
    slab.receiveShadow = true;
    scene.add(slab);

    // Striped black-and-white curb borders around each block
    const curbH = new THREE.Mesh(new THREE.BoxGeometry(44.4, 0.36, 0.6), curbStripeMat);
    const curbN = curbH.clone(); curbN.position.set(bx, 0.18, bz - 22.1);
    const curbS = curbH.clone(); curbS.position.set(bx, 0.18, bz + 22.1);
    const curbV = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.36, 44.4), curbStripeMat);
    const curbW = curbV.clone(); curbW.position.set(bx - 22.1, 0.18, bz);
    const curbE = curbV.clone(); curbE.position.set(bx + 22.1, 0.18, bz);
    scene.add(curbN, curbS, curbW, curbE);

    // 4 illuminated Bengaluru towers per block
    const offsets = [[-11, -11], [11, -11], [-11, 11], [11, 11]];
    offsets.forEach(([ox, oz], idx) => {
      const w = 13 + ((signIdx + idx) % 3) * 1.3;
      const d = 13 + ((signIdx + idx * 2) % 3) * 1.2;
      const h = 14 + ((signIdx * 5 + idx * 7) % 24);
      const x = bx + ox;
      const z = bz + oz;

      const winTex = winTextures[(signIdx + idx) % winTextures.length];
      const bldg = new THREE.Mesh(
        new THREE.BoxGeometry(w, h, d),
        new THREE.MeshBasicMaterial({ map: winTex })
      );
      bldg.position.set(x, h / 2 + 0.3, z);
      scene.add(bldg);

      // Glowing rooftop parapet rim
      const rim = new THREE.Mesh(
        new THREE.BoxGeometry(w + 0.5, 0.65, d + 0.5),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, emissive: idx % 2 === 0 ? 0x3b82f6 : 0xa855f7, emissiveIntensity: 0.4 })
      );
      rim.position.set(x, h + 0.55, z);
      scene.add(rim);

      // Ground-floor illuminated shopfront band & sign
      const faceZ = oz < 0 ? -1 : 1;
      const signInfo = SHOP_SIGNS[signIdx % SHOP_SIGNS.length];
      const signTex = createSignTexture(signInfo.text, signInfo.bg, signInfo.fg, false);
      const sign = new THREE.Mesh(
        new THREE.BoxGeometry(Math.min(w * 0.78, 8.8), 1.9, 0.25),
        new THREE.MeshBasicMaterial({ map: signTex })
      );
      sign.position.set(x, 4.4, z + faceZ * (d / 2 + 0.16));
      scene.add(sign);

      colliders.push({
        minX: x - w / 2 - 0.3,
        maxX: x + w / 2 + 0.3,
        minZ: z - d / 2 - 0.3,
        maxZ: z + d / 2 + 0.3,
      });
      signIdx++;
    });

    // Block planter & tree
    addTree(scene, bx, bz, 1.35);
    addTree(scene, bx - 18, bz, 0.9);
    addTree(scene, bx + 18, bz, 0.9);
  });

  // Tall illuminated outer city skyline all around
  let oIdx = 0;
  for (let p = -98; p <= 98; p += 22) {
    [
      [p, -98], [p, 98], [-98, p], [98, p],
    ].forEach(([x, z]) => {
      const w = 15 + (oIdx % 4) * 2.4;
      const d = 14 + ((oIdx + 1) % 3) * 2.4;
      const h = 20 + ((oIdx * 9) % 38);
      const winTex = winTextures[oIdx % winTextures.length];
      const tower = new THREE.Mesh(
        new THREE.BoxGeometry(w, h, d),
        new THREE.MeshBasicMaterial({ map: winTex })
      );
      tower.position.set(x, h / 2, z);
      scene.add(tower);

      if (oIdx % 2 === 0) addTree(scene, x * 0.84, z * 0.84, 1.05);
      oIdx++;
    });
  }

  // Warm streetlamps with glowing bulbs along roads
  const lampGlowMat = new THREE.MeshBasicMaterial({ color: 0xffe8a3 });
  for (let p = -64; p <= 64; p += 32) {
    [[p, -73], [p, 73], [-73, p], [73, p], [p, -10], [p, 10]].forEach(([x, z]) => {
      if (Math.abs(x) < 12 && Math.abs(z) < 12) return;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 7.0, 6), poleMat);
      pole.position.set(x, 3.5, z);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.4, 8, 8), lampGlowMat);
      bulb.position.set(x, 7.1, z);
      scene.add(pole, bulb);
    });
  }

  return { colliders, signalMeshes };
}

function addTree(scene, x, z, scale = 1) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28 * scale, 0.4 * scale, 3.2 * scale, 7),
    new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.9 })
  );
  trunk.position.y = 1.6 * scale;
  g.add(trunk);

  const foliage1 = new THREE.Mesh(
    new THREE.DodecahedronGeometry(2.1 * scale, 0),
    new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.8 })
  );
  foliage1.position.y = 4.2 * scale;
  const foliage2 = new THREE.Mesh(
    new THREE.DodecahedronGeometry(1.4 * scale, 0),
    new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.8 })
  );
  foliage2.position.set(0.95 * scale, 3.8 * scale, 0.55 * scale);
  g.add(foliage1, foliage2);

  g.position.set(x, 0, z);
  scene.add(g);
}
