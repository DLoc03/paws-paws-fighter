"use strict";
/* Paws Paws Fighter — slice 1: local core + vs CPU + training.
   Fixed 60 Hz simulation so the same core can be driven by the
   Cloudflare Worker/Durable Object in the 2P online slice. */

const W = 960, H = 540, GROUND = 462, GRAVITY = 2100;
const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

const images = {};
const stickerImages = {};

/* Every character gets a deliberate white sticker outline. Besides the
   sticker look, it swallows the uneven white fringe left on some meme
   cutouts (Cheems) so the edge reads as one clean border. The outline is
   baked once per sprite: white silhouette stamped in a ring around the
   original, which is then drawn on top. */
function makeSticker(img) {
  const r = Math.max(7, Math.round(img.naturalHeight * 0.024));
  const pad = r + 2;
  const silhouette = document.createElement("canvas");
  silhouette.width = img.naturalWidth; silhouette.height = img.naturalHeight;
  const sctx = silhouette.getContext("2d");
  sctx.drawImage(img, 0, 0);
  sctx.globalCompositeOperation = "source-in";
  sctx.fillStyle = "#ffffff";
  sctx.fillRect(0, 0, silhouette.width, silhouette.height);

  const out = document.createElement("canvas");
  out.width = img.naturalWidth + pad * 2;
  out.height = img.naturalHeight + pad * 2;
  const octx = out.getContext("2d");
  for (const ring of [r, r * 0.62, r * 0.3]) {
    const steps = 24;
    for (let i = 0; i < steps; i++) {
      const a = i / steps * Math.PI * 2;
      octx.drawImage(silhouette, pad + Math.cos(a) * ring, pad + Math.sin(a) * ring);
    }
  }
  octx.drawImage(img, pad, pad);
  // Display size of the original artwork inside the padded sticker canvas.
  out.dataset.artW = img.naturalWidth;
  out.dataset.artH = img.naturalHeight;
  return out;
}

for (const [name, src] of Object.entries(window.PAWS_ASSETS || {})) {
  const img = new Image();
  img.onload = () => { stickerImages[name] = makeSticker(img); };
  img.src = src;
  images[name] = img;
}

const CHARACTERS = {
  oia: {
    name: "MÈO OIA", nativeFacing: 1, height: 172, speed: 335, jump: 860,
    light: { kind: "light", dur: .32, recover: .16, from: .07, to: .20, range: 108, dmg: 5, knockX: 300, knockY: -120, stun: .30, label: "TÁT MÈO!" },
    heavy: { kind: "heavy", dur: .54, recover: .26, from: .18, to: .34, range: 128, dmg: 10, knockX: 560, knockY: -300, stun: .45, lunge: 460, label: "HÚC ĐẦU!" },
    airLight: { kind: "airLight", dur: .34, recover: .10, from: .06, to: .20, range: 112, dmg: 5, knockX: 340, knockY: -170, stun: .30, diveX: 310, diveY: 40, label: "TÁT TRÊN KHÔNG!" },
    airHeavy: { kind: "airHeavy", dur: .50, recover: .18, from: .14, to: .32, range: 122, dmg: 9, knockX: 540, knockY: -230, stun: .42, diveX: 440, diveY: 540, label: "HÚC LAO XUỐNG!" },
    specialLabel: "OIA OIA OIA!!!"
  },
  shiba: {
    name: "SHIBA", nativeFacing: -1, height: 160, speed: 285, jump: 800,
    light: { kind: "light", dur: .44, recover: .20, from: .14, to: .29, range: 154, dmg: 6, knockX: 360, knockY: -90, stun: .34, label: "VUNG GẬY!" },
    heavy: { kind: "heavy", dur: .64, recover: .30, from: .27, to: .43, range: 142, dmg: 12, knockX: 210, knockY: -660, stun: .52, label: "BỔ GẬY!" },
    airLight: { kind: "airLight", dur: .40, recover: .12, from: .10, to: .26, range: 152, dmg: 6, knockX: 390, knockY: -130, stun: .32, diveX: 240, diveY: 60, label: "VUNG GẬY TRÊN KHÔNG!" },
    airHeavy: { kind: "airHeavy", dur: .56, recover: .20, from: .20, to: .38, range: 140, dmg: 11, knockX: 250, knockY: -640, stun: .50, diveX: 300, diveY: 640, label: "BỔ GẬY TỪ TRÊN TRỜI!" },
    specialLabel: "BIẾN HÌNH CƠ BẮP!"
  }
};
const BUFF = {
  light: { kind: "light", dur: .38, recover: .18, from: .10, to: .24, range: 172, dmg: 9, knockX: 520, knockY: -180, stun: .40, label: "ĐẤM CƠ BẮP!" },
  heavy: { kind: "heavy", dur: .58, recover: .28, from: .20, to: .38, range: 184, dmg: 15, knockX: 760, knockY: -380, stun: .55, lunge: 300, label: "ĐẤM TRỜI GIÁNG!" },
  airLight: { kind: "airLight", dur: .38, recover: .12, from: .08, to: .24, range: 176, dmg: 9, knockX: 560, knockY: -200, stun: .38, diveX: 300, diveY: 80, label: "ĐẤM TRÊN KHÔNG!" },
  airHeavy: { kind: "airHeavy", dur: .54, recover: .20, from: .18, to: .36, range: 182, dmg: 14, knockX: 720, knockY: -420, stun: .52, diveX: 380, diveY: 600, label: "ĐẤM SẤM SÉT!" }
};
const DIFFICULTY = {
  easy:   { label: "DỄ",   react: .46, aggression: .38, block: .12, special: .55 },
  normal: { label: "THƯỜNG", react: .29, aggression: .58, block: .27, special: .85 },
  hard:   { label: "KHÓ",  react: .17, aggression: .78, block: .46, special: 1 }
};

let mode = "menu";           // menu | cpu | training
let difficulty = "normal";
let playerChar = "oia";
let fighters = [];
let particles = [], floaters = [];
let timer = 99, elapsed = 0, announce = "", announceT = 0;
let hitstop = 0, shake = 0, paused = false, over = false, winner = null;
let soundOn = true, audioCtx = null;

const keys = {};
const touch = {};
const buffered = {};   // taps shorter than one frame must still register
addEventListener("keydown", e => {
  if (["ArrowLeft","ArrowRight","ArrowUp","ArrowDown","Space"].includes(e.code)) e.preventDefault();
  keys[e.code] = true;
  if (!e.repeat) buffered[e.code] = true;
  initAudio();
  if (e.code === "KeyP" || e.code === "Escape") togglePause();
  if (e.code === "KeyM") toggleSound();
  if (e.code === "KeyR" && mode !== "menu") startMatch(mode);
});
addEventListener("keyup", e => { keys[e.code] = false; });

