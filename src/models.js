import * as THREE from 'three';

function makeMat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: opts.roughness ?? 0.65,
    metalness: opts.metalness ?? 0.1,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissiveIntensity ?? 0,
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1,
  });
}

let cachedBeamTex = null;
function getBeamTex() {
  if (cachedBeamTex) return cachedBeamTex;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 256, 0, 0);
  g.addColorStop(0.0, 'rgba(255, 248, 214, 0.72)');
  g.addColorStop(0.45, 'rgba(255, 236, 179, 0.30)');
  g.addColorStop(1.0, 'rgba(255, 236, 179, 0.0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(46, 256);
  ctx.lineTo(82, 256);
  ctx.lineTo(126, 0);
  ctx.lineTo(2, 0);
  ctx.closePath();
  ctx.fill();
  cachedBeamTex = new THREE.CanvasTexture(c);
  cachedBeamTex.colorSpace = THREE.SRGBColorSpace;
  return cachedBeamTex;
}

let cachedTailGlowTex = null;
function getTailGlowTex() {
  if (cachedTailGlowTex) return cachedTailGlowTex;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  g.addColorStop(0.0, 'rgba(255, 55, 95, 0.65)');
  g.addColorStop(0.5, 'rgba(255, 45, 85, 0.22)');
  g.addColorStop(1.0, 'rgba(255, 45, 85, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  cachedTailGlowTex = new THREE.CanvasTexture(c);
  cachedTailGlowTex.colorSpace = THREE.SRGBColorSpace;
  return cachedTailGlowTex;
}

function addHeadlightBeam(parent, length = 11, width = 5.6, zOffset = 1.1) {
  const beam = new THREE.Mesh(
    new THREE.PlaneGeometry(width, length),
    new THREE.MeshBasicMaterial({
      map: getBeamTex(),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      opacity: 0.78,
    })
  );
  beam.rotation.x = -Math.PI / 2;
  beam.position.set(0, 0.11, zOffset + length / 2);
  parent.add(beam);
}

function addTaillightGlow(parent, size = 4.2, zOffset = -2.2) {
  const glow = new THREE.Mesh(
    new THREE.PlaneGeometry(size, size),
    new THREE.MeshBasicMaterial({
      map: getTailGlowTex(),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      opacity: 0.85,
    })
  );
  glow.rotation.x = -Math.PI / 2;
  glow.position.set(0, 0.1, zOffset);
  parent.add(glow);
}

export function createScooterMesh(squad) {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  addHeadlightBeam(root, 12.5, 6.2, 0.9);
  addTaillightGlow(root, 4.4, -2.0);

  const primary = makeMat(squad.color, { roughness: 0.4, metalness: 0.15 });
  const accent = makeMat(squad.accent, { roughness: 0.5 });
  const dark = makeMat(0x1f2937, { roughness: 0.8 });
  const chrome = makeMat(0xe2e8f0, { metalness: 0.7, roughness: 0.25 });
  const skin = makeMat(0xd99b66, { roughness: 0.7 });

  // Ground shadow blob (cheap & crisp on mobile)
  const shadowGeo = new THREE.CircleGeometry(1.4, 16);
  const shadowMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28, depthWrite: false });
  const shadow = new THREE.Mesh(shadowGeo, shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.04;
  root.add(shadow);

  // Wheels
  const wheelGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.24, 12);
  wheelGeo.rotateZ(Math.PI / 2);
  const frontWheel = new THREE.Mesh(wheelGeo, dark);
  frontWheel.position.set(0, 0.38, 0.92);
  bodyPivot.add(frontWheel);

  const rearWheel = new THREE.Mesh(wheelGeo, dark);
  rearWheel.position.set(0, 0.38, -0.82);
  bodyPivot.add(rearWheel);

  // Floorboard
  const floor = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.16, 1.5), dark);
  floor.position.set(0, 0.44, 0.05);
  bodyPivot.add(floor);

  // Front apron / shield
  const apron = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.92, 0.32), primary);
  apron.position.set(0, 0.88, 0.78);
  apron.rotation.x = -0.18;
  apron.castShadow = true;
  bodyPivot.add(apron);

  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.78, 0.34), accent);
  stripe.position.set(0, 0.88, 0.79);
  stripe.rotation.x = -0.18;
  bodyPivot.add(stripe);

  // Headlight
  const headlight = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 10, 10),
    makeMat(0xfff7cc, { emissive: 0xffe066, emissiveIntensity: 0.9 })
  );
  headlight.position.set(0, 1.24, 0.84);
  bodyPivot.add(headlight);

  // Rear body cowling
  const rear = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.62, 1.15), primary);
  rear.position.set(0, 0.78, -0.58);
  rear.castShadow = true;
  bodyPivot.add(rear);

  // Taillight
  const tail = new THREE.Mesh(
    new THREE.BoxGeometry(0.38, 0.14, 0.08),
    makeMat(0xff2e44, { emissive: 0xff1122, emissiveIntensity: 0.8 })
  );
  tail.position.set(0, 0.84, -1.16);
  bodyPivot.add(tail);

  // Seat
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.16, 0.9), dark);
  seat.position.set(0, 1.12, -0.45);
  bodyPivot.add(seat);

  // Handlebar
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.55, 8), chrome);
  stem.position.set(0, 1.32, 0.62);
  bodyPivot.add(stem);
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.05, 8), dark);
  bar.rotation.z = Math.PI / 2;
  bar.position.set(0, 1.54, 0.62);
  bodyPivot.add(bar);

  // Rider torso
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.78, 0.42), primary);
  torso.position.set(0, 1.58, -0.2);
  torso.rotation.x = 0.22;
  torso.castShadow = true;
  bodyPivot.add(torso);

  // Rider delivery backpack box
  const bag = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.76, 0.58), accent);
  bag.position.set(0, 1.66, -0.68);
  bag.castShadow = true;
  bodyPivot.add(bag);

  // Rider legs
  const legGeo = new THREE.BoxGeometry(0.22, 0.58, 0.26);
  const leftLeg = new THREE.Mesh(legGeo, dark);
  leftLeg.position.set(-0.28, 0.96, 0.24);
  leftLeg.rotation.x = -0.35;
  bodyPivot.add(leftLeg);
  const rightLeg = new THREE.Mesh(legGeo, dark);
  rightLeg.position.set(0.28, 0.96, 0.24);
  rightLeg.rotation.x = -0.35;
  bodyPivot.add(rightLeg);

  // Helmet & visor
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 12), primary);
  head.position.set(0, 2.18, -0.02);
  head.castShadow = true;
  bodyPivot.add(head);

  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.16), dark);
  visor.position.set(0, 2.16, 0.22);
  bodyPivot.add(visor);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.14, 8), skin);
  neck.position.set(0, 1.94, -0.08);
  bodyPivot.add(neck);

  // Punch arm pivot (swings out on punch!)
  const armPivot = new THREE.Group();
  armPivot.position.set(0.42, 1.72, -0.06);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.78), primary);
  arm.position.set(0, 0, 0.36);
  const glove = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 10), makeMat(0xffe066));
  glove.position.set(0, 0, 0.76);
  armPivot.add(arm, glove);
  bodyPivot.add(armPivot);

  // Carried parcel indicator (shown when this rider holds the shared parcel!)
  const carriedParcel = createParcelCore();
  carriedParcel.scale.setScalar(0.85);
  carriedParcel.position.set(0, 2.95, -0.1);
  carriedParcel.visible = false;
  root.add(carriedParcel);

  // Golden shield bubble
  const shieldBubble = new THREE.Mesh(
    new THREE.SphereGeometry(1.75, 16, 12),
    makeMat(0x22c55e, {
      transparent: true,
      opacity: 0.26,
      emissive: 0x22c55e,
      emissiveIntensity: 0.45,
      roughness: 0.1,
    })
  );
  shieldBubble.position.y = 1.25;
  shieldBubble.visible = false;
  root.add(shieldBubble);

  return {
    root,
    bodyPivot,
    frontWheel,
    rearWheel,
    armPivot,
    carriedParcel,
    shieldBubble,
  };
}

