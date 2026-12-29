import { SQUADS } from './config.js';
import { GullyKaleshGame } from './game.js';

const canvas = document.getElementById('game-canvas');
const minimapCanvas = document.getElementById('minimap-canvas');

const menuScreen = document.getElementById('menu-screen');
const hud = document.getElementById('hud');
const pauseScreen = document.getElementById('pause-screen');
const endScreen = document.getElementById('end-screen');

const squadGrid = document.getElementById('squad-grid');
const modeRaceBtn = document.getElementById('mode-race');
const modeDmBtn = document.getElementById('mode-dm');
const playBtn = document.getElementById('play-btn');

const parcelLabel = document.getElementById('parcel-label');
const dropLabel = document.getElementById('drop-label');
const autoAccelBtn = document.getElementById('btn-auto-accel');
const sigDot = document.getElementById('sig-dot');
const sigText = document.getElementById('sig-text');
const timerBox = document.getElementById('timer-box');
const scoreboardEl = document.getElementById('scoreboard');
const speedNum = document.getElementById('speed-num');
const touchActionLabel = document.getElementById('touch-action-label');
const toastEl = document.getElementById('toast');

let toastTimer = null;
function showToast(msg, color = '#facc15') {
  toastEl.textContent = msg;
  toastEl.style.color = color;
  toastEl.classList.add('show');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 1450);
}

function updateHud(data) {
  if (speedNum) speedNum.textContent = String(data.speed);

  if (touchActionLabel) {
    touchActionLabel.textContent = data.heldPowerup ? data.heldPowerup.short.split(' ')[0] : 'PUNCH';
    touchActionLabel.style.color = data.heldPowerup ? data.heldPowerup.hex : '#ffffff';
  }

  if (data.playerHasParcel) {
    parcelLabel.textContent = data.mode === 'race'
      ? `Deliver the parcel at ${data.dropName}!`
      : 'Hold the parcel and dodge rivals!';
    dropLabel.innerHTML = data.mode === 'race'
      ? `Distance to ${data.dropName} is <strong>${data.distanceMeters} m</strong>`
      : `Your hold time: <strong>${data.holdTime.toFixed(1)} s</strong>`;
  } else if (data.parcelHolderName) {
    parcelLabel.textContent = `Steal the parcel from ${data.parcelHolderName}!`;
    dropLabel.innerHTML = `Distance to parcel is <strong>${data.distanceMeters} m</strong>`;
  } else {
    parcelLabel.textContent = data.mode === 'race'
      ? `Pick up the parcel before other riders and deliver at ${data.dropName}.`
      : 'Grab the parcel before other riders and hold it!';
    dropLabel.innerHTML = `Distance to parcel is <strong>${data.distanceMeters} m</strong>`;
  }

  if (autoAccelBtn) {
    autoAccelBtn.textContent = `Auto Acceleration is ${data.autoAccel ? 'ON' : 'OFF'}`;
    autoAccelBtn.classList.toggle('off', !data.autoAccel);
  }

  if (sigText && sigDot) {
    sigText.textContent = data.signalPhase.toUpperCase();
    sigDot.style.background =
      data.signalPhase === 'red' ? '#ef4444' : data.signalPhase === 'yellow' ? '#facc15' : '#22c55e';
  }

  if (timerBox) {
    if (data.mode === 'deathmatch') {
      timerBox.classList.remove('hidden');
      timerBox.textContent = `${data.matchTimer}s`;
    } else {
      timerBox.classList.add('hidden');
    }
  }

  if (scoreboardEl) {
    scoreboardEl.innerHTML = data.riders
      .map(
        (r) => `
        <div class="sb-row ${r.isPlayer ? 'is-player' : ''}">
          <span class="sb-name"><span class="sb-dot" style="background:${r.hex}"></span><span>${r.name}${r.hasParcel ? ' 📦' : ''}</span></span>
          <span>${r.score}</span>
        </div>`
      )
      .join('');
  }
}

function showMatchEnd(sorted, mode) {
  hud.classList.add('hidden');
  endScreen.classList.remove('hidden');
  const winner = sorted[0];
  document.getElementById('end-title').textContent = winner.isPlayer ? 'YOU WIN! 🏆' : `${winner.name} WINS!`;
  document.getElementById('end-subtitle').textContent =
    winner.isPlayer ? 'Asli Gully Kalesh Champion!' : 'Agli baar chappal ready rakhna!';
  document.getElementById('end-results').innerHTML = sorted
    .map(
      (r, i) => `
      <div class="res-row ${r.isPlayer ? 'is-player' : ''}">
        <span>#${i + 1} ${r.name} (${r.squad.name})</span>
        <span>${mode === 'race' ? `${r.deliveries} deliveries` : `${r.holdTime.toFixed(1)}s`}</span>
      </div>`
    )
    .join('');
}