function emptyInput() {
  return { left:false, right:false, jump:false, crouch:false, light:false, heavy:false, block:false, special:false };
}
function playerInput() {
  const input = {
    left: !!(keys.KeyA || keys.ArrowLeft || touch.left),
    right: !!(keys.KeyD || keys.ArrowRight || touch.right),
    jump: !!(keys.KeyW || keys.ArrowUp || buffered.KeyW || buffered.ArrowUp || touch.jump),
    crouch: !!(keys.KeyS || keys.ArrowDown || touch.crouch),
    light: !!(keys.KeyJ || buffered.KeyJ || touch.light),
    heavy: !!(keys.KeyK || buffered.KeyK || touch.heavy),
    block: !!(keys.KeyL || touch.block),
    special: !!(keys.KeyU || buffered.KeyU || touch.special)
  };
  for (const k of Object.keys(buffered)) delete buffered[k];
  return input;
}

function makeFighter(char, x, isPlayer) {
  return {
    char, x, y: GROUND, vx: 0, vy: 0, facing: isPlayer ? 1 : -1,
    hp: 100, energy: 0, isPlayer,
    attack: null, hurtT: 0, blocking: false, crouching: false,
    recoverT: 0, combo: 0, comboT: 0, knockdownT: 0, invulnT: 0,
    airAttackUsed: false, landSquashT: 0, lastHitKind: "",
    spinT: 0, spinAngle: 0, spinHitT: 0, oiaT: 0,
    buffT: 0, transformT: 0, walkT: 0, victoryT: 0,
    prev: emptyInput(), ai: { t: 0, input: emptyInput() }
  };
}

function startMatch(nextMode) {
  mode = nextMode;
  difficulty = document.getElementById("difficulty").value;
  const foeChar = playerChar === "oia" ? "shiba" : "oia";
  fighters = [makeFighter(playerChar, 285, true), makeFighter(foeChar, 675, false)];
  particles = []; floaters = [];
  timer = 99; elapsed = 0; hitstop = 0; shake = 0;
  paused = false; over = false; winner = null;
  announce = mode === "training" ? "LUYỆN TẬP!" : "ĐẤU!";
  announceT = 1.1;
  document.getElementById("menu").classList.add("hidden");
  document.getElementById("result").classList.add("hidden");
  document.getElementById("training-panel").classList.toggle("hidden", mode !== "training");
  initAudio();
}

function backToMenu() {
  mode = "menu"; over = false; paused = false;
  document.getElementById("menu").classList.remove("hidden");
  document.getElementById("result").classList.add("hidden");
  document.getElementById("training-panel").classList.add("hidden");
  const foeChar = playerChar === "oia" ? "shiba" : "oia";
  fighters = [makeFighter(playerChar, 285, true), makeFighter(foeChar, 675, false)];
}

function attackDef(f) {
  if (!f.attack) return null;
  if (f.char === "shiba" && f.buffT > 0) return BUFF[f.attack.type];
  return CHARACTERS[f.char][f.attack.type];
}
function bodyRect(f) {
  const buff = f.char === "shiba" && f.buffT > 0;
  const w = buff ? 128 : 88;
  const h = f.crouching || f.blocking ? 108 : (buff ? 232 : 152);
  return { x: f.x - w / 2, y: f.y - h, w, h };
}
function attackRect(f) {
  const def = attackDef(f);
  if (!def || f.attack.t < def.from || f.attack.t > def.to) return null;
  const w = def.range;
  const x = f.facing > 0 ? f.x + 18 : f.x - 18 - w;
  return { x, y: f.y - 168, w, h: 150 };
}
function overlaps(a, b) {
  return a && b && a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

function addFloater(x, y, text, color) {
  floaters.push({ x, y, text, color: color || "#fff", t: 0, life: .95 });
}
function burst(x, y, color, n) {
  for (let i = 0; i < (n || 12); i++) {
    const a = Math.random() * Math.PI * 2, s = 90 + Math.random() * 330;
    particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 120, t: 0, life: .35 + Math.random() * .4, color, r: 2 + Math.random() * 5 });
  }
}

