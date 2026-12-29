import * as THREE from 'three';
import {
  BOT_NAMES,
  DEATHMATCH_SECONDS,
  DROP_ZONES,
  LOOP_OFFSET,
  POWERUP_SPAWNS,
  POWERUP_TYPES,
  RACE_WIN_DELIVERIES,
  RIDER_RADIUS,
  ROAD_LINES,
  ROAD_WIDTH,
  SQUADS,
} from './config.js';
import { SoundEngine } from './audio.js';
import {
  createAutoRickshawMesh,
  createCarMesh,
  createDropZoneMarker,
  createParcelPickup,
  createPowerupMesh,
  createProjectileMesh,
  createScooterMesh,
} from './models.js';
import { buildCity } from './world.js';

export class GullyKaleshGame {
  constructor(canvas, minimapCanvas, callbacks) {
    this.canvas = canvas;
    this.minimapCanvas = minimapCanvas;
    this.mmCtx = minimapCanvas.getContext('2d');
    this.cb = callbacks; // { onHud, onToast, onMatchEnd }
    this.sound = new SoundEngine();

    this.state = 'menu'; // 'menu' | 'playing' | 'paused' | 'ended'
    this.mode = 'race'; // 'race' | 'deathmatch'
    this.selectedSquadId = SQUADS[0].id;
    this.cameraMode = 0; // 0: Chase, 1: High, 2: Close

    this.input = {
      up: false,
      down: false,
      left: false,
      right: false,
      drift: false,
      spaceHeld: false,
      throwCharge: 0,
      autoAccel: true,
    };

    this.riders = [];
    this.traffic = [];
    this.powerups = [];
    this.projectiles = [];
    this.particles = [];
    this.rings = [];

    this.parcelHolder = null; // rider ref or null
    this.parcelPos = new THREE.Vector3(0, 0, 0);
    this.parcelPickupCooldown = 0;
    this.activeDropZone = DROP_ZONES[0];
    this.lastDropIdx = 0;

    this.matchTimer = DEATHMATCH_SECONDS;
    this.signalTimer = 0;
    this.signalPhase = 'green'; // 'green' | 'yellow' | 'red'
    this.shake = 0;
    this.clock = new THREE.Clock();
    this.elapsed = 0;
    this.lastHudUpdate = 0;

    this._initScene();
    this._initEntities();
    this._animate();
  }

  _initScene() {
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;

    this.scene = new THREE.Scene();
    // Deep twilight Bengaluru dusk sky & purple-indigo haze
    this.scene.background = new THREE.Color(0x241c4a);
    this.scene.fog = new THREE.FogExp2(0x3a2857, 0.0058);

    this.camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.5, 400);
    this.camera.position.set(0, 12, 52);

    // Twilight Lighting
    const hemi = new THREE.HemisphereLight(0x9b8ec4, 0x26293d, 0.95);
    this.scene.add(hemi);

    const moon = new THREE.DirectionalLight(0xfde68a, 1.05);
    moon.position.set(55, 85, 40);
    moon.castShadow = true;
    moon.shadow.mapSize.set(1024, 1024);
    moon.shadow.camera.left = -100;
    moon.shadow.camera.right = 100;
    moon.shadow.camera.top = 100;
    moon.shadow.camera.bottom = -100;
    moon.shadow.camera.near = 20;
    moon.shadow.camera.far = 230;
    this.scene.add(moon);

    const city = buildCity(this.scene);
    this.colliders = city.colliders;
    this.signalMeshes = city.signalMeshes;

    // Parcel & Drop Zone markers
    this.parcelMesh = createParcelPickup();
    this.scene.add(this.parcelMesh.group);

    this.dropMarker = createDropZoneMarker();
    this.scene.add(this.dropMarker.group);

