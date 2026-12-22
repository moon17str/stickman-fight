const errEl = document.getElementById("err");
window.addEventListener("error", (e) => {
  errEl.style.display = "block";
  errEl.textContent = `${e.message} @line ${e.lineno}`;
});

const canvas = document.getElementById("c");
const ctx = canvas.getContext("2d");
const WORLD_W = 2800, GROUND = 900, SKY = 160, keys = {};

let orbs = [], rifts = [], cracks = [], debris = [], rings = [];
let smokes = [], ghosts = [], sigils = [], sparks = [], wakes = [], warps = [], flightSteps = [];
let shake = 0, hitstop = 0, flash = 0, camX = 440, camY = 0, camZoom = 0.85;

addEventListener("keydown", (e) => {
  keys[e.code] = 1;
  if (e.code === "KeyF" && !e.repeat && p1) p1.toggleAir();
  if (e.code === "KeyG" && !e.repeat && p1) p1.toggleDharma();
  if (e.code === "KeyR") resetGame();
});
addEventListener("keyup", (e) => { keys[e.code] = 0; });

document.querySelectorAll("button[data-k]").forEach((btn) => {
  const code = btn.getAttribute("data-k");
  const down = (e) => {
    e.preventDefault();
    if (code === "KeyF" && p1) p1.toggleAir();
    else if (code === "KeyG" && p1) p1.toggleDharma();
    else keys[code] = 1;
  };
  const up = (e) => { e.preventDefault(); keys[code] = 0; };
  btn.addEventListener("pointerdown", down);
  btn.addEventListener("pointerup", up);
  btn.addEventListener("pointercancel", up);
  btn.addEventListener("pointerleave", up);
});

const lerp = (a, b, t) => a + (b - a) * Math.max(0, Math.min(1, t));
const hexRgba = (hex, a) => {
  const h = String(hex || "#2dd4bf").replace("#", "");
  const n = parseInt(h.length === 3 ? h.split("").map((x) => x + x).join("") : h, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
};

function solveIK(ax, ay, bx, by, l1, l2, dir) {
  const dx = bx - ax, dy = by - ay, d = Math.max(4, Math.min(l1 + l2 - 0.5, Math.hypot(dx, dy) || 1));
  const base = Math.atan2(dy, dx), cosA = Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)));
  const ang = base + Math.acos(cosA) * dir;
  return [ax + Math.cos(ang) * l1, ay + Math.sin(ang) * l1, ax + Math.cos(base) * d, ay + Math.sin(base) * d];
}

function drawLimb(ax, ay, jx, jy, ex, ey, w, col) {
  ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = "round"; ctx.lineJoin = "round";
  ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(jx, jy); ctx.lineTo(ex, ey); ctx.stroke();
}

const addRing = (x, y, col, maxR = 220, lw = 3.5) => rings.push({ x, y, r: 12, maxR, col, lw, a: 0.95 });
const addSigil = (x, y, col) => sigils.push({ x, y, r: 14, maxR: 72, col, a: 0.95 });
const addWake = (x, y, ang, len, col) => wakes.push({ x, y, ang, len, a: 0.95, col });
const addWarp = (x, y, r, col, life = 0.45) => warps.push({ x, y, r, col, t: 0, life });
const addFlightStep = (x, y, col) => flightSteps.push({ x, y, r: 16, maxR: 68, col, a: 0.9 });

function addMist(x, y, n, dir, col) {
  for (let i = 0; i < n; i++) smokes.push({
    x: x + (Math.random() - 0.5) * 52, y: y + (Math.random() - 0.5) * 18,
    vx: dir * (40 + Math.random() * 140) + (Math.random() - 0.5) * 70, vy: -30 - Math.random() * 85,
    r: 16 + Math.random() * 24, l: 0.5 + Math.random() * 0.4, max: 0.9, col
  });
}

function addDebris(x, y, n, pwr = 1) {
  for (let i = 0; i < n; i++) {
    const ang = -Math.PI * (0.12 + Math.random() * 0.76), spd = (220 + Math.random() * 440) * pwr;
    debris.push({ x: x + (Math.random() - 0.5) * 48, y: y - 6, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 16, w: 10 + Math.random() * 18, h: 7 + Math.random() * 12, l: 1.2 + Math.random() * 0.6 });
  }
}