export function createAutoRickshawMesh() {
  const g = new THREE.Group();
  addHeadlightBeam(g, 10, 5.2, 1.8);
  const yellow = makeMat(0xfacc15, { roughness: 0.45 });
  const green = makeMat(0x15803d, { roughness: 0.55 });
  const dark = makeMat(0x1f2937, { roughness: 0.85 });
  const glass = makeMat(0x93c5fd, { transparent: true, opacity: 0.55, roughness: 0.15 });

  // Lower green body
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.9, 3.0), green);
  base.position.y = 0.82;
  base.castShadow = true;
  g.add(base);

  // Upper yellow canopy
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.95, 2.5), yellow);
  canopy.position.set(0, 1.72, -0.2);
  canopy.castShadow = true;
  g.add(canopy);

  // Windshield
  const shield = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.72, 0.08), glass);
  shield.position.set(0, 1.66, 1.06);
  g.add(shield);

  // Rounded front nose
  const nose = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.55, 0.55), yellow);
  nose.position.set(0, 0.95, 1.55);
  g.add(nose);

  // Headlight
  const hl = new THREE.Mesh(
    new THREE.SphereGeometry(0.18, 8, 8),
    makeMat(0xfff7cc, { emissive: 0xffe066, emissiveIntensity: 0.8 })
  );
  hl.position.set(0, 0.95, 1.82);
  g.add(hl);

  // 3 wheels
  const wheelGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.25, 10);
  wheelGeo.rotateZ(Math.PI / 2);
  const wF = new THREE.Mesh(wheelGeo, dark);
  wF.position.set(0, 0.36, 1.28);
  const wL = new THREE.Mesh(wheelGeo, dark);
  wL.position.set(-0.92, 0.36, -0.95);
  const wR = new THREE.Mesh(wheelGeo, dark);
  wR.position.set(0.92, 0.36, -0.95);
  g.add(wF, wL, wR);

  return g;
}