function initAudio() {
  if (!audioCtx) {
    try { audioCtx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { /* no audio */ }
  }
  if (audioCtx && audioCtx.state === "suspended") audioCtx.resume();
}
function tone(freq, dur, type, vol, slideTo) {
  if (!soundOn || !audioCtx) return;
  const t = audioCtx.currentTime;
  const osc = audioCtx.createOscillator(), gain = audioCtx.createGain();
  osc.type = type || "sine";
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  gain.gain.setValueAtTime(vol || .12, t);
  gain.gain.exponentialRampToValueAtTime(.001, t + dur);
  osc.connect(gain).connect(audioCtx.destination);
  osc.start(t); osc.stop(t + dur);
}
function sfx(name) {
  if (name === "swing") tone(520, .12, "triangle", .05, 180);
  else if (name === "hit") { tone(150, .16, "square", .14, 55); tone(720, .07, "triangle", .07, 300); }
  else if (name === "block") tone(320, .1, "square", .08, 210);
  else if (name === "jump") tone(300, .16, "sine", .06, 620);
  else if (name === "oia") tone(880 + Math.random() * 260, .17, "sawtooth", .045, 1320);
  else if (name === "transform") { tone(196, .5, "sawtooth", .1, 392); tone(294, .5, "triangle", .1, 588); }
  else if (name === "ko") { tone(392, .5, "square", .12, 98); }
}

function startAttack(f, type) {
  f.attack = { type, t: 0, hasHit: false };
  const def = attackDef(f);
  if (def.lunge && f.y >= GROUND - 1) f.vx = f.facing * def.lunge;
  if (type === "airLight" || type === "airHeavy") {
    f.airAttackUsed = true;              // one air attack per jump
    f.vx = f.facing * (def.diveX || 260);
    f.vy = Math.max(f.vy, def.diveY || 0);
  }
  addFloater(f.x, f.y - 205, def.label, f.char === "oia" ? "#ffd166" : "#ffb703");
  sfx("swing");
}
function startSpecial(f, foe) {
  if (f.energy < 100 || f.spinT > 0 || f.transformT > 0) return;
  f.energy = 0;
  f.attack = null;
  announce = CHARACTERS[f.char].name + ": " + CHARACTERS[f.char].specialLabel;
  announceT = 1.25;
  if (f.char === "oia") {
    f.spinT = 2.4; f.spinHitT = 0; f.oiaT = 0;
    f.vx = f.facing * 390;
    if (f.y >= GROUND - 1) f.vy = -260;
  } else {
    f.transformT = .55; f.buffT = 7;
    burst(f.x, f.y - 110, "#ffd166", 30);
    shake = Math.max(shake, 7);
    sfx("transform");
  }
}

function applyHit(attacker, defender, def) {
  // Knocked down / waking up: fully invulnerable, spam whiffs through.
  if (defender.knockdownT > 0 || defender.invulnT > 0) return false;
  const blocked = defender.blocking && defender.y >= GROUND - 1 && defender.hurtT <= 0;
  // Anti-spam: every extra hit in the same chain deals less damage, stuns
  // for less time and knocks the defender farther away, while the attacker
  // is pushed back — so mashing light attack opens a gap the defender can
  // block, jump or counter through instead of being stun-locked to death.
  const combo = blocked ? 0 : (defender.comboT > 0 ? defender.combo : 0);
  const dmgScale = Math.max(.35, 1 - combo * .13);
  const dmg = blocked ? 1 : Math.max(1, Math.round(def.dmg * dmgScale));
  defender.hp = clamp(defender.hp - dmg, 0, 100);
  attacker.energy = clamp(attacker.energy + (blocked ? 4 : Math.max(4, 13 - combo * 2)), 0, 100);
  defender.energy = clamp(defender.energy + (blocked ? 9 : 10), 0, 100);
  defender.vx = attacker.facing * def.knockX * (blocked ? .5 : 1 + combo * .20);
  if (attacker.y >= GROUND - 1) {
    attacker.vx -= attacker.facing * (blocked ? 190 : 95 + combo * 60);
  }
  if (!blocked) {
    defender.combo = combo + 1;
    defender.comboT = 1.0;
    defender.lastHitKind = def.kind || "";
    defender.vy = def.knockY;
    defender.hurtT = Math.max(.13, def.stun * (1 - combo * .17));
    defender.attack = null;
    defender.recoverT = Math.max(defender.recoverT, .08);
    if (defender.spinT > 0 && def.dmg >= 10) defender.spinT = 0;
  }
  const hx = defender.x - attacker.facing * 35, hy = defender.y - 115;
  burst(hx, hy, blocked ? "#a8dadc" : "#ffd166", blocked ? 8 : 16);
  addFloater(defender.x, defender.y - 195,
    blocked ? "ĐỠ! -1" : "-" + dmg + (combo >= 2 ? "  COMBO x" + (combo + 1) : ""),
    blocked ? "#a8dadc" : "#ff5964");
  hitstop = blocked ? .025 : .055;
  shake = Math.max(shake, blocked ? 3 : 6);
  sfx(blocked ? "block" : "hit");
  checkEnd();
  return true;
}

function checkEnd() {
  if (over || mode === "training") return;
  const [a, b] = fighters;
  if (a.hp <= 0 || b.hp <= 0 || timer <= 0) {
    over = true;
    winner = a.hp === b.hp ? null : (a.hp > b.hp ? a : b);
    announce = timer <= 0 && a.hp > 0 && b.hp > 0 ? "HẾT GIỜ!" : "K.O.!";
    announceT = 1.6;
    sfx("ko");
    setTimeout(() => {
      if (!over) return;
      document.getElementById("result-title").textContent = announce;
      document.getElementById("result-sub").textContent = winner
        ? CHARACTERS[winner.char].name + (winner.isPlayer ? " của bạn thắng!" : " (máy) thắng. Đánh lại nhé!")
        : "Hòa! Hai đứa cùng bẹp như nhau.";
      document.getElementById("result").classList.remove("hidden");
    }, 1250);
  }
}

function cpuInput(f, foe, dt, level) {
  const cfg = DIFFICULTY[level] || DIFFICULTY.normal;
  f.ai.t -= dt;
  const dist = Math.abs(foe.x - f.x);
  const toward = foe.x > f.x ? "right" : "left";
  const away = foe.x > f.x ? "left" : "right";
  if (f.ai.t <= 0) {
    f.ai.t = cfg.react * (0.75 + Math.random() * 0.6);
    const input = emptyInput();
    const foeAttacking = foe.attack && dist < 230;
    if (f.energy >= 100 && Math.random() < cfg.special &&
        (f.char === "shiba" || (dist > 150 && dist < 520))) {
      input.special = true;
    } else if (foeAttacking && Math.random() < cfg.block) {
      input.block = true;
    } else if (foe.knockdownT > 0) {
      if (Math.random() < .6) input[away] = true;   // back off, no corpse-beating
    } else if (f.y < GROUND - 30 && !f.airAttackUsed && dist < 300 && Math.random() < cfg.aggression) {
      if (Math.random() < .6) input.light = true; else input.heavy = true;
    } else if (dist > 150) {
      input[toward] = true;
      if (Math.random() < .14) input.jump = true;
      if (f.char === "oia" && dist < 330 && Math.random() < cfg.aggression * .45) input.heavy = true;
    } else if (Math.random() < cfg.aggression) {
      if (Math.random() < .62) input.light = true; else input.heavy = true;
    } else if (Math.random() < .35) {
      input[away] = true;
    } else if (Math.random() < .3) {
      input.crouch = true;
    } else {
      input[toward] = true;
    }
    f.ai.input = input;
  }
  return f.ai.input;
}

function dummyInput(f, foe, dt) {
  const behavior = document.getElementById("dummy-behavior").value;
  if (behavior === "block") { const i = emptyInput(); i.block = true; return i; }
  if (behavior === "fight") return cpuInput(f, foe, dt, "easy");
  return emptyInput();
}

function updateFighter(f, foe, input, dt) {
  const cfg = CHARACTERS[f.char];
  const pressed = {};
  for (const k of Object.keys(input)) pressed[k] = input[k] && !f.prev[k];
  f.prev = { ...input };

  f.hurtT = Math.max(0, f.hurtT - dt);
  f.recoverT = Math.max(0, f.recoverT - dt);
  f.invulnT = Math.max(0, f.invulnT - dt);
  f.landSquashT = Math.max(0, f.landSquashT - dt);
  if (f.comboT > 0) {
    f.comboT -= dt;
    if (f.comboT <= 0) f.combo = 0;
  }
  if (f.knockdownT > 0) {
    f.knockdownT -= dt;
    // Roll away while down to choose where to get up.
    if (pressed.left || pressed.right) {
      f.vx = (pressed.right ? 1 : -1) * 380;
      f.knockdownT = Math.min(f.knockdownT, .32);
    }
    if (f.knockdownT <= 0) { f.knockdownT = 0; f.combo = 0; f.comboT = 0; }
  }
  f.transformT = Math.max(0, f.transformT - dt);
  if (f.buffT > 0) {
    f.buffT -= dt;
    if (f.buffT <= 0) { f.buffT = 0; addFloater(f.x, f.y - 220, "XẸP LẠI...", "#d9ccff"); }
  }
  const busy = f.hurtT > 0 || f.transformT > 0 || f.knockdownT > 0 || over;
  const grounded = f.y >= GROUND - 1;

  if (!busy && !f.attack && f.spinT <= 0) {
    f.facing = foe.x >= f.x ? 1 : -1;   // flip horizontal toward opponent
  }

  f.blocking = !busy && !f.attack && f.spinT <= 0 && input.block && grounded;
  f.crouching = !busy && !f.attack && f.spinT <= 0 && input.crouch && grounded && !f.blocking;

  if (!busy && f.spinT <= 0) {
    if (pressed.special) startSpecial(f, foe);
    else if (!f.attack && !f.blocking && !f.crouching && f.recoverT <= 0) {
      if (grounded) {
        if (pressed.light) startAttack(f, "light");
        else if (pressed.heavy) startAttack(f, "heavy");
      } else if (!f.airAttackUsed) {
        if (pressed.light) startAttack(f, "airLight");
        else if (pressed.heavy) startAttack(f, "airHeavy");
      }
    }
  }

  if (f.spinT > 0) {
    f.spinT -= dt;
    f.spinAngle += dt * 19;
    f.oiaT -= dt; f.spinHitT -= dt;
    if (f.oiaT <= 0) {
      f.oiaT = .27;
      addFloater(f.x + (Math.random() * 70 - 35), f.y - 205 - Math.random() * 35, "OIA!", "#ffd166");
      sfx("oia");
    }
    // Roll toward the opponent, bouncing off walls.
    f.vx += f.facing * 1500 * dt;
    f.vx = clamp(f.vx, -470, 470);
    if (grounded && Math.abs(foe.x - f.x) < 190) f.vy = -430;
    const spinRect = { x: f.x - 78, y: f.y - 165, w: 156, h: 165 };
    if (f.spinHitT <= 0 && overlaps(spinRect, bodyRect(foe)) && foe.transformT <= 0) {
      f.spinHitT = .38;
      applyHit(f, foe, { kind: "special", dmg: 4, knockX: 430, knockY: -330, stun: .34 });
    }
    if (f.spinT <= 0) { f.hurtT = Math.max(f.hurtT, .45); addFloater(f.x, f.y - 205, "CHÓNG MẶT...", "#d9ccff"); }
  } else if (!busy && !f.blocking && !f.crouching && !f.attack) {
    const speed = cfg.speed * (f.buffT > 0 ? 1.12 : 1);
    if (input.left) { f.vx = -speed; f.walkT += dt; }
    else if (input.right) { f.vx = speed; f.walkT += dt; }
    else if (grounded) f.vx *= Math.pow(.0001, dt); // fast ground friction
    if (pressed.jump && grounded) { f.vy = -cfg.jump; sfx("jump"); burst(f.x, GROUND, "#ffffff", 6); }
  } else if (grounded && f.hurtT <= 0 && !f.attack) {
    f.vx *= Math.pow(.0001, dt);
  }

  if (f.attack) {
    f.attack.t += dt;
    const def = attackDef(f);
    const rect = attackRect(f);
    if (rect && !f.attack.hasHit && foe.transformT <= 0 && overlaps(rect, bodyRect(foe))) {
      f.attack.hasHit = true;
      applyHit(f, foe, def);
    }
    if (f.attack.t >= def.dur) {
      f.recoverT = def.recover || .14;
      f.attack = null;
    }
  }

  const wasAirborne = f.y < GROUND - 1;
  const fallSpeed = f.vy;
  f.vy += GRAVITY * dt;
  f.x += f.vx * dt;
  f.y += f.vy * dt;
  if (f.y >= GROUND) {
    if (wasAirborne) {
      f.airAttackUsed = false;
      f.landSquashT = .16;
      if (fallSpeed > 520) burst(f.x, GROUND, "#ffe9bd", 10);
      // Hard fall after a heavy / long combo: knocked down, invulnerable
      // while down and briefly while getting up, free to roll away.
      const hardHit = ["heavy", "airHeavy", "special"].includes(f.lastHitKind) || f.combo >= 4;
      if (f.comboT > 0 && hardHit && fallSpeed > 260 && f.knockdownT <= 0 && !over) {
        f.knockdownT = .85;
        f.invulnT = 1.25;
        f.hurtT = 0;
        f.attack = null;
        f.vx *= .35;
        addFloater(f.x, f.y - 150, "NGÃ RỒI!", "#d9ccff");
        burst(f.x, GROUND - 6, "#ffe9bd", 18);
        shake = Math.max(shake, 5);
      }
    }
    f.y = GROUND; f.vy = 0;
    if (f.hurtT <= 0 && !f.attack && f.spinT <= 0) f.vx *= Math.pow(.001, dt);
  }
  f.x = clamp(f.x, 62, W - 62);
  if (f.spinT > 0 && (f.x <= 64 || f.x >= W - 64)) f.vx = -f.vx * .8;
}

function separateFighters() {
  const [a, b] = fighters;
  const min = 92, dx = b.x - a.x;
  if (Math.abs(dx) < min && Math.abs(a.y - b.y) < 130) {
    const push = (min - Math.abs(dx)) / 2 * (dx >= 0 ? 1 : -1);
    a.x = clamp(a.x - push, 62, W - 62);
    b.x = clamp(b.x + push, 62, W - 62);
  }
}

function step(dt) {
  if (mode === "menu" || paused) return;
  elapsed += dt;
  if (announceT > 0) announceT -= dt;
  if (hitstop > 0) { hitstop -= dt; return; }
  if (mode === "cpu" && !over) { timer = Math.max(0, timer - dt); if (timer <= 0) checkEnd(); }

  const [p, foe] = fighters;
  updateFighter(p, foe, over ? emptyInput() : playerInput(), dt);
  const foeIn = over ? emptyInput()
    : mode === "training" ? dummyInput(foe, p, dt)
    : cpuInput(foe, p, dt, difficulty);
  updateFighter(foe, p, foeIn, dt);
  separateFighters();

  if (mode === "training") {
    if (document.getElementById("lock-hp").checked) { p.hp = 100; foe.hp = 100; }
    if (document.getElementById("lock-energy").checked) {
      for (const f of fighters) if (f.spinT <= 0 && f.buffT <= 0 && f.transformT <= 0) f.energy = 100;
    }
  }
  for (const pt of particles) { pt.t += dt; pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vy += 900 * dt; }
  particles = particles.filter(pt => pt.t < pt.life);
  for (const fl of floaters) { fl.t += dt; fl.y -= 46 * dt; }
  floaters = floaters.filter(fl => fl.t < fl.life);
  shake = Math.max(0, shake - dt * 26);
}

/* Scene layers, back to front:
   1. Background (rearmost) — drop a file named background.png / .jpg / .webp
      next to index.html (1920x1080 recommended) and it is cover-cropped
      behind everything. Until then a placeholder sky is drawn.
   2. Arena floor — the designed fighting platform.
   3. Fighters, effects, HUD. */
const backgroundImage = new Image();
let backgroundReady = false;
(function loadBackground(candidates) {
  if (!candidates.length) return;
  const img = new Image();
  img.onload = () => { backgroundImage.src = img.src; backgroundReady = true; };
  img.onerror = () => loadBackground(candidates.slice(1));
  img.src = candidates[0];
})(["background.png", "background.jpg", "background.webp"]);

function drawBackgroundLayer(t) {
  if (backgroundReady && backgroundImage.naturalWidth) {
    const scale = Math.max(W / backgroundImage.naturalWidth, H / backgroundImage.naturalHeight);
    const w = backgroundImage.naturalWidth * scale, h = backgroundImage.naturalHeight * scale;
    ctx.drawImage(backgroundImage, (W - w) / 2, (H - h) / 2, w, h);
    return;
  }
  // Placeholder background until a real one is supplied.
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, "#7ec8e3"); sky.addColorStop(.55, "#cdeffd"); sky.addColorStop(1, "#ffe9bd");
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#ffd166";
  ctx.beginPath(); ctx.arc(842, 82, 42, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,.92)";
  for (const [cx, cy, s] of [[150, 78, 1], [430, 54, .75], [660, 105, .9]]) {
    const x = cx + Math.sin(t * .12 + cx) * 14;
    ctx.beginPath();
    ctx.ellipse(x, cy, 58 * s, 24 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(x + 42 * s, cy + 5, 44 * s, 19 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = "#8ecb8f";
  ctx.beginPath(); ctx.ellipse(120, GROUND + 8, 330, 92, 0, Math.PI, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#76b97e";
  ctx.beginPath(); ctx.ellipse(850, GROUND + 10, 360, 104, 0, Math.PI, Math.PI * 2); ctx.fill();
  for (let i = 0; i < 46; i++) {
    const x = 18 + i * 20.5, y = 392 + (i % 3) * 17 + Math.abs(Math.sin(t * 3 + i)) * -5;
    ctx.fillStyle = ["#e76f51", "#2a9d8f", "#e9c46a", "#7b5ea7"][i % 4];
    ctx.beginPath(); ctx.arc(x, y, 7, 0, Math.PI * 2); ctx.fill();
  }
}

function pawPrint(x, y, s, color) {
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.ellipse(x, y, 17 * s, 13 * s, 0, 0, Math.PI * 2); ctx.fill();
  for (const [dx, dy, r] of [[-19, -11, 6.5], [-7, -17, 7], [7, -17, 7], [19, -11, 6.5]]) {
    ctx.beginPath(); ctx.ellipse(x + dx * s, y + dy * s, r * s, r * 1.25 * s, 0, 0, Math.PI * 2); ctx.fill();
  }
}

function drawArenaFloor(t) {
  const backY = GROUND - 16, frontY = GROUND + 22;
  const backL = 74, backR = W - 74, frontL = 30, frontR = W - 30;

  // Soft shadow the platform casts on whatever background is behind it.
  ctx.fillStyle = "rgba(30,18,50,.28)";
  ctx.beginPath(); ctx.ellipse(W / 2, frontY + 30, 470, 26, 0, 0, Math.PI * 2); ctx.fill();

  // Top surface: perspective wooden deck the fighters stand on.
  const deck = ctx.createLinearGradient(0, backY, 0, frontY);
  deck.addColorStop(0, "#d99a5b"); deck.addColorStop(1, "#b97a42");
  ctx.fillStyle = deck;
  ctx.beginPath();
  ctx.moveTo(backL, backY); ctx.lineTo(backR, backY);
  ctx.lineTo(frontR, frontY); ctx.lineTo(frontL, frontY);
  ctx.closePath(); ctx.fill();

  ctx.save();
  ctx.clip();
  // Planks running front-to-back, converging with perspective.
  for (let i = 0; i <= 14; i++) {
    const p = i / 14;
    const bx = backL + (backR - backL) * p;
    const fx = frontL + (frontR - frontL) * p;
    if (i % 2 === 0) {
      const p2 = (i + 1) / 14;
      ctx.fillStyle = "rgba(255,235,200,.10)";
      ctx.beginPath();
      ctx.moveTo(bx, backY); ctx.lineTo(backL + (backR - backL) * p2, backY);
      ctx.lineTo(frontL + (frontR - frontL) * p2, frontY); ctx.lineTo(fx, frontY);
      ctx.closePath(); ctx.fill();
    }
    ctx.strokeStyle = "rgba(101,58,28,.55)"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(bx, backY); ctx.lineTo(fx, frontY); ctx.stroke();
  }
  // Cross seams + scuffs from many meme battles.
  ctx.strokeStyle = "rgba(101,58,28,.35)";
  for (const p of [.3, .62]) {
    const y = backY + (frontY - backY) * p;
    const l = backL + (frontL - backL) * p, r = backR + (frontR - backR) * p;
    ctx.beginPath(); ctx.moveTo(l, y); ctx.lineTo(r, y); ctx.stroke();
  }
  ctx.strokeStyle = "rgba(80,45,20,.28)"; ctx.lineWidth = 3; ctx.lineCap = "round";
  for (const [x, y, len, ang] of [[210, 468, 44, .12], [700, 472, 58, -.08], [420, 478, 36, .2], [585, 460, 30, -.16]]) {
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + len * Math.cos(ang), y + len * Math.sin(ang) * .3); ctx.stroke();
  }
  // Painted centre emblem: ring + paw, squashed by perspective.
  ctx.strokeStyle = "rgba(255,247,232,.75)"; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.ellipse(W / 2, (backY + frontY) / 2 + 2, 118, 17, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.save();
  ctx.translate(W / 2, (backY + frontY) / 2 + 4); ctx.scale(1, .34);
  pawPrint(0, 0, 1.15, "rgba(255,247,232,.8)");
  ctx.restore();
  // Centre line the fighters cross when they swap sides.
  ctx.strokeStyle = "rgba(255,209,102,.65)"; ctx.lineWidth = 3; ctx.setLineDash([7, 7]);
  ctx.beginPath(); ctx.moveTo(W / 2, backY + 2); ctx.lineTo(W / 2, frontY - 2); ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // Golden trim around the deck edge.
  ctx.strokeStyle = "#ffd166"; ctx.lineWidth = 4; ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(backL, backY); ctx.lineTo(backR, backY);
  ctx.lineTo(frontR, frontY); ctx.lineTo(frontL, frontY);
  ctx.closePath(); ctx.stroke();
  ctx.strokeStyle = "rgba(90,50,20,.8)"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(frontL, frontY + 3); ctx.lineTo(frontR, frontY + 3); ctx.stroke();

  // Front apron of the platform.
  const apron = ctx.createLinearGradient(0, frontY, 0, H);
  apron.addColorStop(0, "#7c4a2d"); apron.addColorStop(1, "#5b341e");
  ctx.fillStyle = apron;
  ctx.beginPath();
  ctx.moveTo(frontL, frontY); ctx.lineTo(frontR, frontY);
  ctx.lineTo(frontR - 14, H); ctx.lineTo(frontL + 14, H);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(40,22,10,.5)"; ctx.lineWidth = 2;
  for (let i = 1; i < 10; i++) {
    const x = frontL + (frontR - frontL) * i / 10;
    ctx.beginPath(); ctx.moveTo(x, frontY + 4); ctx.lineTo(x - 6, H); ctx.stroke();
  }
  pawPrint(120, frontY + 30, .8, "rgba(255,209,102,.85)");
  pawPrint(W - 120, frontY + 30, .8, "rgba(255,209,102,.85)");
  ctx.fillStyle = "#ffe9bd";
  ctx.font = "900 26px system-ui"; ctx.textAlign = "center";
  ctx.fillText("★ PAWS PAWS ARENA ★", W / 2, frontY + 40);

  // Corner posts with little flags, planted on the back corners of the deck.
  for (const [x, dir, color] of [[backL + 6, 1, "#e76f51"], [backR - 6, -1, "#2a9d8f"]]) {
    ctx.strokeStyle = "#6b4226"; ctx.lineWidth = 7; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(x, backY + 4); ctx.lineTo(x, backY - 86); ctx.stroke();
    ctx.fillStyle = "#ffd166";
    ctx.beginPath(); ctx.arc(x, backY - 90, 7, 0, Math.PI * 2); ctx.fill();
    const wave = Math.sin(t * 5 + x) * 5;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, backY - 84);
    ctx.quadraticCurveTo(x + dir * 30, backY - 90 + wave, x + dir * 56, backY - 78 + wave);
    ctx.quadraticCurveTo(x + dir * 30, backY - 68 + wave, x, backY - 60);
    ctx.closePath(); ctx.fill();
    pawPrint(x + dir * 24, backY - 73 + wave * .6, .42, "rgba(255,247,232,.95)");
  }
}

function spriteFor(f) {
  if (f.char === "oia") return { img: stickerImages.oia || images.oia, native: 1 };
  const buff = f.buffT > 0;
  let name = "shibaIdle";
  if (f.transformT > 0 || buff) name = "shibaTransform";
  if (over && winner === f) name = "shibaVictory";
  else if (f.knockdownT > 0) name = buff ? "shibaTransform" : "shibaHurt";
  else if (f.hurtT > 0) name = buff ? "shibaTransform" : "shibaHurt";
  else if (f.attack) {
    name = buff ? "shibaBuffPunch"
      : (f.attack.type === "light" || f.attack.type === "airLight") ? "shibaSwing" : "shibaBonk";
  }
  else if (f.blocking || f.crouching) name = buff ? "shibaTransform" : "shibaBlock";
  else if (f.y < GROUND - 4) name = buff ? "shibaTransform" : "shibaJump";
  else if (Math.abs(f.vx) > 35) name = buff ? "shibaTransform" : "shibaForward";
  return { img: stickerImages[name] || images[name], native: buff || f.transformT > 0 ? 1 : -1 };
}

function drawFighter(f, t) {
  const cfg = CHARACTERS[f.char];
  const buff = f.char === "shiba" && f.buffT > 0;
  // Shadow
  const airH = clamp((GROUND - f.y) / 260, 0, 1);
  ctx.fillStyle = "rgba(0,0,0,.25)";
  ctx.beginPath(); ctx.ellipse(f.x, GROUND + 12, 66 * (1 - airH * .4), 13, 0, 0, Math.PI * 2); ctx.fill();

  const { img, native } = spriteFor(f);
  if (!img || (img.complete === false) || !(img.naturalWidth || img.width)) return;
  let h = buff ? 238 : cfg.height;
  let sx = 1, sy = 1, rot = 0, bob = 0;
  const grounded = f.y >= GROUND - 1;

  const falling = !grounded && f.vy > 170;
  if (f.char === "oia") {
    // One original photo, a different silhouette per state via deformation.
    if (f.spinT > 0) { rot = f.spinAngle; sx = sy = 1 + Math.sin(t * 24) * .07; h = 196; }
    else if (f.knockdownT > 0) { rot = f.facing * 1.32; sx = 1.06; sy = .9; bob = -16; }
    else if (f.hurtT > 0) { rot = Math.sin(t * 34) * .38; sx = .86; sy = 1.14; }
    else if (f.blocking) { sx = 1.36; sy = .54; }
    else if (f.crouching) { sx = 1.28; sy = .66; }
    else if (f.attack) {
      const p = f.attack.t / attackDef(f).dur;
      const stretch = Math.sin(Math.min(1, p) * Math.PI);
      if (f.attack.type === "light") { sx = 1 + stretch * .44; sy = 1 - stretch * .17; rot = f.facing * -.18 * stretch; }
      else if (f.attack.type === "heavy") { sx = 1 + stretch * .58; sy = 1 - stretch * .24; rot = f.facing * .14 * stretch; }
      else if (f.attack.type === "airLight") { sx = 1 + stretch * .4; sy = 1 - stretch * .12; rot = f.facing * -.42 * stretch; }
      else { sx = 1 + stretch * .5; sy = 1 - stretch * .18; rot = f.facing * .58 * stretch; } // airHeavy dive
    }
    else if (f.landSquashT > 0) { sx = 1.32; sy = .64; }
    else if (falling) { sx = 1.18; sy = .82; rot = f.facing * .2; }
    else if (!grounded) { sx = .82; sy = 1.22; rot = clamp(f.vx / 1500, -.32, .32); }
    else if (Math.abs(f.vx) > 35) {
      const waddle = Math.sin(f.walkT * 17);
      rot = f.facing * .07 + waddle * .13;
      sx = 1.06 + waddle * .05; sy = .95 - Math.abs(waddle) * .05;
      bob = Math.abs(Math.sin(f.walkT * 17)) * -8;
    }
    else { sy = 1 + Math.sin(t * 3.2 + (f.isPlayer ? 0 : 2)) * .04; sx = 2 - sy; rot = Math.sin(t * 1.6) * .025; }
    if (over && winner === f) bob = -Math.abs(Math.sin(t * 7)) * 34;
  } else if (buff) {
    // Buff Cheems is a different character, not a bigger toy: flexing idle,
    // stomping walk, pancake block, twisting hurt, lying knockdown.
    if (f.transformT > 0) { const p = 1 - f.transformT / .55; sx = sy = .78 + p * .4; rot = Math.sin(p * Math.PI) * .12; }
    else if (f.knockdownT > 0) { rot = f.facing * 1.3; sx = 1.05; sy = .92; bob = -20; }
    else if (f.hurtT > 0) { rot = Math.sin(t * 30) * .2; sx = .9; sy = 1.1; }
    else if (f.blocking) { sx = 1.18; sy = .78; }
    else if (f.crouching) { sx = 1.15; sy = .8; }
    else if (f.attack) {
      const p = f.attack.t / attackDef(f).dur;
      const stretch = Math.sin(Math.min(1, p) * Math.PI);
      sx = 1 + stretch * .2; sy = 1 - stretch * .08;
      rot = f.facing * (f.attack.type.startsWith("air") ? .3 : -.12) * stretch;
    }
    else if (f.landSquashT > 0) { sx = 1.3; sy = .68; }
    else if (falling) { sx = 1.16; sy = .84; rot = f.facing * .16; }
    else if (!grounded) { sx = .88; sy = 1.16; rot = clamp(f.vx / 1800, -.26, .26); }
    else if (Math.abs(f.vx) > 35) {
      const stomp = Math.sin(f.walkT * 13);
      rot = f.facing * .09 + stomp * .06;
      sx = 1.04 + Math.abs(stomp) * .06; sy = .97 - Math.abs(stomp) * .05;
      bob = Math.abs(stomp) * -11;
    }
    else {
      const flex = Math.sin(t * 4.4 + (f.isPlayer ? 0 : 1.5));
      sx = 1.03 + flex * .035; sy = 1 + flex * .02; rot = flex * .03;
    }
    if (over && winner === f) bob = -Math.abs(Math.sin(t * 7)) * 30;
  } else {
    if (f.knockdownT > 0) { rot = f.facing * 1.32; sx = 1.05; sy = .9; bob = -14; }
    else if (f.hurtT > 0) rot = Math.sin(t * 30) * .18;
    else if (f.attack) {
      const p = f.attack.t / attackDef(f).dur;
      const stretch = Math.sin(Math.min(1, p) * Math.PI);
      rot = f.facing * (f.attack.type === "airHeavy" ? .34 : f.attack.type === "airLight" ? -.2 : f.attack.type === "light" ? -.1 : .12) * stretch;
      sx = 1 + stretch * .08; sy = 1 - stretch * .05;
    }
    else if (f.landSquashT > 0) { sx = 1.28; sy = .68; }
    else if (falling) { sx = 1.14; sy = .86; rot = f.facing * .18; }
    else if (!grounded) { sx = .9; sy = 1.12; rot = clamp(f.vx / 2000, -.24, .24); }
    else if (Math.abs(f.vx) > 35) {
      rot = f.facing * .06 + Math.sin(f.walkT * 15) * .05;
      bob = Math.abs(Math.sin(f.walkT * 15)) * -8;
    }
    else { sy = 1 + Math.sin(t * 2.8 + (f.isPlayer ? 1 : 0)) * .03; sx = 2 - sy; }
    if (over && winner === f) bob = -Math.abs(Math.sin(t * 7)) * 26;
  }

  // Sticker canvas is padded by the outline; scale so the artwork itself
  // keeps height h and its feet stay on the floor line.
  const artW = Number(img.dataset && img.dataset.artW) || img.naturalWidth || img.width;
  const artH = Number(img.dataset && img.dataset.artH) || img.naturalHeight || img.height;
  const scale = h / artH;
  const w = (img.naturalWidth || img.width) * scale;
  const totalH = (img.naturalHeight || img.height) * scale;
  const padBottom = (totalH - h) / 2;
  ctx.save();
  ctx.translate(f.x, f.y + bob);
  ctx.rotate(rot);
  ctx.scale(f.facing * native * sx, sy);   // flip horizontal: image + attack side follow facing
  ctx.shadowColor = "rgba(30,18,50,.35)";
  ctx.shadowBlur = 7;
  ctx.shadowOffsetY = 4;
  ctx.drawImage(img, -w / 2, -totalH + padBottom, w, totalH);
  ctx.restore();

  // Attack swoosh, mirrored with facing
  if (f.attack) {
    const def = attackDef(f);
    if (f.attack.t >= def.from - .04 && f.attack.t <= def.to + .05) {
      ctx.save();
      ctx.translate(f.x, f.y - 105);
      ctx.scale(f.facing, 1);
      ctx.strokeStyle = f.char === "oia" ? "rgba(255,209,102,.9)" : "rgba(255,140,66,.9)";
      ctx.lineWidth = 9; ctx.lineCap = "round";
      ctx.beginPath(); ctx.arc(38, 0, def.range * .72, -.75, .75); ctx.stroke();
      ctx.restore();
    }
  }
  if (f.blocking) {
    ctx.save();
    ctx.translate(f.x + f.facing * 58, f.y - 82);
    ctx.fillStyle = "rgba(120,220,255,.28)";
    ctx.strokeStyle = "rgba(160,235,255,.9)"; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.ellipse(0, 0, 30, 74, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  if (f.knockdownT > 0) {
    ctx.save();
    ctx.fillStyle = "#ffd166"; ctx.font = "900 19px system-ui"; ctx.textAlign = "center";
    for (let i = 0; i < 3; i++) {
      const a = t * 4.5 + i * Math.PI * 2 / 3;
      ctx.fillText("★", f.x + f.facing * 66 + Math.cos(a) * 26, f.y - 42 + Math.sin(a) * 10);
    }
    ctx.restore();
  }
  if (f.transformT > 0) {
    const p = 1 - f.transformT / .55;
    ctx.save();
    ctx.translate(f.x, f.y - 105);
    for (let i = 0; i < 3; i++) {
      const rp = clamp(p * 1.3 - i * .16, 0, 1);
      if (rp <= 0) continue;
      ctx.strokeStyle = "rgba(255,183,3," + (0.85 * (1 - rp * .55)) + ")";
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.ellipse(0, 0, 42 + rp * 96, 30 + rp * 74, 0, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
  }
  if (f.spinT > 0) {
    ctx.save();
    ctx.translate(f.x, f.y - 92);
    ctx.strokeStyle = "rgba(255,209,102,.75)"; ctx.lineWidth = 6;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath(); ctx.arc(0, 0, 82 + i * 17, f.spinAngle + i, f.spinAngle + i + 3.8); ctx.stroke();
    }
    ctx.restore();
  }
  if (mode === "training" && document.getElementById("show-hitbox").checked) {
    const b = bodyRect(f);
    ctx.strokeStyle = "#00e5ff"; ctx.lineWidth = 2; ctx.strokeRect(b.x, b.y, b.w, b.h);
    const a = attackRect(f);
    if (a) { ctx.strokeStyle = "#ff1744"; ctx.strokeRect(a.x, a.y, a.w, a.h); }
  }
}

function drawBar(x, y, w, value, color, flip) {
  ctx.fillStyle = "rgba(28,18,58,.78)";
  ctx.beginPath(); ctx.roundRect(x - 3, y - 3, w + 6, 24, 8); ctx.fill();
  ctx.fillStyle = "#4a3b78"; ctx.fillRect(x, y, w, 18);
  const vw = w * clamp(value, 0, 100) / 100;
  ctx.fillStyle = color;
  ctx.fillRect(flip ? x + w - vw : x, y, vw, 18);
}
// HUD text stays readable on any background the player drops in.
function outlinedText(text, x, y, color) {
  ctx.lineWidth = 4; ctx.strokeStyle = "rgba(28,18,58,.88)"; ctx.lineJoin = "round";
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color || "#fff7e8";
  ctx.fillText(text, x, y);
}
function drawHUD(t) {
  if (fighters.length < 2) return;
  const [a, b] = fighters;
  ctx.textAlign = "left"; ctx.font = "900 19px system-ui";
  outlinedText(CHARACTERS[a.char].name + " (BẠN)", 34, 34);
  ctx.textAlign = "right";
  outlinedText(CHARACTERS[b.char].name + (mode === "training" ? " (TẬP)" : " (MÁY)"), W - 34, 34);
  drawBar(34, 44, 360, a.hp, a.hp > 30 ? "#57cc5e" : "#ff5964", false);
  drawBar(W - 394, 44, 360, b.hp, b.hp > 30 ? "#57cc5e" : "#ff5964", true);
  drawBar(34, 72, 250, a.energy, a.energy >= 100 ? "#ffd166" : "#4cc9f0", false);
  drawBar(W - 284, 72, 250, b.energy, b.energy >= 100 ? "#ffd166" : "#4cc9f0", true);
  ctx.font = "800 12px system-ui"; ctx.textAlign = "left";
  outlinedText(a.energy >= 100 ? "⚡ U: TUYỆT CHIÊU SẴN SÀNG!" : "Năng lượng tuyệt chiêu", 34, 108, a.energy >= 100 ? "#ffd166" : "#fff7e8");
  ctx.textAlign = "right";
  outlinedText(b.energy >= 100 ? "⚡ ĐỐI THỦ ĐẦY NĂNG LƯỢNG!" : "Năng lượng tuyệt chiêu", W - 34, 108, b.energy >= 100 ? "#ffd166" : "#fff7e8");
  if (a.buffT > 0 || b.buffT > 0) {
    const f = a.buffT > 0 ? a : b;
    ctx.textAlign = f.isPlayer ? "left" : "right";
    ctx.font = "900 14px system-ui";
    outlinedText("💪 CƠ BẮP " + f.buffT.toFixed(1) + "s", f.isPlayer ? 34 : W - 34, 128, "#ffd166");
  }
  ctx.textAlign = "center";
  ctx.fillStyle = "#2b1c4d";
  ctx.beginPath(); ctx.arc(W / 2, 58, 34, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#ffd166"; ctx.font = "900 27px system-ui";
  ctx.fillText(mode === "training" ? "∞" : String(Math.ceil(timer)), W / 2, 68);
  ctx.font = "800 12px system-ui";
  outlinedText(mode === "training" ? "LUYỆN TẬP" : mode === "cpu" ? "ĐÁNH MÁY · " + DIFFICULTY[difficulty].label : "", W / 2, 108);
  if (announceT > 0 && announce) {
    ctx.font = "900 52px system-ui";
    ctx.lineWidth = 9; ctx.strokeStyle = "rgba(43,28,77,.9)";
    ctx.strokeText(announce, W / 2, 190);
    ctx.fillStyle = "#ffd166"; ctx.fillText(announce, W / 2, 190);
  }
  if (paused) {
    ctx.fillStyle = "rgba(20,12,45,.55)"; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "#fff"; ctx.font = "900 46px system-ui";
    ctx.fillText("TẠM DỪNG", W / 2, H / 2);
    ctx.font = "700 17px system-ui"; ctx.fillText("Nhấn P để tiếp tục", W / 2, H / 2 + 38);
  }
}

function draw(t) {
  ctx.save();
  if (shake > 0) ctx.translate((Math.random() - .5) * shake, (Math.random() - .5) * shake);
  drawBackgroundLayer(t);   // rearmost layer
  drawArenaFloor(t);
  // Draw the fighter farther from the viewer first (simple depth by y).
  const sorted = [...fighters].sort((a, b) => a.y - b.y);
  for (const f of sorted) drawFighter(f, t);
  for (const pt of particles) {
    ctx.globalAlpha = 1 - pt.t / pt.life;
    ctx.fillStyle = pt.color;
    ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = "center"; ctx.font = "900 21px system-ui";
  for (const fl of floaters) {
    ctx.globalAlpha = 1 - fl.t / fl.life;
    ctx.lineWidth = 5; ctx.strokeStyle = "rgba(43,28,77,.85)";
    ctx.strokeText(fl.text, fl.x, fl.y);
    ctx.fillStyle = fl.color; ctx.fillText(fl.text, fl.x, fl.y);
  }
  ctx.globalAlpha = 1;
  ctx.restore();
  if (mode !== "menu") drawHUD(t);
}

let last = performance.now(), acc = 0;
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(.1, (now - last) / 1000);
  last = now;
  if (mode === "menu" || paused) for (const k of Object.keys(buffered)) delete buffered[k];
  acc += dt;
  const fixed = 1 / 60;
  while (acc >= fixed) { step(fixed); acc -= fixed; }
  draw(now / 1000);
}

function togglePause() {
  if (mode === "menu") return;
  paused = !paused;
  document.getElementById("pause-btn").textContent = paused ? "▶" : "⏸";
}
function toggleSound() {
  soundOn = !soundOn;
  document.getElementById("sound-btn").textContent = soundOn ? "🔊" : "🔇";
}

document.querySelectorAll(".char-card").forEach(card => {
  card.addEventListener("click", () => {
    document.querySelectorAll(".char-card").forEach(c => c.classList.remove("selected"));
    card.classList.add("selected");
    playerChar = card.dataset.char;
    backToMenu();
  });
});
document.getElementById("mode-cpu").addEventListener("click", () => startMatch("cpu"));
document.getElementById("mode-training").addEventListener("click", () => startMatch("training"));
document.getElementById("rematch").addEventListener("click", () => startMatch(mode));
document.getElementById("back-menu").addEventListener("click", backToMenu);
document.getElementById("menu-btn").addEventListener("click", backToMenu);
document.getElementById("pause-btn").addEventListener("click", togglePause);
document.getElementById("sound-btn").addEventListener("click", () => { initAudio(); toggleSound(); });
document.querySelectorAll(".touch button").forEach(btn => {
  const key = btn.dataset.key;
  const on = e => {
    e.preventDefault(); touch[key] = true; initAudio();
    const code = { jump: "KeyW", light: "KeyJ", heavy: "KeyK", special: "KeyU" }[key];
    if (code) buffered[code] = true;
  };
  const off = e => { e.preventDefault(); touch[key] = false; };
  btn.addEventListener("pointerdown", on);
  btn.addEventListener("pointerup", off);
  btn.addEventListener("pointercancel", off);
  btn.addEventListener("pointerleave", off);
});

backToMenu();
requestAnimationFrame(frame);

// Small hook for automated acceptance checks.
window.__paws = {
  start: startMatch, backToMenu,
  get state() { return { mode, over, timer, fighters: fighters.map(f => ({ char: f.char, x: f.x, y: f.y, hp: f.hp, energy: f.energy, facing: f.facing, spinT: f.spinT, buffT: f.buffT, combo: f.combo, knockdownT: f.knockdownT, invulnT: f.invulnT, recoverT: f.recoverT, airAttackUsed: f.airAttackUsed, attack: f.attack ? f.attack.type : null })) }; },
  setEnergy(i, v) { if (fighters[i]) fighters[i].energy = v; },
  setHp(i, v) { if (fighters[i]) fighters[i].hp = v; },
  teleport(i, x) { if (fighters[i]) fighters[i].x = x; }
};