function addCrack(x, y, sc = 1) {
  const segs = [];
  for (let i = 0; i < 10; i++) {
    const a = Math.PI + (Math.random() - 0.5) * 1.5, len = (36 + Math.random() * 68) * sc;
    segs.push([Math.cos(a) * len, Math.sin(a) * len * 0.36 + 16 * sc, Math.cos(a + 0.45) * len * 0.5, Math.sin(a + 0.45) * len * 0.28]);
  }
  cracks.push({ x, y, segs, a: 0.98 });
}

function addRift(x, y, col, pwr = 1) {
  const br = [];
  for (let i = 0; i < 12; i++) {
    const ang = (Math.PI * 2 * i) / 12 + (Math.random() - 0.5) * 0.35, len = (68 + Math.random() * 88) * pwr;
    br.push([Math.cos(ang + 0.24) * len * 0.52, Math.sin(ang + 0.24) * len * 0.52, Math.cos(ang) * len, Math.sin(ang) * len]);
  }
  rifts.push({ x, y, col, br, t: 0, max: 0.92 });
  addWarp(x, y, 130 * pwr, col, 0.55);
}

function detonateBlackOrb(x, y, who, opp, amp = 1) {
  const sc = amp > 1 ? 1.55 : 1;
  addCrack(x, GROUND, 2.0 * sc); addDebris(x, GROUND, Math.round(20 * sc), 1.45 * sc); addRift(x, y, "#c084fc", 2.15 * sc);
  addRing(x, y, "#a855f7", 340 * sc, 5.5 * sc); addRing(x, y, amp > 1 ? "#f59e0b" : "#ffffff", 180 * sc, 3.5);
  addMist(x, Math.min(GROUND, y + 20), Math.round(26 * sc), 0, amp > 1 ? "#311042" : "#64748b");
  shake = Math.max(shake, 26 * sc); hitstop = 0.08 * sc; flash = Math.min(0.45, 0.32 * sc);
  for (let i = 0; i < Math.round(32 * sc); i++) {
    const a = Math.random() * Math.PI * 2, s = (220 + Math.random() * 560) * sc;
    sparks.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 90, l: 0.55, col: i % 3 ? "#c084fc" : (amp > 1 ? "#fde68a" : "#ffffff") });
  }
  if (opp && Math.hypot(opp.x - x, opp.y - 75 - y) < 235 * sc) {
    opp.hit(22 * sc, (opp.x >= x ? 1 : -1) * 520 * sc, -240 * sc, 0.36);
    who.combo = Math.min(9, who.combo + 1); who.cTimer = 1.8;
  }
}
function renderPose(obj, scale = 1, alpha = 1, isGhost = false, dharma = false) {
  const f = obj.f || 1, t = obj.t || 0, vx = obj.vx || 0, stun = obj.stun || 0;
  const bob = Math.sin(t * (dharma ? 2.2 : 3.2)) * (dharma ? 16 : 7), hx = 0, hy = -54 + bob, lean = stun > 0 ? -f * 0.62 : f * 0.12 + vx / 2600;
  const sx = hx + Math.sin(lean) * 54, sy = hy - Math.cos(lean) * 54, headX = sx + Math.sin(lean * 0.7) * 20, headY = sy - Math.cos(lean * 0.7) * 20;
  let fhx = sx + f * 38, fhy = sy + 8, bhx = sx - f * 20, bhy = sy + 22, ffx = f * 28, ffy = 8 - Math.cos(t * 2.4) * 5, glow = false;
  if (obj.atk) {
    const p = Math.min(1, (obj.atk.t || 0) / (obj.atk.d || 0.4));
    if (obj.atk.type === "orb") { bhx = sx - f * 36; bhy = sy - 14; fhx = p < 0.4 ? sx - f * 10 : sx + f * 78; fhy = sy - 6; glow = p >= 0.35 && p < 0.85; }
    if (obj.atk.type === "rift") { bhx = sx - f * 36; bhy = sy + 24; fhx = p < 0.32 ? sx - f * 26 : sx + f * 82; fhy = sy - 6; glow = p >= 0.32 && p < 0.8; }
    if (obj.atk.type === "slam") { bhx = sx - f * 24; bhy = sy - 48; fhx = sx + f * 34; fhy = p < 0.45 ? sy - 36 : sy + 32; glow = p > 0.45; }
    if (obj.atk.type === "kick") { ffx = f * (34 + Math.sin(p * Math.PI) * 62); ffy = -36 - Math.sin(p * Math.PI) * 30; }
  }
  const bfx = -f * 26, bfy = 20 + Math.sin(t * 2.4) * 4;
  const backCol = dharma ? "rgba(168,85,247,0.36)" : (isGhost ? obj.aura : "#64748b");
  const frontCol = dharma ? "rgba(253,230,138,0.58)" : (stun > 0 && !isGhost ? "#ffffff" : obj.col);
  ctx.save(); ctx.translate(obj.x, dharma ? obj.y - 45 : obj.y); ctx.scale(scale, scale); ctx.globalAlpha = alpha;
  if (dharma) {
    const auraG = ctx.createRadialGradient(0, -85, 20, 0, -85, 260);
    auraG.addColorStop(0, "rgba(168,85,247,0.34)"); auraG.addColorStop(0.55, "rgba(15,23,42,0.45)"); auraG.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = auraG; ctx.beginPath(); ctx.arc(0, -85, 260, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "rgba(245,158,11,0.6)"; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.arc(headX, headY, 46 + Math.sin(t * 4) * 4, 0, Math.PI * 2); ctx.stroke();
  } else if (!isGhost) {
    const grad = ctx.createRadialGradient(0, -70, 10, 0, -70, 128); grad.addColorStop(0, hexRgba(obj.aura, 0.45)); grad.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = grad; ctx.beginPath(); ctx.arc(0, -70, 128, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = hexRgba(obj.aura, 0.85); ctx.lineWidth = 7.5; ctx.beginPath(); ctx.moveTo(sx, sy + 5); ctx.quadraticCurveTo(sx - f * 56, sy + 34, sx - f * 112, sy + 64 + Math.sin(t * 5) * 16); ctx.stroke();
  }
  const [bljx, bljy, blex, bley] = solveIK(hx, hy, bfx, bfy, 32, 32, f); drawLimb(hx, hy, bljx, bljy, blex, bley, 8.5, backCol);
  const [bajx, bajy, baex, baey] = solveIK(sx, sy, bhx, bhy, 30, 30, -f); drawLimb(sx, sy, bajx, bajy, baex, baey, 8, backCol);
  ctx.strokeStyle = frontCol; ctx.lineWidth = 11; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(sx, sy); ctx.stroke();
  const [fljx, fljy, flex, fley] = solveIK(hx, hy, ffx, ffy, 32, 32, f); drawLimb(hx, hy, fljx, fljy, flex, fley, 9.5, frontCol);
  const [fajx, fajy, faex, faey] = solveIK(sx, sy, fhx, fhy, 30, 30, -f); drawLimb(sx, sy, fajx, fajy, faex, faey, 9, frontCol);
  ctx.fillStyle = dharma ? "rgba(9,4,20,0.65)" : "#090d16"; ctx.strokeStyle = frontCol; ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(headX, headY, 16, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  if (glow && !isGhost && !dharma) { ctx.fillStyle = "#090414"; ctx.strokeStyle = "#e879f9"; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(fhx, fhy, 22, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
  ctx.restore();
}

class Fighter {
  constructor(x, f, col, aura, bot) { this.sx = x; this.sf = f; this.col = col; this.aura = aura; this.bot = bot; this.reset(); }
  reset() {
    this.x = this.sx; this.y = 660; this.vx = 0; this.vy = 0; this.f = this.sf; this.hp = 100; this.air = 1;
    this.atk = null; this.orbCd = 0; this.cd = 0; this.riftCd = 0; this.dharmaCd = 0; this.dharma = 0;
    this.inv = 0; this.stun = 0; this.t = Math.random() * 6; this.combo = 0; this.cTimer = 0; this.after = 0; this.areaCd = 0; this.stepCd = 0;
  }
  toggleAir() { this.air = !this.air; addSigil(this.x, this.y, this.aura); addFlightStep(this.x, this.y, this.aura); addWarp(this.x, this.y - 60, 120, this.aura, 0.4); }
  toggleDharma() {
    if (this.dharma > 0 || this.dharmaCd > 0) return;
    this.dharma = 7.5; this.dharmaCd = 13; this.inv = 0.45;
    addRing(this.x, this.y - 140, "#f59e0b", 460, 6); addRing(this.x, this.y - 140, "#c084fc", 320, 4);
    addWarp(this.x, this.y - 160, 290, "#f59e0b", 0.9); addCrack(this.x, GROUND, 2.2); addDebris(this.x, GROUND, 18, 1.3);
    shake = Math.max(shake, 26); flash = Math.max(flash, 0.25);
  }
  hit(dmg, kx, ky, st = 0.24) {
    if (this.inv > 0) return;
    const red = this.dharma > 0 ? 0.65 : 1;
    this.hp = Math.max(0, this.hp - dmg * red); this.inv = 0.25; this.vx = kx * red; this.vy = ky * red; this.stun = st * red; this.atk = null;
    shake = Math.max(shake, 15); hitstop = 0.05; flash = Math.max(flash, 0.16); addRing(this.x, this.y - 75, "#ffffff", 120, 3.5);
    addWarp(this.x, this.y - 75, 110, this.aura, 0.35);
    for (let i = 0; i < 18; i++) {
      const a = Math.random() * Math.PI * 2, s = 180 + Math.random() * 420;
      sparks.push({ x: this.x, y: this.y - 75, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 90, l: 0.4, col: i % 2 ? this.aura : "#ffffff" });
    }
  }
  areaInfluence(opp) {
    const spd = Math.hypot(this.vx, this.vy), amp = this.dharma > 0 ? 1.7 : 1;
    if (this.air && spd > 140 && this.stepCd <= 0) {
      this.stepCd = 0.16; addFlightStep(this.x, this.y + 4, this.dharma > 0 ? "#f59e0b" : this.aura); addMist(this.x, this.y + 6, 2, -this.f, this.aura);
    }
    if (this.areaCd > 0) return;
    if (spd > 220 || this.atk) {
      this.areaCd = 0.08;
      const hx = this.x + this.f * 54 * amp, hy = this.y - 80;
      if (this.atk) addWarp(hx, hy, 85 * amp, this.dharma > 0 ? "#f59e0b" : (this.atk.type === "orb" ? "#c084fc" : this.aura), 0.25);
      if (this.y > GROUND - 45) addMist(this.x, GROUND, 3, -this.f, this.aura);
      if (opp && Math.hypot(opp.x - this.x, opp.y - this.y) < 135 * amp) {
        opp.vx += this.f * 45 * amp;
        if (this.atk && this.atk.type === "kick" && this.atk.t / this.atk.d > 0.35 && !this.atk.done) {
          this.atk.done = 1; addWake(this.x + this.f * 64, this.y - 54, this.f === 1 ? 0 : Math.PI, 105 * amp, this.aura);
          addWarp(this.x + this.f * 74, this.y - 54, 125 * amp, "#f59e0b", 0.38);
          addMist(this.x + this.f * 70, this.y - 35, 7, this.f, "#94a3b8"); opp.hit(10 * amp, this.f * 390 * amp, -160, 0.22);
        }
      }
    }
  }
  update(dt, opp) {
    this.t += dt;
    for (const k of ["orbCd", "cd", "riftCd", "dharmaCd", "dharma", "inv", "stun", "areaCd", "stepCd"]) if (this[k] > 0) this[k] = Math.max(0, this[k] - dt);
    if (this.cTimer > 0 && (this.cTimer -= dt) <= 0) this.combo = 0;
    if ((this.inv > 0 && Math.abs(this.vx) > 450 || this.dharma > 0) && (this.after -= dt) <= 0) {
      this.after = this.dharma > 0 ? 0.065 : 0.024;
      ghosts.push({ x: this.x, y: this.y, f: this.f, vx: this.vx, t: this.t, atk: this.atk ? { ...this.atk } : null, col: this.col, aura: this.dharma > 0 ? "#f59e0b" : this.aura, stun: 0, a: this.dharma > 0 ? 0.2 : 0.42 });
    }
    if (!this.atk && this.stun <= 0 && this.hp > 0) {
      if (!this.bot) {
        const mx = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0), my = (keys.KeyS ? 1 : 0) - (keys.KeyW ? 1 : 0);
        this.vx = mx ? (this.f = mx, lerp(this.vx, mx * 360, dt * 8)) : lerp(this.vx, 0, dt * 6);
        if (this.air) this.vy = my ? lerp(this.vy, my * 290, dt * 8) : Math.sin(this.t * 3.2) * 34;
        else if (my < 0 && this.y >= GROUND - 1) this.vy = -740;
        if (keys.KeyJ && this.orbCd <= 0) { this.orbCd = 1.05; this.atk = { type: "orb", t: 0, d: 0.5, done: 0 }; this.vx = this.f * 45; addWarp(this.x + this.f * 55, this.y - 80, 140, "#c084fc", 0.45); }
        else if (keys.KeyK && this.cd <= 0) { this.cd = 0.85; this.inv = 0.25; addSigil(this.x, this.y, this.aura); addFlightStep(this.x, this.y, this.aura); addWarp(this.x, this.y - 60, 140, this.aura, 0.35); addMist(this.x, this.y - 45, 12, -this.f, this.aura); this.vx = this.f * 1180; this.vy = -45; }
        else if (keys.KeyL) { this.atk = { type: "slam", t: 0, d: 0.62, done: 0 }; this.vy = 920; this.vx = this.f * 180; }
        else if (keys.KeyH && this.riftCd <= 0) { this.riftCd = 1.15; this.atk = { type: "rift", t: 0, d: 0.46, done: 0 }; this.vx = this.f * 340; addWarp(this.x + this.f * 75, this.y - 80, 150, "#e879f9", 0.4); }
      } else {
        const dx = opp.x - this.x, dy = opp.y - 16 - this.y; this.f = dx >= 0 ? 1 : -1;
        this.vx = lerp(this.vx, Math.sign(dx) * (Math.abs(dx) > 360 ? 230 : -150), dt * 4);
        this.vy = lerp(this.vy, Math.max(-160, Math.min(160, dy * 1.4)), dt * 4);
        if (this.dharmaCd <= 0 && this.hp < 75 && Math.random() < dt * 0.6) this.toggleDharma();
        else if (this.orbCd <= 0 && Math.random() < dt * 1.2) { this.orbCd = 2.6; this.atk = { type: "orb", t: 0, d: 0.55, done: 0 }; }
        else if (Math.abs(dx) < 150 && Math.random() < dt * 2.1) this.atk = { type: "kick", t: 0, d: 0.4, done: 0 };
      }
    }
    if (!this.air || (this.atk && this.atk.type === "slam")) this.vy += 1650 * dt;
    this.x = Math.max(120, Math.min(WORLD_W - 120, this.x + this.vx * dt));
    this.y = Math.max(SKY, Math.min(GROUND, this.y + this.vy * dt));
    this.areaInfluence(opp);
    if (this.atk) {
      this.atk.t += dt; const p = this.atk.t / this.atk.d, amp = this.dharma > 0 ? 1.85 : 1;
      if (this.atk.type === "orb" && !this.atk.done && p >= 0.45) {
        this.atk.done = 1; const ox = this.x + this.f * 70 * amp, oy = this.y - 80;
        orbs.push({ x: ox, y: oy, vx: this.f * (amp > 1 ? 540 : 680), vy: 16, r: 30 * amp, who: this, amp, l: 3.1, pull: 0 });
        addRing(ox, oy, amp > 1 ? "#f59e0b" : "#a855f7", 150 * amp, 4.5); addWake(ox, oy, this.f === 1 ? 0 : Math.PI, 105 * amp, "#c084fc");
      }
      if (this.atk.type === "rift" && !this.atk.done && p >= 0.42) {
        this.atk.done = 1; const hx = this.x + this.f * 115 * amp, hy = this.y - 78;
        addRift(hx, hy, amp > 1 ? "#f59e0b" : "#e879f9", 1.75 * amp); addRing(hx, hy, "#c084fc", 190 * amp, 4.5);
        if (Math.hypot(opp.x - hx, opp.y - 75 - hy) < 145 * amp) { opp.hit(16 * amp, this.f * 440 * amp, -150, 0.28); this.combo = Math.min(9, this.combo + 1); this.cTimer = 1.6; }
      }
      if (this.atk.type === "slam" && !this.atk.done && (this.y >= GROUND - 2 || p >= 0.85)) {
        this.atk.done = 1; addCrack(this.x, GROUND, 2.0 * amp); addDebris(this.x, GROUND, Math.round(18 * amp), 1.4 * amp);
        addRift(this.x, GROUND - 55, "#a855f7", 1.9 * amp); addRing(this.x, GROUND - 2, this.aura, 320 * amp, 5.5); addMist(this.x, GROUND, 22, 0, this.aura);
        shake = Math.max(shake, 22 * amp); flash = Math.max(flash, 0.28); if (Math.hypot(opp.x - this.x, opp.y - this.y) < 230 * amp) opp.hit(20 * amp, this.f * 500 * amp, -290, 0.36);
      }
      if (this.atk.t >= this.atk.d) this.atk = null;
    }
  }
  draw() {
    if (this.dharma > 0) renderPose(this, 3.35, Math.min(0.46, this.dharma * 0.25), false, true);
    renderPose(this, 1, 1, false, false);
  }
}

const p1 = new Fighter(620, 1, "#f8fafc", "#2dd4bf", false), p2 = new Fighter(2140, -1, "#fda4af", "#f43f5e", true);
function resetGame() {
  p1.reset(); p2.reset(); orbs = []; rifts = []; cracks = []; debris = []; rings = []; smokes = []; ghosts = []; sigils = []; sparks = []; wakes = []; warps = []; flightSteps = []; shake = hitstop = flash = 0;
  document.getElementById("over").classList.remove("show");
}
document.getElementById("retry").onclick = resetGame;

let last = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (hitstop > 0) hitstop -= dt; else if (p1.hp > 0 && p2.hp > 0) { p1.update(dt, p2); p2.update(dt, p1); }

  const span = Math.max(640, Math.abs(p1.x - p2.x) + (p1.dharma > 0 || p2.dharma > 0 ? 1050 : 720));
  const targetZoom = Math.max(0.56, Math.min(1.02, canvas.width / span));
  camZoom = lerp(camZoom, targetZoom, dt * 4.5);
  const viewW = canvas.width / camZoom, midX = (p1.x + p2.x) * 0.5;
  camX = lerp(camX, Math.max(0, Math.min(WORLD_W - viewW, midX - viewW * 0.5)), dt * 5.5);

  ctx.save();
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (shake > 0) { shake -= dt * 75; ctx.translate((Math.random() - 0.5) * shake * 2.1, (Math.random() - 0.5) * shake * 2.1); }
  ctx.scale(camZoom, camZoom); ctx.translate(-camX, -camY);

  if (p1.dharma > 0 || p2.dharma > 0) {
    const dg = ctx.createLinearGradient(0, 0, 0, GROUND);
    dg.addColorStop(0, "rgba(88,28,135,0.22)"); dg.addColorStop(1, "rgba(245,158,11,0.08)");
    ctx.fillStyle = dg; ctx.fillRect(camX, 0, viewW, GROUND);
  }
  ctx.fillStyle = "rgba(56,189,248,0.05)";
  for (let i = 0; i < 12; i++) { const mx = i * 320 - camX * 0.25; ctx.beginPath(); ctx.moveTo(mx - 220, GROUND); ctx.lineTo(mx, 340 + (i % 3) * 90); ctx.lineTo(mx + 220, GROUND); ctx.fill(); }
  ctx.fillStyle = "#0f172a"; ctx.fillRect(0, GROUND, WORLD_W, canvas.height * 2);
  ctx.strokeStyle = (p1.dharma > 0 || p2.dharma > 0) ? "#f59e0b" : "#38bdf8"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, GROUND); ctx.lineTo(WORLD_W, GROUND); ctx.stroke();

  for (let i = flightSteps.length - 1; i >= 0; i--) { const fs = flightSteps[i]; fs.r += (fs.maxR - fs.r) * Math.min(1, dt * 8); if ((fs.a -= dt * 2.4) <= 0) { flightSteps.splice(i, 1); continue; } ctx.save(); ctx.globalAlpha = fs.a; ctx.strokeStyle = fs.col; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(fs.x, fs.y, fs.r, fs.r * 0.24, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore(); }
  for (let i = warps.length - 1; i >= 0; i--) { const wp = warps[i]; wp.t += dt; if (wp.t >= wp.life) { warps.splice(i, 1); continue; } const p = wp.t / wp.life, a = (1 - p) * 0.85; ctx.save(); ctx.translate(wp.x, wp.y); ctx.globalAlpha = a; ctx.strokeStyle = wp.col; ctx.lineWidth = 2.4; for (let g = -2; g <= 2; g++) { const off = g * (wp.r * 0.28); ctx.beginPath(); ctx.moveTo(-wp.r, off + Math.sin(p * 12 + g) * 14); ctx.quadraticCurveTo(0, off - Math.cos(p * 10 + g) * 26, wp.r, off + Math.sin(p * 12 - g) * 14); ctx.stroke(); } ctx.restore(); }
  for (let i = cracks.length - 1; i >= 0; i--) { const cr = cracks[i]; if ((cr.a -= dt * 0.06) <= 0) { cracks.splice(i, 1); continue; } ctx.globalAlpha = cr.a; ctx.strokeStyle = "#020617"; ctx.lineWidth = 4; for (const [dx, dy, sx, sy] of cr.segs) { ctx.beginPath(); ctx.moveTo(cr.x, cr.y); ctx.lineTo(cr.x + dx, cr.y + dy); ctx.lineTo(cr.x + dx + sx, cr.y + dy + sy); ctx.stroke(); } ctx.globalAlpha = 1; }
  for (let i = debris.length - 1; i >= 0; i--) { const d = debris[i]; d.vy += 1300 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.rot += d.vr * dt; if (d.y >= GROUND) { d.y = GROUND; d.vy *= -0.35; d.vx *= 0.6; } if ((d.l -= dt) <= 0) { debris.splice(i, 1); continue; } ctx.save(); ctx.translate(d.x, d.y); ctx.rotate(d.rot); ctx.fillStyle = "#1e293b"; ctx.strokeStyle = "#64748b"; ctx.fillRect(-d.w / 2, -d.h / 2, d.w, d.h); ctx.strokeRect(-d.w / 2, -d.h / 2, d.w, d.h); ctx.restore(); }
  for (let i = wakes.length - 1; i >= 0; i--) { const w = wakes[i]; if ((w.a -= dt * 3.6) <= 0) { wakes.splice(i, 1); continue; } ctx.save(); ctx.translate(w.x, w.y); ctx.rotate(w.ang); ctx.globalAlpha = w.a; ctx.strokeStyle = w.col; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(0, 0, w.len * 0.55, -0.95, 0.95); ctx.stroke(); ctx.restore(); }
  for (let i = rifts.length - 1; i >= 0; i--) { const r = rifts[i]; if ((r.t += dt) >= r.max) { rifts.splice(i, 1); continue; } const h = r.t < 0.22 ? r.t / 0.22 : Math.max(0, 1 - (r.t - 0.22) / 0.78); ctx.save(); ctx.translate(r.x, r.y); ctx.globalAlpha = h; ctx.fillStyle = "#020617"; ctx.beginPath(); ctx.arc(0, 0, 34 * h, 0, Math.PI * 2); ctx.fill(); for (const [mx, my, ex, ey] of r.br) { ctx.strokeStyle = "#020617"; ctx.lineWidth = 7.5 * h; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(mx * h, my * h); ctx.lineTo(ex * h, ey * h); ctx.stroke(); ctx.strokeStyle = r.col; ctx.lineWidth = 3 * h; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(mx * h, my * h); ctx.lineTo(ex * h, ey * h); ctx.stroke(); } ctx.restore(); }
  for (let i = sigils.length - 1; i >= 0; i--) { const s = sigils[i]; s.r += (s.maxR - s.r) * Math.min(1, dt * 7); if ((s.a -= dt * 2.2) <= 0) { sigils.splice(i, 1); continue; } ctx.save(); ctx.globalAlpha = s.a; ctx.strokeStyle = s.col; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(s.x, s.y, s.r, s.r * 0.26, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore(); }
  for (let i = smokes.length - 1; i >= 0; i--) { const sm = smokes[i]; sm.x += sm.vx * dt; sm.y += sm.vy * dt; sm.r += 16 * dt; if ((sm.l -= dt) <= 0) { smokes.splice(i, 1); continue; } ctx.globalAlpha = (sm.l / sm.max) * 0.36; ctx.fillStyle = sm.col; ctx.beginPath(); ctx.arc(sm.x, sm.y, sm.r, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1; }
  for (let i = rings.length - 1; i >= 0; i--) { const rg = rings[i]; rg.r += (rg.maxR - rg.r) * Math.min(1, dt * 9); if ((rg.a -= dt * 2) <= 0) { rings.splice(i, 1); continue; } ctx.save(); ctx.globalAlpha = rg.a; ctx.strokeStyle = rg.col; ctx.lineWidth = rg.lw || 3.5; ctx.beginPath(); ctx.arc(rg.x, rg.y, rg.r, 0, Math.PI * 2); ctx.stroke(); ctx.restore(); }
  for (let i = ghosts.length - 1; i >= 0; i--) { const g = ghosts[i]; if ((g.a -= dt * 2.2) <= 0) { ghosts.splice(i, 1); continue; } renderPose(g, 1, g.a, true, false); }
  p1.draw(); p2.draw();

  for (let i = orbs.length - 1; i >= 0; i--) {
    const o = orbs[i]; o.vy += 260 * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.l -= dt;
    if ((o.pull -= dt) <= 0) { o.pull = 0.05; const a = Math.random() * Math.PI * 2, dist = (70 + Math.random() * 75) * (o.amp || 1); sparks.push({ x: o.x + Math.cos(a) * dist, y: o.y + Math.sin(a) * dist, vx: -Math.cos(a) * 340, vy: -Math.sin(a) * 340, l: 0.24, col: o.amp > 1 ? "#f59e0b" : "#c084fc" }); if (o.y > GROUND - 170) addMist(o.x + (Math.random() - 0.5) * 90, GROUND, 1, 0, "#475569"); }
    const opp = o.who === p1 ? p2 : p1;
    if (Math.hypot(opp.x - o.x, opp.y - 75 - o.y) < o.r + 46 || o.y >= GROUND - o.r * 0.4 || o.l <= 0) { detonateBlackOrb(o.x, Math.min(GROUND - 25, o.y), o.who, opp, o.amp || 1); orbs.splice(i, 1); continue; }
    ctx.save(); const grad = ctx.createRadialGradient(o.x, o.y, o.r * 0.35, o.x, o.y, o.r * 2.35);
    grad.addColorStop(0, "#030108"); grad.addColorStop(0.55, o.amp > 1 ? "rgba(245,158,11,0.72)" : "rgba(168,85,247,0.75)"); grad.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = grad; ctx.beginPath(); ctx.arc(o.x, o.y, o.r * 2.35, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#020205"; ctx.strokeStyle = o.amp > 1 ? "#fde68a" : "#e879f9"; ctx.lineWidth = o.amp > 1 ? 5.5 : 3.5;
    ctx.beginPath(); ctx.arc(o.x, o.y, o.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); ctx.restore();
  }
  for (let i = sparks.length - 1; i >= 0; i--) { const s = sparks[i]; s.x += s.vx * dt; s.y += s.vy * dt; if ((s.l -= dt) <= 0) { sparks.splice(i, 1); continue; } ctx.globalAlpha = Math.max(0, s.l / 0.55); ctx.fillStyle = s.col; ctx.fillRect(s.x, s.y, 5.5, 5.5); ctx.globalAlpha = 1; }
  if (flash > 0) { ctx.fillStyle = `rgba(233,213,255,${flash})`; ctx.fillRect(camX, 0, viewW, canvas.height / camZoom); flash = Math.max(0, flash - dt * 2.2); }
  ctx.restore();

  document.getElementById("hp1").style.width = `${p1.hp}%`; document.getElementById("hp2").style.width = `${p2.hp}%`;
  document.getElementById("comboTxt").textContent = p1.dharma > 0 ? "DHARMA" : (p1.combo >= 2 ? `${p1.combo}x DAO` : "");
  if (p1.hp <= 0 || p2.hp <= 0) { document.getElementById("win").textContent = p1.hp > 0 ? "DAO-1 MENANG" : "DEMON MENANG"; document.getElementById("over").classList.add("show"); }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