export function createCarMesh(color = 0xef4444) {
  const g = new THREE.Group();
  addHeadlightBeam(g, 11.5, 5.8, 2.0);
  const paint = makeMat(color, { roughness: 0.35, metalness: 0.2 });
  const dark = makeMat(0x1e293b, { roughness: 0.85 });
  const glass = makeMat(0xbfdbfe, { transparent: true, opacity: 0.6, roughness: 0.1 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.78, 4.1), paint);
  body.position.y = 0.78;
  body.castShadow = true;
  g.add(body);

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.66, 2.2), paint);
  cabin.position.set(0, 1.45, -0.15);
  cabin.castShadow = true;
  g.add(cabin);

  const winFront = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.5, 0.08), glass);
  winFront.position.set(0, 1.44, 0.96);
  g.add(winFront);

  const winBack = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.5, 0.08), glass);
  winBack.position.set(0, 1.44, -1.26);
  g.add(winBack);

  const wheelGeo = new THREE.CylinderGeometry(0.4, 0.4, 0.28, 10);
  wheelGeo.rotateZ(Math.PI / 2);
  [[-1.02, 1.25], [1.02, 1.25], [-1.02, -1.25], [1.02, -1.25]].forEach(([x, z]) => {
    const w = new THREE.Mesh(wheelGeo, dark);
    w.position.set(x, 0.4, z);
    g.add(w);
  });

  return g;
}

export function createParcelCore() {
  const g = new THREE.Group();
  const box = new THREE.Mesh(
    new THREE.BoxGeometry(1.15, 0.92, 1.15),
    makeMat(0xd9944e, { emissive: 0xb45309, emissiveIntensity: 0.25, roughness: 0.75 })
  );
  box.castShadow = true;
  g.add(box);

  const tape1 = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.14, 0.28), makeMat(0xfde047, { emissive: 0xfacc15, emissiveIntensity: 0.5 }));
  tape1.position.y = 0.42;
  g.add(tape1);

  const tape2 = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.95, 1.18), makeMat(0xfde047, { emissive: 0xfacc15, emissiveIntensity: 0.3 }));
  g.add(tape2);

  return g;
}