const game = new GullyKaleshGame(canvas, minimapCanvas, {
  onHud: updateHud,
  onToast: showToast,
  onMatchEnd: showMatchEnd,
});

// Build squad picker chips
SQUADS.forEach((sq, i) => {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = `squad-chip ${i === 0 ? 'active' : ''}`;
  btn.innerHTML = `<span class="swatch" style="background:${sq.hex}"></span><span>${sq.name}</span>`;
  btn.addEventListener('click', () => {
    squadGrid.querySelectorAll('.squad-chip').forEach((el) => el.classList.remove('active'));
    btn.classList.add('active');
    game.setSquad(sq.id);
  });
  squadGrid.appendChild(btn);
});

// Mode buttons
[modeRaceBtn, modeDmBtn].forEach((btn) => {
  btn.addEventListener('click', () => {
    modeRaceBtn.classList.remove('active');
    modeDmBtn.classList.remove('active');
    btn.classList.add('active');
    game.setMode(btn.dataset.mode);
  });
});

function startGame() {
  menuScreen.classList.add('hidden');
  pauseScreen.classList.add('hidden');
  endScreen.classList.add('hidden');
  hud.classList.remove('hidden');
  game.startMatch();
}

playBtn.addEventListener('click', startGame);
document.getElementById('rematch-btn').addEventListener('click', startGame);
document.getElementById('restart-btn').addEventListener('click', startGame);

if (autoAccelBtn) {
  autoAccelBtn.addEventListener('click', () => {
    const on = game.toggleAutoAccel();
    autoAccelBtn.textContent = `Auto Acceleration is ${on ? 'ON' : 'OFF'}`;
    autoAccelBtn.classList.toggle('off', !on);
  });
}

document.getElementById('resume-btn').addEventListener('click', () => {
  if (game.togglePause() === 'playing') pauseScreen.classList.add('hidden');
});

function goMenu() {
  pauseScreen.classList.add('hidden');
  endScreen.classList.add('hidden');
  hud.classList.add('hidden');
  menuScreen.classList.remove('hidden');
  game.returnToMenu();
}

document.getElementById('menu-btn').addEventListener('click', goMenu);
document.getElementById('end-menu-btn').addEventListener('click', goMenu);

document.getElementById('btn-cam').addEventListener('click', () => game.cycleCamera());
document.getElementById('btn-mute').addEventListener('click', (e) => {
  const muted = game.sound.toggleMute();
  e.target.textContent = muted ? 'OFF' : 'SFX';
});
document.getElementById('btn-pause').addEventListener('click', () => {
  const st = game.togglePause();
  pauseScreen.classList.toggle('hidden', st !== 'paused');
});

// Keyboard controls
window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();

  if (k === 'w' || k === 'arrowup') game.input.up = true;
  if (k === 's' || k === 'arrowdown') game.input.down = true;
  if (k === 'a' || k === 'arrowleft') game.input.left = true;
  if (k === 'd' || k === 'arrowright') game.input.right = true;
  if (e.key === 'Shift') game.input.drift = true;
  if (k === ' ' && !e.repeat) game.handleSpaceDown();
  if (k === 'c' && !e.repeat) game.cycleCamera();
  if (k === 'h' && !e.repeat) game.honk();
  if (k === 'm' && !e.repeat) {
    const muted = game.sound.toggleMute();
    document.getElementById('btn-mute').textContent = muted ? 'OFF' : 'SFX';
  }
  if ((k === 'escape' || k === 'p') && !e.repeat && (game.state === 'playing' || game.state === 'paused')) {
    const st = game.togglePause();
    pauseScreen.classList.toggle('hidden', st !== 'paused');
  }
});

window.addEventListener('keyup', (e) => {
  const k = e.key.toLowerCase();
  if (k === 'w' || k === 'arrowup') game.input.up = false;
  if (k === 's' || k === 'arrowdown') game.input.down = false;
  if (k === 'a' || k === 'arrowleft') game.input.left = false;
  if (k === 'd' || k === 'arrowright') game.input.right = false;
  if (e.key === 'Shift') game.input.drift = false;
  if (k === ' ') game.handleSpaceUp();
});

// Touch controls binding (matches clean BRAKE / < / PUNCH / > layout)
function bindTouch(id, onDown, onUp) {
  const el = document.getElementById(id);
  if (!el) return;
  const start = (e) => { e.preventDefault(); onDown(); };
  const end = (e) => { e.preventDefault(); onUp(); };
  el.addEventListener('pointerdown', start);
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
  el.addEventListener('pointerleave', end);
}

bindTouch('t-left', () => (game.input.left = true), () => (game.input.left = false));
bindTouch('t-right', () => (game.input.right = true), () => (game.input.right = false));
bindTouch('t-brake', () => (game.input.down = true), () => (game.input.down = false));
bindTouch('t-punch', () => game.handleSpaceDown(), () => game.handleSpaceUp());