    this._handleResize();
    window.addEventListener('resize', () => this._handleResize());
  }

  _handleResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  _initEntities() {
    this._buildTraffic();
    this._buildPowerups();
    this._spawnRiders();
    this._resetParcel(true);
  }

  _buildTraffic() {
    // 6 Auto-rickshaws & cars driving clockwise/counterclockwise on outer loop ±64
    const specs = [
      { kind: 'auto', offset: 0, dir: 1, lane: 3.6, speed: 13 },
      { kind: 'auto', offset: 140, dir: 1, lane: 3.6, speed: 12.5 },
      { kind: 'auto', offset: 290, dir: -1, lane: -3.6, speed: 11.5 },
      { kind: 'car', color: 0xef4444, offset: 70, dir: 1, lane: 3.6, speed: 16.5 },
      { kind: 'car', color: 0x3b82f6, offset: 210, dir: -1, lane: -3.6, speed: 15.5 },
      { kind: 'car', color: 0xffffff, offset: 370, dir: -1, lane: -3.6, speed: 17 },
    ];
    const loopLen = LOOP_OFFSET * 8; // perimeter of 128x128 square = 512

    specs.forEach((s) => {
      const mesh = s.kind === 'auto' ? createAutoRickshawMesh() : createCarMesh(s.color);
      this.scene.add(mesh);
      this.traffic.push({
        ...s,
        mesh,
        s: s.offset % loopLen,
        loopLen,
        x: 0,
        z: 0,
        heading: 0,
      });
    });
  }

  _buildPowerups() {
    POWERUP_SPAWNS.forEach((pos, i) => {
      const type = POWERUP_TYPES[i % POWERUP_TYPES.length];
      const visual = createPowerupMesh(type);
      visual.group.position.set(pos.x, 0, pos.z);
      this.scene.add(visual.group);
      this.powerups.push({
        x: pos.x,
        z: pos.z,
        type,
        visual,
        active: true,
        respawnTimer: 0,
      });
    });
  }

  _spawnRiders() {
    // Clear existing rider meshes
    this.riders.forEach((r) => this.scene.remove(r.mesh.root));
    this.riders = [];

    const playerSquad = SQUADS.find((s) => s.id === this.selectedSquadId) || SQUADS[0];
    const botSquads = SQUADS.filter((s) => s.id !== playerSquad.id);

    // Iconic 6-rider starting pack behind the zebra crossing (z=31) facing HSR LAYOUT & Metro viaduct!
    const spawns = [
      { x: 0, z: 39, angle: Math.PI },     // YOU (back center hero view)
      { x: -5.4, z: 33.5, angle: Math.PI }, // Left flank
      { x: 5.4, z: 33.5, angle: Math.PI },  // Right flank
      { x: 0, z: 27.5, angle: Math.PI },    // Front center
      { x: -5.0, z: 23.0, angle: Math.PI }, // Front left
      { x: 5.0, z: 23.0, angle: Math.PI },  // Front right
    ];

    const roster = [
      { name: 'YOU', squad: playerSquad, isPlayer: true },
      ...botSquads.map((sq, i) => ({ name: BOT_NAMES[i] || `Rider_${i + 1}`, squad: sq, isPlayer: false })),
    ];

    roster.forEach((info, i) => {
      const mesh = createScooterMesh(info.squad);
      const sp = spawns[i];
      mesh.root.position.set(sp.x, 0, sp.z);
      mesh.root.rotation.y = sp.angle;
      this.scene.add(mesh.root);
      this.riders.push({
        id: i,
        name: info.name,
        squad: info.squad,
        isPlayer: info.isPlayer,
        mesh,
        x: sp.x,
        z: sp.z,
        vx: 0,
        vz: 0,
        angle: sp.angle,
        speed: 0,
        boostTimer: 0,
        shieldTimer: 0,
        stunTimer: 0,
        challanTimer: 0,
        challanCooldown: 0,
        punchTimer: 0,
        punchCooldown: 0,
        driftCharge: 0,
        heldPowerup: null,
        deliveries: 0,
        holdTime: 0,
        aiDecisionTimer: 0,
        aiTargetOffset: (Math.random() - 0.5) * 4,
      });
    });

    this.player = this.riders[0];
  }

  _resetParcel(toCenter = false) {
    this.parcelHolder = null;
    this.parcelPickupCooldown = 0.6;
    if (toCenter) {
      this.parcelPos.set(0, 0, 0);
    } else {
      // Pick a random road spot away from drop zone
      const sp = POWERUP_SPAWNS[Math.floor(Math.random() * POWERUP_SPAWNS.length)];
      this.parcelPos.set(sp.x, 0, sp.z);
    }
    this.parcelMesh.group.position.copy(this.parcelPos);
    this.parcelMesh.group.visible = true;
    this._pickNewDropZone();
  }

  _pickNewDropZone() {
    let idx = Math.floor(Math.random() * DROP_ZONES.length);
    if (idx === this.lastDropIdx) idx = (idx + 1) % DROP_ZONES.length;
    this.lastDropIdx = idx;
    this.activeDropZone = DROP_ZONES[idx];
    this.dropMarker.group.position.set(this.activeDropZone.x, 0, this.activeDropZone.z);
    this.dropMarker.group.visible = this.mode === 'race';
  }

  setSquad(squadId) {
    this.selectedSquadId = squadId;
    if (this.state === 'menu') {
      this._spawnRiders();
    }
  }

  setMode(mode) {
    this.mode = mode;
    this.dropMarker.group.visible = this.mode === 'race';
  }

  startMatch() {
    this.sound.unlock();
    this._clearProjectiles();
    this._spawnRiders();
    this.powerups.forEach((p) => {
      p.active = true;
      p.respawnTimer = 0;
      p.visual.group.visible = true;
    });
    this._resetParcel(true);
    this.matchTimer = DEATHMATCH_SECONDS;
    this.signalTimer = 0;
    this.signalPhase = 'green';
    this.state = 'playing';
    this.input.throwCharge = 0;
    this.input.spaceHeld = false;
    this.sound.horn();
    this.cb.onToast?.(this.mode === 'race' ? 'PARCEL PAKDO & DELIVER KARO!' : 'PARCEL SABSE ZYADA HOLD KARO!', '#facc15');
  }

  togglePause() {
    if (this.state === 'playing') {
      this.state = 'paused';
      this.sound.updateEngine(0, false);
    } else if (this.state === 'paused') {
      this.state = 'playing';
    }
    return this.state;
  }

  returnToMenu() {
    this.state = 'menu';
    this.sound.updateEngine(0, false);
    this._clearProjectiles();
    this._spawnRiders();
    this._resetParcel(true);
  }

  cycleCamera() {
    this.cameraMode = (this.cameraMode + 1) % 3;
    const names = ['Chase Cam', 'High Action', 'Close Cam'];
    this.cb.onToast?.(names[this.cameraMode], '#e2e8f0');
  }

  honk() {
    this.sound.unlock();
    this.sound.horn();
    this.cb.onToast?.('PEEP PEEP!', '#fde047');
  }

  handleSpaceDown() {
    if (this.state !== 'playing') return;
    this.sound.unlock();
    if (!this.input.spaceHeld) {
      this.input.spaceHeld = true;
      this.input.throwCharge = 0;
    }
  }

  handleSpaceUp() {
    if (this.state !== 'playing' || !this.input.spaceHeld) {
      this.input.spaceHeld = false;
      this.input.throwCharge = 0;
      return;
    }
    const charge = this.input.throwCharge;
    this.input.spaceHeld = false;
    this.input.throwCharge = 0;

    if (this.player.heldPowerup && charge > 0.12) {
      this._throwWeapon(this.player, this.player.heldPowerup.id, Math.min(1, charge));
      this.player.heldPowerup = null;
    } else if (this.player.heldPowerup && charge <= 0.12) {
      // Quick tap with throwable = instant forward toss
      this._throwWeapon(this.player, this.player.heldPowerup.id, 0.55);
      this.player.heldPowerup = null;
    } else {
      this._doPunch(this.player);
    }
  }

  _clearProjectiles() {
    this.projectiles.forEach((p) => this.scene.remove(p.mesh));
    this.projectiles = [];
    this.particles.forEach((pt) => this.scene.remove(pt.mesh));
    this.particles = [];
    this.rings.forEach((rg) => this.scene.remove(rg.mesh));
    this.rings = [];
  }

  _spawnBurst(x, y, z, color, count = 10, speed = 8, size = 0.28) {
    const geo = new THREE.BoxGeometry(size, size, size);
    const mat = new THREE.MeshBasicMaterial({ color });
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      const a = Math.random() * Math.PI * 2;
      const up = 2 + Math.random() * speed * 0.7;
      const spd = 2 + Math.random() * speed;
      this.scene.add(m);
      this.particles.push({
        mesh: m,
        vx: Math.cos(a) * spd,
        vy: up,
        vz: Math.sin(a) * spd,
        life: 0.4 + Math.random() * 0.45,
        maxLife: 0.85,
      });
    }
  }

  _spawnRing(x, z, color, maxRadius = 8) {
    const mesh = new THREE.Mesh(
      new THREE.RingGeometry(0.6, 1.1, 24),
      new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, 0.16, z);
    this.scene.add(mesh);
    this.rings.push({ mesh, life: 0.42, maxLife: 0.42, maxRadius });
  }

  _doPunch(attacker) {
    if (attacker.punchCooldown > 0 || attacker.stunTimer > 0) return;
    attacker.punchTimer = 0.26;
    attacker.punchCooldown = 0.42;
    if (attacker.isPlayer) this.sound.punch();

    const fx = Math.sin(attacker.angle);
    const fz = Math.cos(attacker.angle);
    const punchX = attacker.x + fx * 2.1;
    const punchZ = attacker.z + fz * 2.1;

    this.riders.forEach((target) => {
      if (target === attacker) return;
      const dx = target.x - punchX;
      const dz = target.z - punchZ;
      const dist = Math.hypot(dx, dz);
      if (dist < 3.4) {
        this._hitRider(target, attacker, fx * 18, fz * 18, 'BONK!');
      }
    });
  }

  _throwWeapon(attacker, kind, power = 0.65) {
    if (attacker.isPlayer) this.sound.throwSwoosh();
    const fx = Math.sin(attacker.angle);
    const fz = Math.cos(attacker.angle);
    const speed = kind === 'chappal' ? 38 + power * 18 : 24 + power * 18;
    const vy = kind === 'chappal' ? 4.2 : 11 + power * 5;
    const mesh = createProjectileMesh(kind);
    mesh.position.set(attacker.x + fx * 1.6, 1.8, attacker.z + fz * 1.6);
    this.scene.add(mesh);
    this.projectiles.push({
      kind,
      owner: attacker,
      mesh,
      vx: fx * speed,
      vy,
      vz: fz * speed,
      life: kind === 'chappal' ? 1.5 : 1.7,
    });
  }

  _hitRider(target, attacker, knockX, knockZ, label = 'BONK!') {
    if (target.shieldTimer > 0) {
      target.shieldTimer = 0;
      target.mesh.shieldBubble.visible = false;
      this._spawnBurst(target.x, 1.8, target.z, 0x22c55e, 12, 9);
      if (target.isPlayer || attacker?.isPlayer) {
        this.cb.onToast?.('SHIELD SAVED!', '#22c55e');
        this.sound.bonk();
      }
      return;
    }

    target.vx += knockX;
    target.vz += knockZ;
    target.speed *= 0.25;
    target.stunTimer = 0.9;
    this._spawnBurst(target.x, 1.6, target.z, 0xfacc15, 14, 10);
    this._spawnRing(target.x, target.z, 0xf59e0b, 5);

    if (target.isPlayer || attacker?.isPlayer) {
      this.shake = Math.max(this.shake, 0.55);
      this.sound.bonk();
      this.cb.onToast?.(label, '#fb7185');
    }

    // Parcel steal / drop!
    if (this.parcelHolder === target) {
      if (attacker && attacker.stunTimer <= 0 && Math.hypot(attacker.x - target.x, attacker.z - target.z) < 7.5) {
        this.parcelHolder = attacker;
        this.parcelPickupCooldown = 0.5;
        if (attacker.isPlayer) {
          this.sound.parcelGrab();
          this.cb.onToast?.('PARCEL CHHINA!', '#facc15');
        } else if (target.isPlayer) {
          this.cb.onToast?.(`${attacker.name} STOLE IT!`, '#ef4444');
        }
      } else {
        this.parcelHolder = null;
        this.parcelPos.set(target.x + (Math.random() - 0.5) * 4, 0, target.z + (Math.random() - 0.5) * 4);
        this.parcelMesh.group.position.copy(this.parcelPos);
        this.parcelMesh.group.visible = true;
        this.parcelPickupCooldown = 0.7;
      }
    }
  }

  _updateTrafficSignal(dt) {
    this.signalTimer += dt;
    // Cycle: 9s green -> 2.5s yellow -> 5.5s red
    const cycle = this.signalTimer % 17;
    if (cycle < 9) this.signalPhase = 'green';
    else if (cycle < 11.5) this.signalPhase = 'yellow';
    else this.signalPhase = 'red';

    this.signalMeshes.forEach(({ red, yellow, green }) => {
      red.material.color.setHex(this.signalPhase === 'red' ? 0xff2233 : 0x450a0a);
      yellow.material.color.setHex(this.signalPhase === 'yellow' ? 0xfacc15 : 0x422006);
      green.material.color.setHex(this.signalPhase === 'green' ? 0x22c55e : 0x052e16);
    });
  }

  _updateTraffic(dt) {
    const L = LOOP_OFFSET;
    this.traffic.forEach((v) => {
      v.s = (v.s + v.dir * v.speed * dt + v.loopLen) % v.loopLen;
      const segLen = L * 2;
      const seg = Math.floor(v.s / segLen);
      const t = v.s % segLen;
      const lane = v.lane;

      if (seg === 0) {
        // Bottom edge moving +X
        v.x = -L + t;
        v.z = L + lane;
        v.heading = v.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
      } else if (seg === 1) {
        // Right edge moving -Z
        v.x = L + lane;
        v.z = L - t;
        v.heading = v.dir > 0 ? Math.PI : 0;
      } else if (seg === 2) {
        // Top edge moving -X
        v.x = L - t;
        v.z = -L - lane;
        v.heading = v.dir > 0 ? -Math.PI / 2 : Math.PI / 2;
      } else {
        // Left edge moving +Z
        v.x = -L - lane;
        v.z = -L + t;
        v.heading = v.dir > 0 ? 0 : Math.PI;
      }

      v.mesh.position.set(v.x, 0, v.z);
      v.mesh.rotation.y = v.heading;
    });
  }

  _getBotControls(bot, dt) {
    bot.aiDecisionTimer -= dt;
    if (bot.aiDecisionTimer <= 0) {
      bot.aiDecisionTimer = 0.8 + Math.random() * 0.9;
      bot.aiTargetOffset = (Math.random() - 0.5) * 3.5;
    }

    let tx = 0;
    let tz = 0;
    if (this.parcelHolder === bot) {
      if (this.mode === 'race') {
        tx = this.activeDropZone.x;
        tz = this.activeDropZone.z;
      } else {
        // Evade player when holding parcel in Deathmatch
        const dx = bot.x - this.player.x;
        const dz = bot.z - this.player.z;
        const ang = Math.atan2(dx, dz);
        tx = Math.max(-72, Math.min(72, bot.x + Math.sin(ang) * 28));
        tz = Math.max(-72, Math.min(72, bot.z + Math.cos(ang) * 28));
      }
    } else if (this.parcelHolder) {
      tx = this.parcelHolder.x;
      tz = this.parcelHolder.z;
    } else {
      tx = this.parcelPos.x;
      tz = this.parcelPos.z;
    }

    // Simple obstacle avoidance: nudge target along nearest road if building blocks
    const dist = Math.hypot(tx - bot.x, tz - bot.z);
    const desiredAngle = Math.atan2(tx - bot.x, tz - bot.z);
    let diff = desiredAngle - bot.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;

    // Bot combat: punch close parcel holder or throw weapon
    if (this.parcelHolder && this.parcelHolder !== bot) {
      const pd = Math.hypot(this.parcelHolder.x - bot.x, this.parcelHolder.z - bot.z);
      if (pd < 4.5 && Math.random() < dt * 2.5) this._doPunch(bot);
      if (bot.heldPowerup && pd < 26 && Math.abs(diff) < 0.35 && Math.random() < dt * 1.4) {
        this._throwWeapon(bot, bot.heldPowerup.id, 0.7);
        bot.heldPowerup = null;
      }
    }

    return {
      up: dist > 1.5,
      down: false,
      left: diff > 0.14,
      right: diff < -0.14,
      drift: Math.abs(diff) > 1.05 && bot.speed > 14,
    };
  }

  _updateRiders(dt) {
    this.riders.forEach((r) => {
      if (r.boostTimer > 0) r.boostTimer = Math.max(0, r.boostTimer - dt);
      if (r.shieldTimer > 0) r.shieldTimer = Math.max(0, r.shieldTimer - dt);
      if (r.stunTimer > 0) r.stunTimer = Math.max(0, r.stunTimer - dt);
      if (r.challanTimer > 0) r.challanTimer = Math.max(0, r.challanTimer - dt);
      if (r.challanCooldown > 0) r.challanCooldown = Math.max(0, r.challanCooldown - dt);
      if (r.punchTimer > 0) r.punchTimer = Math.max(0, r.punchTimer - dt);
      if (r.punchCooldown > 0) r.punchCooldown = Math.max(0, r.punchCooldown - dt);

      const ctrl = r.isPlayer
        ? { ...this.input, up: this.input.up || (this.input.autoAccel && !this.input.down) }
        : this._getBotControls(r, dt);
      const canDrive = r.stunTimer <= 0 && r.challanTimer <= 0;

      const maxSpeed = (r.isPlayer ? 27 : 22.5) * (r.boostTimer > 0 ? 1.45 : 1) * (this.parcelHolder === r ? 0.96 : 1);
      const accel = (r.boostTimer > 0 ? 52 : 34);

      if (canDrive) {
        if (ctrl.up) r.speed += accel * dt;
        else if (ctrl.down) r.speed -= 28 * dt;
        else r.speed *= Math.pow(0.18, dt);

        r.speed = Math.max(-10, Math.min(maxSpeed, r.speed));

        // Steering
        const steerDir = (ctrl.left ? 1 : 0) - (ctrl.right ? 1 : 0);
        const speedFactor = Math.min(1, Math.abs(r.speed) / 9);
        const reverseSign = r.speed < -0.5 ? -1 : 1;
        const turnRate = ctrl.drift ? 3.45 : 2.55;
        r.angle += steerDir * turnRate * speedFactor * reverseSign * dt;

        // Drift mini-boost charge
        if (ctrl.drift && Math.abs(steerDir) > 0 && r.speed > 14) {
          r.driftCharge = Math.min(1, r.driftCharge + dt * 0.95);
          if (Math.random() < 0.55) {
            this._spawnBurst(r.x - Math.sin(r.angle) * 0.9, 0.25, r.z - Math.cos(r.angle) * 0.9, 0xfde047, 1, 3, 0.16);
          }
        } else {
          if (r.driftCharge >= 0.65) {
            r.boostTimer = Math.max(r.boostTimer, 0.95);
            if (r.isPlayer) {
              this.sound.chaiBoost();
              this.cb.onToast?.('DRIFT BOOST!', '#fde047');
            }
          }
          r.driftCharge = 0;
        }
      } else {
        r.speed *= Math.pow(0.08, dt);
      }

      // Chai boost steam trail
      if (r.boostTimer > 0 && Math.random() < 0.65) {
        this._spawnBurst(r.x - Math.sin(r.angle) * 1.1, 0.9, r.z - Math.cos(r.angle) * 1.1, 0xfef3c7, 1, 2.5, 0.24);
      }

      // Combine forward velocity + knockback velocity
      const fx = Math.sin(r.angle);
      const fz = Math.cos(r.angle);
      r.vx *= Math.pow(0.06, dt);
      r.vz *= Math.pow(0.06, dt);
      r.x += (fx * r.speed + r.vx) * dt;
      r.z += (fz * r.speed + r.vz) * dt;

      // Clamp to outer arena boundary
      const bound = 76;
      if (r.x < -bound) { r.x = -bound; r.speed *= 0.4; }
      if (r.x > bound) { r.x = bound; r.speed *= 0.4; }
      if (r.z < -bound) { r.z = -bound; r.speed *= 0.4; }
      if (r.z > bound) { r.z = bound; r.speed *= 0.4; }

      // Building AABB collisions
      for (const b of this.colliders) {
        const cx = Math.max(b.minX, Math.min(r.x, b.maxX));
        const cz = Math.max(b.minZ, Math.min(r.z, b.maxZ));
        const dx = r.x - cx;
        const dz = r.z - cz;
        const d2 = dx * dx + dz * dz;
        if (d2 < RIDER_RADIUS * RIDER_RADIUS) {
          const d = Math.sqrt(d2) || 0.001;
          const overlap = RIDER_RADIUS - d;
          r.x += (dx / d) * overlap;
          r.z += (dz / d) * overlap;
          r.speed *= 0.55;
        }
      }

      // Traffic vehicle collisions
      for (const v of this.traffic) {
        const dx = r.x - v.x;
        const dz = r.z - v.z;
        const d = Math.hypot(dx, dz);
        if (d < 2.6) {
          const nx = dx / (d || 1);
          const nz = dz / (d || 1);
          r.x += nx * (2.6 - d);
          r.z += nz * (2.6 - d);
          if (Math.abs(r.speed) > 9 && r.isPlayer) {
            this.sound.crash();
            this.shake = Math.max(this.shake, 0.35);
          }
          r.speed *= 0.35;
          r.vx += nx * 8;
          r.vz += nz * 8;
        }
      }

      // Red light CHALAAN check for player at central junction (0,0)
      if (r.isPlayer && this.signalPhase === 'red' && r.challanCooldown <= 0 && r.challanTimer <= 0) {
        if (Math.abs(r.x) < 7.5 && Math.abs(r.z) < 7.5 && Math.abs(r.speed) > 7) {
          r.challanTimer = 1.6;
          r.challanCooldown = 7.0;
          r.speed = 0;
          this.sound.challan();
          this.shake = Math.max(this.shake, 0.4);
          this.cb.onToast?.('CHALAAN! RED LIGHT! 🚨', '#ef4444');
        }
      }

      // Animate mesh
      r.mesh.root.position.set(r.x, 0, r.z);
      r.mesh.root.rotation.y = r.angle;
      const steerLean = ((ctrl.left ? 1 : 0) - (ctrl.right ? 1 : 0)) * (ctrl.drift ? 0.34 : 0.2) * Math.min(1, Math.abs(r.speed) / 15);
      r.mesh.bodyPivot.rotation.z = THREE.MathUtils.lerp(r.mesh.bodyPivot.rotation.z, -steerLean, 0.2);
      r.mesh.bodyPivot.rotation.x = r.stunTimer > 0 ? Math.sin(this.elapsed * 26) * 0.22 : 0;
      r.mesh.frontWheel.rotation.x += r.speed * dt * 1.4;
      r.mesh.rearWheel.rotation.x += r.speed * dt * 1.4;
      r.mesh.armPivot.rotation.x = r.punchTimer > 0 ? -0.35 : 0;
      r.mesh.armPivot.position.z = r.punchTimer > 0 ? 0.65 : -0.06;
      r.mesh.carriedParcel.visible = this.parcelHolder === r;
      r.mesh.carriedParcel.rotation.y += dt * 2.5;
      r.mesh.shieldBubble.visible = r.shieldTimer > 0;
    });

    // Rider vs Rider gentle bump separation
    for (let i = 0; i < this.riders.length; i++) {
      for (let j = i + 1; j < this.riders.length; j++) {
        const a = this.riders[i];
        const b = this.riders[j];
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const d = Math.hypot(dx, dz);
        const minD = RIDER_RADIUS * 2.05;
        if (d < minD && d > 0.001) {
          const push = (minD - d) * 0.5;
          const nx = dx / d;
          const nz = dz / d;
          a.x -= nx * push;
          a.z -= nz * push;
          b.x += nx * push;
          b.z += nz * push;
        }
      }
    }
  }

  _updateParcelAndPowerups(dt) {
    if (this.parcelPickupCooldown > 0) this.parcelPickupCooldown -= dt;

    // Animate world parcel
    if (!this.parcelHolder) {
      this.parcelMesh.group.visible = true;
      this.parcelMesh.core.rotation.y += dt * 2.2;
      this.parcelMesh.core.position.y = 1.45 + Math.sin(this.elapsed * 4) * 0.28;
      this.parcelMesh.ring.scale.setScalar(1 + Math.sin(this.elapsed * 5) * 0.12);

      if (this.parcelPickupCooldown <= 0) {
        for (const r of this.riders) {
          if (r.stunTimer > 0) continue;
          if (Math.hypot(r.x - this.parcelPos.x, r.z - this.parcelPos.z) < 3.1) {
            this.parcelHolder = r;
            this.parcelMesh.group.visible = false;
            this._spawnBurst(r.x, 2.2, r.z, 0xfacc15, 12, 7);
            if (r.isPlayer) {
              this.sound.parcelGrab();
              this.cb.onToast?.(this.mode === 'race' ? 'DROP ZONE PE BHAAG!' : 'PARCEL HOLD KARO!', '#facc15');
            } else {
              this.cb.onToast?.(`${r.name} GOT PARCEL!`, '#fb923c');
            }
            break;
          }
        }
      }
    } else {
      // Someone holds the parcel
      if (this.mode === 'deathmatch') {
        this.parcelHolder.holdTime += dt;
      } else if (this.mode === 'race') {
        const dz = this.activeDropZone;
        if (Math.hypot(this.parcelHolder.x - dz.x, this.parcelHolder.z - dz.z) < 5.0) {
          this.parcelHolder.deliveries += 1;
          this._spawnBurst(dz.x, 3, dz.z, 0x10b981, 24, 14, 0.35);
          this._spawnRing(dz.x, dz.z, 0x34d399, 12);
          if (this.parcelHolder.isPlayer) {
            this.sound.deliveryScore();
            this.cb.onToast?.('DELIVERED! +1 POINT', '#34d399');
          } else {
            this.cb.onToast?.(`${this.parcelHolder.name} DELIVERED!`, '#fb923c');
          }
          if (this.parcelHolder.deliveries >= RACE_WIN_DELIVERIES) {
            this._finishMatch();
            return;
          }
          this._resetParcel(false);
        }
      }
    }

    // Animate Drop Zone
    if (this.mode === 'race') {
      this.dropMarker.pin.rotation.y += dt * 2.4;
      this.dropMarker.pin.position.y = 7.5 + Math.sin(this.elapsed * 3.5) * 0.65;
      this.dropMarker.ring.scale.setScalar(1 + Math.sin(this.elapsed * 4.5) * 0.08);
    }

    // Powerups
    this.powerups.forEach((p) => {
      if (!p.active) {
        p.respawnTimer -= dt;
        if (p.respawnTimer <= 0) {
          p.active = true;
          p.visual.group.visible = true;
        }
        return;
      }
      p.visual.inner.rotation.y += dt * 2.0;
      p.visual.inner.position.y = 1.25 + Math.sin(this.elapsed * 3.6 + p.x) * 0.22;

      for (const r of this.riders) {
        if (Math.hypot(r.x - p.x, r.z - p.z) < 2.6) {
          p.active = false;
          p.respawnTimer = 11;
          p.visual.group.visible = false;
          this._applyPowerup(r, p.type);
          break;
        }
      }
    });
  }

  _applyPowerup(rider, type) {
    if (type.id === 'chai') {
      rider.boostTimer = Math.max(rider.boostTimer, 3.0);
      if (rider.isPlayer) {
        this.sound.chaiBoost();
        this.cb.onToast?.('GARAM CHAI BOOST! ☕', '#f59e0b');
      }
    } else if (type.id === 'shield') {
      rider.shieldTimer = 8.0;
      if (rider.isPlayer) {
        this.sound.pickup();
        this.cb.onToast?.('GOLD HELMET SHIELD! 🛡️', '#22c55e');
      }
    } else {
      rider.heldPowerup = type;
      if (rider.isPlayer) {
        this.sound.pickup();
        this.cb.onToast?.(`${type.short} MILA! HOLD SPACE`, type.hex);
      }
    }
    this._spawnBurst(rider.x, 1.5, rider.z, type.color, 10, 6);
  }

  _updateProjectiles(dt) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      p.vy -= (p.kind === 'chappal' ? 6.5 : 22) * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      if (p.kind === 'chappal') p.mesh.rotation.y += dt * 22;
      else p.mesh.rotation.x += dt * 8;

      let exploded = false;
      // Direct rider hit check
      for (const r of this.riders) {
        if (r === p.owner) continue;
        if (Math.hypot(r.x - p.mesh.position.x, r.z - p.mesh.position.z) < 2.3 && p.mesh.position.y < 3.6) {
          if (p.kind === 'chappal') {
            this._hitRider(r, p.owner, p.vx * 0.45, p.vz * 0.45, 'CHAPPAL SHOT! 🩴');
          }
          exploded = true;
          break;
        }
      }

      if (p.mesh.position.y <= 0.25 || p.life <= 0) exploded = true;

      if (exploded) {
        if (p.kind === 'bomb') {
          this.sound.explosion();
          this.shake = Math.max(this.shake, 0.75);
          this._spawnBurst(p.mesh.position.x, 0.9, p.mesh.position.z, 0xef4444, 24, 15, 0.34);
          this._spawnBurst(p.mesh.position.x, 1.1, p.mesh.position.z, 0xfde047, 16, 12, 0.28);
          this._spawnRing(p.mesh.position.x, p.mesh.position.z, 0xef4444, 9.5);
          this.riders.forEach((r) => {
            const d = Math.hypot(r.x - p.mesh.position.x, r.z - p.mesh.position.z);
            if (d < 8.8) {
              const nx = (r.x - p.mesh.position.x) / (d || 1);
              const nz = (r.z - p.mesh.position.z) / (d || 1);
              this._hitRider(r, p.owner, nx * 24, nz * 24, 'BOOM! SUTLI BOMB! 💥');
            }
          });
        }
        this.scene.remove(p.mesh);
        this.projectiles.splice(i, 1);
      }
    }
  }

  _updateParticles(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      pt.vy -= 22 * dt;
      pt.mesh.position.x += pt.vx * dt;
      pt.mesh.position.y += pt.vy * dt;
      pt.mesh.position.z += pt.vz * dt;
      pt.mesh.scale.setScalar(Math.max(0.01, pt.life / pt.maxLife));
      if (pt.life <= 0) {
        this.scene.remove(pt.mesh);
        this.particles.splice(i, 1);
      }
    }
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const rg = this.rings[i];
      rg.life -= dt;
      const t = 1 - rg.life / rg.maxLife;
      rg.mesh.scale.setScalar(1 + t * rg.maxRadius);
      rg.mesh.material.opacity = Math.max(0, 1 - t);
      if (rg.life <= 0) {
        this.scene.remove(rg.mesh);
        this.rings.splice(i, 1);
      }
    }
  }

  _finishMatch() {
    this.state = 'ended';
    this.sound.updateEngine(0, false);
    this.sound.win();
    const sorted = [...this.riders].sort((a, b) =>
      this.mode === 'race' ? b.deliveries - a.deliveries : b.holdTime - a.holdTime
    );
    this.cb.onMatchEnd?.(sorted, this.mode);
  }

  _updateCamera(dt) {
    if (this.state === 'menu') {
      const sway = Math.sin(this.elapsed * 0.45) * 3.5;
      this.camera.position.set(sway, 10.5, 53);
      this.camera.lookAt(0, 3.2, 12);
      return;
    }

    const r = this.player;
    const dist = this.cameraMode === 0 ? 12.2 : this.cameraMode === 1 ? 21 : 8.2;
    const height = this.cameraMode === 0 ? 6.6 : this.cameraMode === 1 ? 14.0 : 4.2;
    const targetX = r.x - Math.sin(r.angle) * dist;
    const targetZ = r.z - Math.cos(r.angle) * dist;

    this.camera.position.lerp(new THREE.Vector3(targetX, height, targetZ), Math.min(1, dt * 7.5));

    if (this.shake > 0) {
      this.camera.position.x += (Math.random() - 0.5) * this.shake * 1.4;
      this.camera.position.y += (Math.random() - 0.5) * this.shake * 1.1;
      this.shake = Math.max(0, this.shake - dt * 2.2);
    }

    this.camera.lookAt(r.x + Math.sin(r.angle) * 6.0, 2.2, r.z + Math.cos(r.angle) * 6.0);
  }

  _renderMinimap() {
    const c = this.minimapCanvas;
    const ctx = this.mmCtx;
    const w = c.width;
    const h = c.height;
    const scale = w / 160;
    const cx = w / 2;
    const cy = h / 2;
    const toX = (wx) => cx + (wx - this.player.x) * scale * 1.15;
    const toY = (wz) => cy + (wz - this.player.z) * scale * 1.15;

    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, w / 2 - 2, 0, Math.PI * 2);
    ctx.clip();

    ctx.fillStyle = '#181c28';
    ctx.fillRect(0, 0, w, h);

    // Roads
    ctx.strokeStyle = '#394156';
    ctx.lineWidth = ROAD_WIDTH * scale * 1.15;
    ROAD_LINES.forEach((coord) => {
      ctx.beginPath();
      ctx.moveTo(toX(-86), toY(coord));
      ctx.lineTo(toX(86), toY(coord));
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(toX(coord), toY(-86));
      ctx.lineTo(toX(coord), toY(86));
      ctx.stroke();
    });

    // Target line to parcel or drop zone
    const targetX = this.parcelHolder === this.player
      ? (this.mode === 'race' ? this.activeDropZone.x : this.player.x)
      : (this.parcelHolder ? this.parcelHolder.x : this.parcelPos.x);
    const targetZ = this.parcelHolder === this.player
      ? (this.mode === 'race' ? this.activeDropZone.z : this.player.z)
      : (this.parcelHolder ? this.parcelHolder.z : this.parcelPos.z);

    if (this.parcelHolder !== this.player || this.mode === 'race') {
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(toX(targetX), toY(targetZ));
      ctx.stroke();

      ctx.fillStyle = this.parcelHolder === this.player ? '#34d399' : '#facc15';
      ctx.beginPath();
      ctx.arc(toX(targetX), toY(targetZ), 6, 0, Math.PI * 2);
      ctx.fill();
    }

    // Other riders
    this.riders.forEach((r) => {
      if (r.isPlayer) return;
      ctx.fillStyle = r.squad.hex;
      ctx.beginPath();
      ctx.arc(toX(r.x), toY(r.z), 4.2, 0, Math.PI * 2);
      ctx.fill();
    });

    // Player directional triangle at center
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-this.player.angle + Math.PI);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -7);
    ctx.lineTo(5, 6);
    ctx.lineTo(0, 3);
    ctx.lineTo(-5, 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.restore();
  }

  toggleAutoAccel() {
    this.input.autoAccel = !this.input.autoAccel;
    return this.input.autoAccel;
  }

  _animate() {
    requestAnimationFrame(() => this._animate());
    const dt = Math.min(this.clock.getDelta(), 0.05);
    this.elapsed += dt;

    this._updateTrafficSignal(dt);
    this._updateTraffic(dt);

    if (this.state === 'playing') {
      if (this.input.spaceHeld && this.player.heldPowerup) {
        this.input.throwCharge = Math.min(1, this.input.throwCharge + dt * 1.15);
      }

      if (this.mode === 'deathmatch') {
        this.matchTimer -= dt;
        if (this.matchTimer <= 0) {
          this.matchTimer = 0;
          this._finishMatch();
        }
      }

      this._updateRiders(dt);
      this._updateParcelAndPowerups(dt);
      this._updateProjectiles(dt);
      this._updateParticles(dt);

      const speedRatio = Math.abs(this.player.speed) / 27;
      this.sound.updateEngine(speedRatio, true);

      if (this.elapsed - this.lastHudUpdate > 0.08) {
        this.lastHudUpdate = this.elapsed;
        this._renderMinimap();
        const tx = this.parcelHolder === this.player
          ? this.activeDropZone.x
          : (this.parcelHolder ? this.parcelHolder.x : this.parcelPos.x);
        const tz = this.parcelHolder === this.player
          ? this.activeDropZone.z
          : (this.parcelHolder ? this.parcelHolder.z : this.parcelPos.z);
        const distanceMeters = Math.round(Math.hypot(tx - this.player.x, tz - this.player.z) * 14);

        this.cb.onHud?.({
          speed: Math.round(Math.abs(this.player.speed) * 3.1),
          driftCharge: this.player.driftCharge,
          throwCharge: this.input.throwCharge,
          heldPowerup: this.player.heldPowerup,
          signalPhase: this.signalPhase,
          autoAccel: this.input.autoAccel,
          distanceMeters,
          parcelHolderName: this.parcelHolder ? this.parcelHolder.name : null,
          playerHasParcel: this.parcelHolder === this.player,
          mode: this.mode,
          matchTimer: Math.ceil(this.matchTimer),
          deliveries: this.player.deliveries,
          winTarget: RACE_WIN_DELIVERIES,
          holdTime: this.player.holdTime,
          dropName: this.activeDropZone.name,
          riders: [...this.riders]
            .sort((a, b) => (this.mode === 'race' ? b.deliveries - a.deliveries : b.holdTime - a.holdTime))
            .map((r) => ({
              name: r.name,
              hex: r.squad.hex,
              score: this.mode === 'race' ? `${r.deliveries}/${RACE_WIN_DELIVERIES}` : `${r.holdTime.toFixed(1)}s`,
              hasParcel: this.parcelHolder === r,
              isPlayer: r.isPlayer,
            })),
        });
      }
    } else if (this.state === 'menu') {
      this._updateParticles(dt);
    }

    this._updateCamera(dt);
    this.renderer.render(this.scene, this.camera);
  }
}
