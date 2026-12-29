import * as THREE from 'three';
import { CITY_HALF, LOOP_OFFSET, ROAD_LINES, ROAD_WIDTH } from './config.js';

const SHOP_SIGNS = [
  { text: 'SHARMA CHAI', bg: '#f59e0b', fg: '#1e1b18' },
  { text: 'GUPTA SWEETS', bg: '#e11d48', fg: '#fffbeb' },
  { text: 'DARSHINI TIFFIN', bg: '#15803d', fg: '#fef9c3' },
  { text: 'RAJU PUNCTURE', bg: '#2563eb', fg: '#ffffff' },
  { text: 'BIRYANI POINT', bg: '#ea580c', fg: '#fff7ed' },
  { text: 'METRO BAKERY', bg: '#0f766e', fg: '#fef3c7' },
  { text: 'KIRANA MART', bg: '#ca8a04', fg: '#1c1917' },
  { text: 'IDLI EXPRESS', bg: '#dc2626', fg: '#fef9c3' },
];

function createSignTexture(text, bg, fg) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.strokeStyle = fg;
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, c.width - 8, c.height - 8);
  ctx.fillStyle = fg;
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, c.width / 2, c.height / 2 + 2, c.width - 28);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildCity(scene) {
  const colliders = []; // AABBs: { minX, maxX, minZ, maxZ }

  // Warm golden ground plane
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(CITY_HALF * 2 + 120, CITY_HALF * 2 + 120),
    new THREE.MeshStandardMaterial({ color: 0xc8c0a8, roughness: 0.95 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  // Asphalt material
  const roadMat = new THREE.MeshStandardMaterial({ color: 0x353b45, roughness: 0.9 });
  const dashMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
  const yellowMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
  const curbMat = new THREE.MeshStandardMaterial({ color: 0xd6d3c9, roughness: 0.9 });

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

    // Center dashed lines
    for (let p = -LOOP_OFFSET; p <= LOOP_OFFSET; p += 10) {
      if (ROAD_LINES.some((r) => Math.abs(p - r) < ROAD_WIDTH * 0.6)) continue;
      const dH = new THREE.Mesh(new THREE.BoxGeometry(4.5, 0.02, 0.35), dashMat);
      dH.position.set(p, 0.075, coord);
      scene.add(dH);

      const dV = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.02, 4.5), dashMat);
      dV.position.set(coord, 0.075, p);
      scene.add(dV);
    }
  });

  // Zebra crossings around the central (0,0) signal junction
  const zOffset = ROAD_WIDTH * 0.68;
  for (let i = -3; i <= 3; i++) {
    const s = i * 2.0;
    const zN = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.02, 2.8), dashMat);
    zN.position.set(s, 0.085, -zOffset);
    const zS = zN.clone(); zS.position.z = zOffset;
    const zE = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.02, 1.0), dashMat);
    zE.position.set(zOffset, 0.085, s);
    const zW = zE.clone(); zW.position.x = -zOffset;
    scene.add(zN, zS, zE, zW);
  }

  // Central traffic signal poles & controllable lights
  const signalMeshes = [];
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.7 });
  [
    [10, 10], [-10, 10], [10, -10], [-10, -10],
  ].forEach(([x, z]) => {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 7.2, 8), poleMat);
    pole.position.set(x, 3.6, z);
    scene.add(pole);

    const box = new THREE.Mesh(new THREE.BoxGeometry(0.95, 2.3, 0.95), new THREE.MeshStandardMaterial({ color: 0x0f172a }));
    box.position.set(x, 6.4, z);
    scene.add(box);

    const red = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.42, 12), new THREE.MeshBasicMaterial({ color: 0x450a0a }));
    red.position.set(x, 7.1, z);
    const yellow = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.42, 12), new THREE.MeshBasicMaterial({ color: 0x422006 }));
    yellow.position.set(x, 6.4, z);
    const green = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.42, 12), new THREE.MeshBasicMaterial({ color: 0x052e16 }));
    green.position.set(x, 5.7, z);
    scene.add(red, yellow, green);
    signalMeshes.push({ red, yellow, green });
  });

  // 4 inner city blocks (between roads ±64 and 0)
  const blockCenters = [
    [-32, -32], [32, -32], [-32, 32], [32, 32],
  ];
  const buildingPalette = [0xfef3c7, 0xfed7aa, 0xfecaca, 0xd9f99d, 0xbfdbfe, 0xfde68a, 0xe5e7eb, 0xfbcfe8];
  const awningColors = [0xdc2626, 0x0284c7, 0x16a34a, 0xea580c, 0xd97706];

  let signIdx = 0;
  blockCenters.forEach(([bx, bz]) => {
    // Raised footpath slab
    const slab = new THREE.Mesh(new THREE.BoxGeometry(44, 0.28, 44), curbMat);
    slab.position.set(bx, 0.14, bz);
    slab.receiveShadow = true;
    scene.add(slab);

    // 4 colorful Indian shopfront buildings per block
    const offsets = [[-11, -11], [11, -11], [-11, 11], [11, 11]];
    offsets.forEach(([ox, oz], idx) => {
      const w = 13 + ((signIdx + idx) % 3) * 1.4;
      const d = 13 + ((signIdx + idx * 2) % 3) * 1.2;
      const h = 9 + ((signIdx * 3 + idx * 5) % 14);
      const x = bx + ox;
      const z = bz + oz;

      const color = buildingPalette[(signIdx + idx) % buildingPalette.length];
      const bldg = new THREE.Mesh(
        new THREE.BoxGeometry(w, h, d),
        new THREE.MeshStandardMaterial({ color, roughness: 0.78 })
      );
      bldg.position.set(x, h / 2 + 0.25, z);
      bldg.castShadow = true;
      bldg.receiveShadow = true;
      scene.add(bldg);

      // Roof parapet rim
      const roof = new THREE.Mesh(
        new THREE.BoxGeometry(w + 0.5, 0.7, d + 0.5),
        new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.9 })
      );
      roof.position.set(x, h + 0.5, z);
      scene.add(roof);

      // Awning facing nearest outer road
      const awningColor = awningColors[signIdx % awningColors.length];
      const faceZ = oz < 0 ? -1 : 1;
      const awning = new THREE.Mesh(
        new THREE.BoxGeometry(w * 0.78, 0.25, 2.2),
        new THREE.MeshStandardMaterial({ color: awningColor, roughness: 0.65 })
      );
      awning.position.set(x, 3.6, z + faceZ * (d / 2 + 0.9));
      awning.rotation.x = faceZ * 0.22;
      scene.add(awning);

      // Desi signboard
      const signInfo = SHOP_SIGNS[signIdx % SHOP_SIGNS.length];
      const signTex = createSignTexture(signInfo.text, signInfo.bg, signInfo.fg);
      const sign = new THREE.Mesh(
        new THREE.BoxGeometry(Math.min(w * 0.8, 9), 1.9, 0.2),
        new THREE.MeshBasicMaterial({ map: signTex })
      );
      sign.position.set(x, 5.2, z + faceZ * (d / 2 + 0.14));
      scene.add(sign);

      // Simple windows row
      const winMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.2, metalness: 0.4 });
      if (h > 10) {
        const winRow = new THREE.Mesh(new THREE.BoxGeometry(w * 0.72, 1.4, d + 0.15), winMat);
        winRow.position.set(x, 8.2, z);
        scene.add(winRow);
      }

      colliders.push({
        minX: x - w / 2 - 0.3,
        maxX: x + w / 2 + 0.3,
        minZ: z - d / 2 - 0.3,
        maxZ: z + d / 2 + 0.3,
      });
      signIdx++;
    });

    // Center courtyard neem tree
    addTree(scene, bx, bz, 1.25);
  });

  // Outer perimeter colorful city skyline & trees (so outer roads never look empty!)
  const skyColors = [0xfde68a, 0xfed7aa, 0xfecaca, 0xbfdbfe, 0xd9f99d, 0xe2e8f0, 0xfbcfe8, 0xfef3c7];
  const winMatOuter = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.25, metalness: 0.35 });
  let oIdx = 0;
  for (let p = -92; p <= 92; p += 23) {
    const spots = [
      [p, -95, 0],
      [p, 95, Math.PI],
      [-95, p, Math.PI / 2],
      [95, p, -Math.PI / 2],
    ];
    spots.forEach(([x, z]) => {
      if (oIdx % 3 === 0) {
        addTree(scene, x * 0.9, z * 0.9, 1.15);
      }
      const w = 15 + (oIdx % 4) * 2.2;
      const d = 14 + ((oIdx + 2) % 3) * 2.4;
      const h = 11 + ((oIdx * 7) % 22);
      const col = skyColors[oIdx % skyColors.length];
      const b = new THREE.Mesh(
        new THREE.BoxGeometry(w, h, d),
        new THREE.MeshStandardMaterial({ color: col, roughness: 0.8 })
      );
      b.position.set(x, h / 2, z);
      b.receiveShadow = true;
      scene.add(b);

      // Roof cap
      const cap = new THREE.Mesh(
        new THREE.BoxGeometry(w + 0.6, 0.75, d + 0.6),
        new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.9 })
      );
      cap.position.set(x, h + 0.35, z);
      scene.add(cap);

      // Window band
      const band = new THREE.Mesh(new THREE.BoxGeometry(w + 0.16, 1.4, d + 0.16), winMatOuter);
      band.position.set(x, Math.min(h - 3, 7.5), z);
      scene.add(band);

      oIdx++;
    });
  }

  // Glowing golden sun disc on the horizon
  const sunDisc = new THREE.Mesh(
    new THREE.SphereGeometry(14, 20, 20),
    new THREE.MeshBasicMaterial({ color: 0xfff3b0 })
  );
  sunDisc.position.set(130, 58, -145);
  scene.add(sunDisc);

  // Streetlamps along outer loop edges
  const lampHeadMat = new THREE.MeshBasicMaterial({ color: 0xfff7cc });
  for (let p = -64; p <= 64; p += 32) {
    [[p, -74], [p, 74], [-74, p], [74, p]].forEach(([x, z]) => {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 6.8, 6), poleMat);
      pole.position.set(x, 3.4, z);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), lampHeadMat);
      bulb.position.set(x, 6.9, z);
      scene.add(pole, bulb);
    });
  }

  // Yellow/black road perimeter bollards (visual cue for arena boundary)
  const bollardGeo = new THREE.CylinderGeometry(0.32, 0.36, 1.4, 8);
  for (let p = -80; p <= 80; p += 16) {
    [[p, -78], [p, 78], [-78, p], [78, p]].forEach(([x, z], i) => {
      if (ROAD_LINES.some((r) => Math.abs((i < 2 ? x : z) - r) < 8)) return;
      const b = new THREE.Mesh(bollardGeo, i % 2 === 0 ? yellowMat : poleMat);
      b.position.set(x, 0.7, z);
      scene.add(b);
    });
  }

  // Festive overhead bunting across central road approaches
  const buntingColors = [0xff6b2b, 0xfacc15, 0x10b981, 0xe11d48, 0x3b82f6];
  [[0, -28, 0], [0, 28, 0], [-28, 0, Math.PI / 2], [28, 0, Math.PI / 2]].forEach(([x, z, rot]) => {
    const group = new THREE.Group();
    group.position.set(x, 7.6, z);
    group.rotation.y = rot;
    const rope = new THREE.Mesh(new THREE.BoxGeometry(ROAD_WIDTH + 2, 0.08, 0.08), poleMat);
    group.add(rope);
    for (let i = -6; i <= 6; i++) {
      const flag = new THREE.Mesh(
        new THREE.ConeGeometry(0.45, 0.9, 3),
        new THREE.MeshBasicMaterial({ color: buntingColors[Math.abs(i) % buntingColors.length] })
      );
      flag.rotation.z = Math.PI;
      flag.position.set(i * 1.25, -0.45, 0);
      group.add(flag);
    }
    scene.add(group);
  });

  // Boundary clamp walls (invisible)
  return { colliders, signalMeshes };
}

function addTree(scene, x, z, scale = 1) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32 * scale, 0.45 * scale, 3.2 * scale, 7),
    new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 })
  );
  trunk.position.y = 1.6 * scale;
  g.add(trunk);

  const foliageMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.8 });
  const c1 = new THREE.Mesh(new THREE.DodecahedronGeometry(2.2 * scale, 0), foliageMat);
  c1.position.y = 4.2 * scale;
  c1.castShadow = true;
  const c2 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.5 * scale, 0), new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.8 }));
  c2.position.set(1.0 * scale, 3.8 * scale, 0.6 * scale);
  g.add(c1, c2);

  g.position.set(x, 0, z);
  scene.add(g);
}