export function createParcelPickup() {
  const g = new THREE.Group();
  const core = createParcelCore();
  core.position.y = 1.45;
  g.add(core);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(1.3, 1.75, 24),
    new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.1;
  g.add(ring);

  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.45, 1.25, 22, 16, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false })
  );
  beam.position.y = 11;
  g.add(beam);

  return { group: g, core, ring, beam };
}

export function createDropZoneMarker() {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(3.4, 4.4, 32),
    new THREE.MeshBasicMaterial({ color: 0x10b981, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.12;
  g.add(ring);

  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(1.2, 3.6, 36, 20, 1, true),
    new THREE.MeshBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false })
  );
  beam.position.y = 18;
  g.add(beam);

  const pin = new THREE.Mesh(
    new THREE.OctahedronGeometry(1.4, 0),
    makeMat(0x10b981, { emissive: 0x10b981, emissiveIntensity: 0.65 })
  );
  pin.position.y = 7.5;
  g.add(pin);

  return { group: g, ring, beam, pin };
}

export function createPowerupMesh(type) {
  const g = new THREE.Group();
  const inner = new THREE.Group();
  inner.position.y = 1.25;
  g.add(inner);

  if (type.id === 'chai') {
    // Classic glass cutting chai cup
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.3, 0.78, 10), makeMat(0xf59e0b, { emissive: 0xd97706, emissiveIntensity: 0.45 }));
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.12, 10), makeMat(0xfef3c7));
    rim.position.y = 0.38;
    inner.add(cup, rim);
  } else if (type.id === 'chappal') {
    // Iconic blue-white Hawai Chappal
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.14, 1.15), makeMat(0xf8fafc, { emissive: 0x38bdf8, emissiveIntensity: 0.25 }));
    const strapL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.18, 0.48), makeMat(0x0284c7));
    strapL.position.set(-0.14, 0.12, 0.08);
    strapL.rotation.y = 0.45;
    const strapR = strapL.clone();
    strapR.position.x = 0.14;
    strapR.rotation.y = -0.45;
    inner.add(sole, strapL, strapR);
  } else if (type.id === 'bomb') {
    // Red Sutli Bomb with spark
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.72, 12), makeMat(0xef4444, { emissive: 0x991b1b, emissiveIntensity: 0.4 }));
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.1, 12), makeMat(0x16a34a));
    cap.position.y = 0.36;
    const spark = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), makeMat(0xfde047, { emissive: 0xfacc15, emissiveIntensity: 1.2 }));
    spark.position.y = 0.62;
    inner.add(body, cap, spark);
  } else {
    // Gold helmet shield
    const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.55, 0), makeMat(0x22c55e, { emissive: 0x16a34a, emissiveIntensity: 0.5 }));
    inner.add(orb);
  }

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.85, 1.12, 20),
    new THREE.MeshBasicMaterial({ color: type.color, side: THREE.DoubleSide, transparent: true, opacity: 0.7 })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.08;
  g.add(ring);

  return { group: g, inner, ring };
}

export function createProjectileMesh(kind) {
  const g = new THREE.Group();
  if (kind === 'chappal') {
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.14, 1.1), makeMat(0xf8fafc, { emissive: 0x38bdf8, emissiveIntensity: 0.3 }));
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.18, 0.32), makeMat(0x0284c7));
    strap.position.set(0, 0.12, 0.12);
    g.add(sole, strap);
  } else {
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.44, 10, 10), makeMat(0xef4444, { emissive: 0xb91c1c, emissiveIntensity: 0.5 }));
    const spark = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), makeMat(0xfde047, { emissive: 0xfacc15, emissiveIntensity: 1.5 }));
    spark.position.y = 0.48;
    g.add(body, spark);
  }
  return g;
}
