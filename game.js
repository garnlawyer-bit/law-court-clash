/* ==========================================================================
   ศาลเดือด ชิงมาตรา — Phase 2 Full Game Juice, Sua Sponte Rush & Tactical Perks
   ========================================================================== */

const SoundFX = {
  enabled: true,
  ctx: null,

  init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
  },

  toggle() {
    this.enabled = !this.enabled;
    return this.enabled;
  },

  playTone(freq, type, duration, vol = 0.18, delay = 0, slideTo = null) {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + duration);
    }
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  },

  // 2.1 เสียงค้อนไม้ทุบโต๊ะหนักๆ (Low-pass filtered noise + Sine pitch drop 180Hz -> 45Hz)
  gavel() {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;

    // Sine pitch drop 180Hz -> 45Hz
    this.playTone(180, "sine", 0.26, 0.52, 0, 45);
    this.playTone(290, "triangle", 0.12, 0.34, 0, 72);

    // Low-pass filtered wood impact noise
    const bufferSize = Math.floor(this.ctx.sampleRate * 0.11);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.24));
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(720, now);
    filter.frequency.exponentialRampToValueAtTime(160, now + 0.11);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.46, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.11);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    noise.start(now);
  },

  // 2.1 Semitone Escalation เมื่อมีคนแห่กดคัดค้านคนที่ 2, 3, 4...
  objectionEscalation(comboCount) {
    if (!this.enabled) return;
    const semitones = Math.min(16, Math.max(1, comboCount - 1));
    const baseFreq = 440 * Math.pow(2, semitones / 12);
    this.gavel();
    this.playTone(baseFreq, "sawtooth", 0.16, 0.16, 0.02, baseFreq * 1.12);
    this.playTone(baseFreq * 1.5, "triangle", 0.2, 0.18, 0.06);
  },

  // 2.1 เสียงแบนเนอร์คัดค้านแตกร้าวตอนประท้วงเก้อ
  shatterBanner() {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const bufLen = Math.floor(this.ctx.sampleRate * 0.22);
    const buf = this.ctx.createBuffer(1, bufLen, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufLen * 0.35));
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const hp = this.ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 1500;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.32, now);
    g.gain.exponentialRampToValueAtTime(0.008, now + 0.22);
    src.connect(hp);
    hp.connect(g);
    g.connect(this.ctx.destination);
    src.start(now);

    this.failTrombone();
  },

  // 2.2 เสียงตราเหล็กล็อกคำตอบ "ฉับ!" (Metallic Latch)
  metallicLatch(order = 1) {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;
    const pitchBoost = Math.min(6, order - 1) * 75;
    this.playTone(1280 + pitchBoost, "square", 0.055, 0.14, 0, 580);
    this.playTone(1920 + pitchBoost, "triangle", 0.08, 0.18, 0.025, 860);
  },

  // 2.3 เสียงประทับตรายางลงหน้าไพ่ 3 มิติ
  rubberStamp() {
    this.playTone(155, "triangle", 0.14, 0.34, 0, 52);
    this.playTone(420, "sine", 0.06, 0.15, 0.01, 140);
  },

  // 2.4 เสียงลูกไฟดูดค่าหัว + เหรียญกระทบป้ายคะแนน
  bountyWhoosh() {
    this.playTone(240, "sine", 0.42, 0.18, 0, 920);
    this.playTone(1046.5, "triangle", 0.14, 0.22, 0.52);
    this.playTone(1318.5, "triangle", 0.24, 0.24, 0.6);
  },

  // 2.5 เสียงหัวใจเต้น "ตึก-ตัก" & เข็มนาฬิกาเร่งจังหวะ 3 วินาทีสุดท้าย
  heartbeatLubDub() {
    this.playTone(68, "sine", 0.12, 0.32, 0, 38);
    this.playTone(58, "sine", 0.14, 0.26, 0.16, 34);
  },

  // SKEET_SHOOT: เสียงดีดสปริงเครื่องยิงเป้าบิน "PULL! ฟิ้ววว!"
  skeetPullLaunch() {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.playTone(560, "triangle", 0.08, 0.2, 0, 210);
    this.playTone(220, "sine", 0.32, 0.18, 0.04, 780);

    const bufLen = Math.floor(this.ctx.sampleRate * 0.28);
    const buf = this.ctx.createBuffer(1, bufLen, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      d[i] = (Math.random() * 2 - 1) * Math.sin((i / bufLen) * Math.PI);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const bp = this.ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(360, now + 0.03);
    bp.frequency.exponentialRampToValueAtTime(1450, now + 0.28);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.24, now + 0.03);
    g.gain.exponentialRampToValueAtTime(0.008, now + 0.31);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.ctx.destination);
    src.start(now + 0.03);
  },

  // SKEET_SHOOT: เสียงยิงเป้าถูก แตกกระจายผสมระฆังทองคำ!
  ceramicGoldShatter() {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;

    const bufLen = Math.floor(this.ctx.sampleRate * 0.22);
    const buf = this.ctx.createBuffer(1, bufLen, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufLen * 0.28));
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const hp = this.ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 1850;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.36, now);
    g.gain.exponentialRampToValueAtTime(0.008, now + 0.22);
    src.connect(hp);
    hp.connect(g);
    g.connect(this.ctx.destination);
    src.start(now);

    // ระฆังทองคำกังวาน
    this.playTone(1046.5, "triangle", 0.36, 0.24, 0.01);
    this.playTone(1567.98, "sine", 0.44, 0.22, 0.04);
    this.playTone(2093.0, "sine", 0.52, 0.16, 0.07);
  },

  // SKEET_SHOOT: เสียงกระสุนแฉลบเป้าเหล็ก "เช้งงง!"
  bulletRicochet() {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;
    this.playTone(2450, "sawtooth", 0.15, 0.17, 0, 880);
    this.playTone(3280, "triangle", 0.26, 0.16, 0.015, 1420);
    this.playTone(185, "square", 0.09, 0.14, 0, 95);
  },

  dryGunClick() {
    this.playTone(720, "square", 0.035, 0.1, 0, 320);
  },

  // เสียงระฆังเตือนชัดเจนเฉพาะเครื่องเจ้าของคิว ("ถึงตาคุณแล้ว!!")
  yourTurnAlert() {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;
    this.playTone(587.33, "triangle", 0.13, 0.24, 0);      // D5
    this.playTone(880.0, "triangle", 0.14, 0.26, 0.11);    // A5
    this.playTone(1174.66, "sine", 0.34, 0.3, 0.22);       // D6
    this.playTone(1760.0, "triangle", 0.22, 0.16, 0.24);   // Harmonic sparkle
  },

  cardFlip() {
    this.playTone(300, "sine", 0.11, 0.13, 0, 600);
  },

  tick(level = 0) {
    // level 0 = normal, 1 = 0.5s urgent, 2 = 0.25s critical
    const freq = level === 2 ? 1040 : level === 1 ? 860 : 620;
    const vol = level === 2 ? 0.14 : level === 1 ? 0.1 : 0.06;
    this.playTone(freq, "sine", 0.04, vol);
  },

  correct() {
    this.playTone(523.25, "triangle", 0.14, 0.2, 0);
    this.playTone(659.25, "triangle", 0.14, 0.2, 0.09);
    this.playTone(783.99, "triangle", 0.28, 0.24, 0.18);
  },

  goldenFanfare() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
      this.playTone(f, "triangle", 0.28, 0.2, idx * 0.08);
    });
  },

  failTrombone() {
    this.playTone(311, "sawtooth", 0.2, 0.14, 0, 293);
    this.playTone(277, "sawtooth", 0.36, 0.15, 0.2, 195);
  },

  shuffleTick() {
    this.playTone(440 + Math.random() * 240, "sine", 0.04, 0.08);
  }
};

/* ==========================================================================
   2.4 FULL-SCREEN TRANSPARENT CANVAS BEZIER PARTICLE ENGINE
   ========================================================================== */
const CanvasFX = {
  canvas: null,
  ctx: null,
  particles: [],
  projectiles: [],
  shards: [],
  rafId: null,

  init() {
    this.canvas = document.getElementById("fxCanvas");
    if (!this.canvas) return;
    this.ctx = this.canvas.getContext("2d");
    const resize = () => {
      const dpr = window.devicePixelRatio || 1;
      this.canvas.width = window.innerWidth * dpr;
      this.canvas.height = window.innerHeight * dpr;
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    window.addEventListener("resize", resize);
    resize();
  },

  getSeatCenter(playerId) {
    const el = document.querySelector(`[data-seat-id="${playerId}"]`);
    if (!el) return { x: window.innerWidth * 0.2, y: window.innerHeight * 0.4 };
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width * 0.65, y: r.top + r.height * 0.5 };
  },

  // ยิงเส้นแสงลูกไฟโค้ง Quadratic Bezier จากผู้เล่นต้นทาง -> ผู้เล่นปลายทาง
  launchBezierStream(fromPlayerId, toPlayerId, palette = "bounty") {
    if (!this.ctx) this.init();
    if (!this.ctx) return;

    const p0 = this.getSeatCenter(fromPlayerId);
    const p2 = this.getSeatCenter(toPlayerId);
    // จุดควบคุมโค้งออกมากลางโต๊ะบัลลังก์ให้เห็นเส้นโค้งชัดเจน
    const midY = (p0.y + p2.y) / 2;
    const p1 = {
      x: Math.max(p0.x, p2.x) + 210,
      y: midY - 65
    };

    const colors =
      palette === "scroll"
        ? ["#38bdf8", "#fde047", "#bae6fd"]
        : ["#facc15", "#f97316", "#ef4444", "#fef08a"];

    for (let i = 0; i < 14; i++) {
      this.projectiles.push({
        p0,
        p1,
        p2,
        t: -i * 0.032,
        speed: 0.028 + Math.random() * 0.006,
        radius: 6.5 - i * 0.25,
        color: colors[i % colors.length],
        exploded: false
      });
    }

    SoundFX.bountyWhoosh();
    this.ensureLoop();
  },

  spawnBurst(x, y, color) {
    for (let i = 0; i < 18; i++) {
      const ang = (Math.PI * 2 * i) / 18 + Math.random() * 0.3;
      const spd = 1.8 + Math.random() * 4.2;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        alpha: 1,
        size: 2.5 + Math.random() * 3.5,
        color
      });
    }
  },

  // SKEET_SHOOT: เป้าแตกกระจายเป็นชิ้นเซรามิกสีทอง 8 ชิ้นร่วงตามแรงโน้มถ่วง
  spawnCeramicShatter(x, y) {
    if (!this.ctx) this.init();
    if (!this.ctx) return;
    const colors = ["#fef08a", "#f59e0b", "#d97706", "#b45309", "#fde047"];
    for (let i = 0; i < 8; i++) {
      const ang = (Math.PI * 2 * i) / 8 + (Math.random() - 0.5) * 0.4;
      const spd = 2.6 + Math.random() * 4.5;
      this.shards.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 2.6,
        gravity: 0.32,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.34,
        w: 10 + Math.random() * 10,
        h: 7 + Math.random() * 8,
        alpha: 1,
        color: colors[i % colors.length]
      });
    }
    this.spawnBurst(x, y, "#fef08a");
    this.ensureLoop();
  },

  // SKEET_SHOOT: ประกายไฟแฉลบออกด้านข้างเมื่อยิงโดนเป้าหลอก
  spawnRicochetSparks(x, y) {
    if (!this.ctx) this.init();
    if (!this.ctx) return;
    const dir = Math.random() < 0.5 ? -1 : 1;
    const colors = ["#e2e8f0", "#fb923c", "#fde047", "#94a3b8"];
    for (let i = 0; i < 14; i++) {
      this.particles.push({
        x,
        y,
        vx: dir * (3.2 + Math.random() * 5.8),
        vy: (Math.random() - 0.5) * 4.6,
        alpha: 1,
        size: 2 + Math.random() * 2.8,
        color: colors[i % colors.length]
      });
    }
    this.ensureLoop();
  },

  ensureLoop() {
    if (this.rafId) return;
    const step = () => {
      const ctx = this.ctx;
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

      // Update Bezier projectiles
      for (let i = this.projectiles.length - 1; i >= 0; i--) {
        const pr = this.projectiles[i];
        pr.t += pr.speed;
        if (pr.t < 0) continue;

        if (pr.t >= 1) {
          if (!pr.exploded) {
            pr.exploded = true;
            this.spawnBurst(pr.p2.x, pr.p2.y, pr.color);
          }
          this.projectiles.splice(i, 1);
          continue;
        }

        const u = 1 - pr.t;
        const x = u * u * pr.p0.x + 2 * u * pr.t * pr.p1.x + pr.t * pr.t * pr.p2.x;
        const y = u * u * pr.p0.y + 2 * u * pr.t * pr.p1.y + pr.t * pr.t * pr.p2.y;

        // Trail spark
        this.particles.push({
          x: x + (Math.random() - 0.5) * 6,
          y: y + (Math.random() - 0.5) * 6,
          vx: (Math.random() - 0.5) * 1.1,
          vy: -0.6 - Math.random() * 1.1,
          alpha: 0.85,
          size: Math.max(1.8, pr.radius * 0.55),
          color: pr.color
        });

        // Glowing orb head
        ctx.save();
        ctx.beginPath();
        ctx.shadowBlur = 16;
        ctx.shadowColor = pr.color;
        ctx.fillStyle = pr.color;
        ctx.arc(x, y, Math.max(2, pr.radius), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Update sparks
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const pt = this.particles[i];
        pt.x += pt.vx;
        pt.y += pt.vy;
        pt.alpha -= 0.036;
        if (pt.alpha <= 0) {
          this.particles.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = pt.alpha;
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Update falling ceramic shards (gravity)
      for (let i = this.shards.length - 1; i >= 0; i--) {
        const sh = this.shards[i];
        sh.x += sh.vx;
        sh.vy += sh.gravity;
        sh.y += sh.vy;
        sh.rot += sh.vrot;
        sh.alpha -= 0.022;
        if (sh.alpha <= 0 || sh.y > window.innerHeight + 40) {
          this.shards.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = sh.alpha;
        ctx.translate(sh.x, sh.y);
        ctx.rotate(sh.rot);
        ctx.fillStyle = sh.color;
        ctx.strokeStyle = "#fef9c3";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(-sh.w * 0.5, -sh.h * 0.4);
        ctx.lineTo(sh.w * 0.5, -sh.h * 0.2);
        ctx.lineTo(sh.w * 0.3, sh.h * 0.5);
        ctx.lineTo(-sh.w * 0.4, sh.h * 0.35);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      if (this.projectiles.length > 0 || this.particles.length > 0 || this.shards.length > 0) {
        this.rafId = requestAnimationFrame(step);
      } else {
        this.rafId = null;
      }
    };
    this.rafId = requestAnimationFrame(step);
  }
};

function normalizeSectionAnswer(raw) {
  if (!raw) return "";
  let s = String(raw).trim();
  const thaiDigits = "๐๑๒๓๔๕๖๗๘๙";
  s = s.replace(/[๐-๙]/g, (ch) => String(thaiDigits.indexOf(ch)));
  s = s.replace(/（/g, "(").replace(/）/g, ")");
  s = s.replace(/^(มาตรา|ม\.|ม|ข้อ)\s*/i, "");
  s = s.replace(/(\d+)\s*(?:อนุมาตรา|อนุ)\s*(\d+)/g, "$1($2)");
  s = s.replace(/\s+/g, "");
  return s.toLowerCase();
}

function formatUserTypedSection(raw) {
  const clean = String(raw || "").trim();
  if (!clean) return "— (ไม่ได้ตอบ)";
  if (/^(มาตรา|ม\.|ข้อ)/i.test(clean)) return clean;
  return `มาตรา ${clean}`;
}

function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/* ==========================================================================
   SPEED-PROPORTIONAL SCORING FORMULAS
   ========================================================================== */
const ScoreCalc = {
  turnPoints(remRatio, multiplier = 1) {
    const r = Math.max(0, Math.min(1, remRatio));
    return Math.round((60 + Math.round(90 * r)) * multiplier);
  },

  objectionPressBonus(objSpeedRatio, isFirstWinner) {
    const r = Math.max(0, Math.min(1, objSpeedRatio));
    return Math.round((isFirstWinner ? 30 : 20) * r);
  },

  showdownPoints(objSpeedRatio, typeSpeedRatio, isFirstWinner, hasBounty, hasDoubleStakesSteal = false) {
    const rt = Math.max(0, Math.min(1, typeSpeedRatio));
    const pressBonus = this.objectionPressBonus(objSpeedRatio, isFirstWinner);
    if (isFirstWinner) {
      const typeBonus = Math.round(70 * rt);
      return 100 + pressBonus + typeBonus + (hasBounty ? 80 : 0) + (hasDoubleStakesSteal ? 60 : 0);
    }
    const typeBonus = Math.round(50 * rt);
    return 50 + pressBonus + typeBonus;
  },

  goldenPoints(speedRatio, isFirstWinner) {
    const r = Math.max(0, Math.min(1, speedRatio));
    return isFirstWinner ? 120 + Math.round(120 * r) : 70 + Math.round(70 * r);
  }
};

/* ==========================================================================
   MAIN CONTROLLER
   ========================================================================== */
const App = {
  lobbyMode: "bots",
  rosterNames: ["คุณ (ทนายกานต์)", "นนท์", "เมย์", "ภูมิ"],
  isHost: true,
  myPlayerId: "p0",
  roomCode: "",
  selectedCategory: "criminal",

  peer: null,
  connections: [],
  hostConn: null,
  bc: null,

  // Local UI animation trackers (not serialized over network)
  displayedScores: {},
  typingPulseTimers: {},
  lastTypingSentAt: 0,
  lastDynamicTickBucket: -1,
  lastHeartbeatBucket: -1,
  privateClueForCardNo: -1,
  privateClueText: "",
  hostClockOffsetMs: 0,
  skeetRafId: null,
  skeetAfterimageTimeout: null,
  myJammedUntilServer: 0,
  renderedSkeetRoundKey: "",
  lastAlertedMyTurnKey: "",

  // Host-only deck storage & 5-Layer Multiplayer Card Sync Trackers
  hostDeckCards: [],
  hostMissedCards: [],
  clientAckMap: {},         // { clientId: { matchId, stateSeq, cardIndex, cardNo, cardTitle, ackedAt } }
  hostHeartbeatTimer: null,
  hostRetransmitTimer: null,
  clientWatchdogTimer: null,
  lastHostPacketAt: 0,
  isReconnectingClient: false,
  myClaimedSeatName: "",

  state: {
    matchId: "",
    stateSeq: 0,
    phase: "LOBBY", // SHUFFLE | TURN | OBJECTION | SKEET_SHOOT | FLASH_RUSH | GOLDEN_RUSH | VERDICT | SUMMARY
    deckId: "crim_part1",
    deckBadge: "ประมวลกฎหมายอาญา",
    deckTitle: "ภาค ๑ บทบัญญัติทั่วไป & ลหุโทษ",
    totalCards: 0,
    cardIndex: 0,
    activeCard: null,        // Authoritative single card object sent directly from Host (~1.5 KB)
    isGoldenCard: false,
    players: [],
    turnIndex: 0,
    phaseStartedAt: 0,
    phaseDurationMs: 15000,
    phaseEndsAt: 0,
    submittedAnswer: "",
    turnElapsedMs: 0,
    turnEarnedIfRight: 100,
    activeDoubleStakes: false,
    activeCluePenalty: false,
    objectors: [],
    skeetTargets: [],        // 5 parabolic clay/scale targets
    skeetHits: {},           // { playerId: { reactionMs, lockOrder } }
    skeetDecoyPenalties: {}, // { playerId: count }
    skeetJammedUntil: {},    // { playerId: serverEpochMs }
    skeetFirstBlood: null,   // { playerId, name, reactionMs, shatteredAt, afterimageEndsAt }
    flashAnswers: {},        // { playerId: { raw, submittedAt, elapsedMs } }
    goldenAnswers: {},
    verdict: null,
    missedCards: [],
    autoAdvance: false
  },

  serverNow() {
    return this.isHost ? Date.now() : Date.now() + this.hostClockOffsetMs;
  },

  claimedSeats: {},
  myClientId: (() => {
    try {
      if (typeof window.name === "string" && /^client_[a-z0-9]+$/.test(window.name)) {
        return window.name;
      }
      const fresh = "client_" + Math.random().toString(36).slice(2, 10);
      window.name = fresh;
      return fresh;
    } catch (e) {
      return "client_" + Math.random().toString(36).slice(2, 10);
    }
  })(),
  timerInterval: null,
  botTimeouts: [],

  init() {
    CanvasFX.init();
    this.populateDecks();
    this.renderRosterChips();
    this.bindEvents();
    this.checkUrlJoinCode();
  },

  showToast(msg) {
    let t = document.getElementById("courtToast");
    if (!t) {
      t = document.createElement("div");
      t.id = "courtToast";
      t.style.cssText =
        "position:fixed;bottom:20px;left:50%;transform:translateX(-50%);background:linear-gradient(135deg,#13203d,#2e1a0f);color:#fbe69c;border:1.5px solid #d4af37;padding:9px 20px;border-radius:11px;font-weight:600;z-index:99;box-shadow:0 10px 28px rgba(0,0,0,0.75);transition:opacity 0.25s;pointer-events:none;";
      document.body.appendChild(t);
    }
    t.textContent = msg;
    t.style.opacity = "1";
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => {
      t.style.opacity = "0";
    }, 2600);
  },

  populateDecks() {
    const catContainer = document.getElementById("categoryTabs");
    const sel = document.getElementById("deckSelect");
    const categories = window.LAW_CATEGORIES || [
      { id: "civil", label: "แพ่ง", icon: "⚖️" },
      { id: "criminal", label: "อาญา", icon: "🔨" },
      { id: "civil_proc", label: "วิแพ่ง", icon: "📜" },
      { id: "crim_proc", label: "วิอาญา", icon: "🚓" },
      { id: "special", label: "กฎหมายพิเศษ", icon: "🏛️" }
    ];

    if (!window.LAW_DECKS.some((d) => d.category === this.selectedCategory)) {
      const firstWithDeck = categories.find((cat) =>
        window.LAW_DECKS.some((d) => d.category === cat.id)
      );
      if (firstWithDeck) this.selectedCategory = firstWithDeck.id;
    }

    const renderCategoryButtons = () => {
      if (!catContainer) return;
      catContainer.innerHTML = categories
        .map((cat) => {
          const decksInCat = window.LAW_DECKS.filter((d) => d.category === cat.id);
          const hasDecks = decksInCat.length > 0;
          const isActive = this.selectedCategory === cat.id;
          return `
            <button
              type="button"
              onclick="App.selectCategory('${cat.id}')"
              style="
                padding:7px 4px;
                border-radius:9px;
                cursor:${hasDecks ? "pointer" : "not-allowed"};
                opacity:${hasDecks ? "1" : "0.42"};
                font-family:'Kanit',sans-serif;
                font-size:0.82rem;
                font-weight:700;
                border:1.5px solid ${isActive ? "#f0ca63" : "rgba(212,175,55,0.25)"};
                background:${isActive ? "linear-gradient(145deg, rgba(212,175,55,0.26), rgba(70,40,23,0.65))" : "rgba(6,10,20,0.75)"};
                color:${isActive ? "#fbe69c" : "#cbd5e1"};
                transition:all 0.16s;
              "
              ${hasDecks ? "" : "disabled"}
            >
              <div>${cat.icon} ${cat.label}</div>
              <div style="font-size:0.66rem; font-weight:500; opacity:0.8;">${hasDecks ? `${decksInCat.length} ภาค/ลักษณะ` : "รอเพิ่มไพ่"}</div>
            </button>
          `;
        })
        .join("");
    };

    const renderDeckDropdown = () => {
      const decks = window.LAW_DECKS.filter((d) => d.category === this.selectedCategory);
      const groups = {};
      decks.forEach((d) => {
        const g = d.optGroup || "รายการสำรับไพ่";
        if (!groups[g]) groups[g] = [];
        groups[g].push(d);
      });
      const groupKeys = Object.keys(groups);
      if (groupKeys.length <= 1) {
        sel.innerHTML = decks
          .map((d) => {
            const count = window.LAW_CARDS.filter((c) => c.deckId === d.id).length;
            return `<option value="${d.id}">${this.escapeHtml(d.title)} (${count} ใบ)</option>`;
          })
          .join("");
      } else {
        sel.innerHTML = groupKeys
          .map((gName) => {
            const opts = groups[gName]
              .map((d) => {
                const count = window.LAW_CARDS.filter((c) => c.deckId === d.id).length;
                return `<option value="${d.id}">${this.escapeHtml(d.title)} (${count} ใบ)</option>`;
              })
              .join("");
            return `<optgroup label="${this.escapeHtml(gName)}">${opts}</optgroup>`;
          })
          .join("");
      }
      updateDesc();
    };

    const updateDesc = () => {
      const found = window.LAW_DECKS.find((d) => d.id === sel.value) || window.LAW_DECKS[0];
      const count = found ? window.LAW_CARDS.filter((c) => c.deckId === found.id).length : 0;
      document.getElementById("deckDescText").textContent = found ? found.description : "";
      const badge = document.getElementById("deckTotalCardsBadge");
      if (badge) badge.textContent = `🃏 เล่นครบทั้งหมด ${count} ใบ`;
    };

    sel.onchange = updateDesc;
    renderCategoryButtons();
    renderDeckDropdown();

    const totalAll = window.LAW_CARDS.length;
    const btnInspect = document.getElementById("btnInspectDeck");
    if (btnInspect) btnInspect.textContent = `📚 สำรับไพ่รวม (${totalAll} มาตรา)`;
  },

  selectCategory(catId) {
    if (!window.LAW_DECKS.some((d) => d.category === catId)) return;
    this.selectedCategory = catId;
    this.populateDecks();
  },

  bindEvents() {
    document.getElementById("btnAddPlayer").addEventListener("click", () => this.addPlayerFromInput());
    document.getElementById("playerNameInput").addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        this.addPlayerFromInput();
      }
    });

    document.getElementById("btnStartCourt").addEventListener("click", () => this.startMatchAsHost());

    document.getElementById("btnToggleSound").addEventListener("click", () => {
      const on = SoundFX.toggle();
      document.getElementById("btnToggleSound").textContent = on ? "🔊 เสียง: เปิด" : "🔇 เสียง: ปิด";
    });

    document.getElementById("btnInspectDeck").addEventListener("click", () => this.openDeckModal());
    document.getElementById("btnBackLobby").addEventListener("click", () => this.backToLobby(true));

    window.addEventListener("keydown", (e) => {
      const tag = (e.target && e.target.tagName) || "";
      const isTyping = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";

      if (this.state.phase === "OBJECTION" && e.code === "Space" && !isTyping) {
        e.preventDefault();
        this.triggerObjectionAction();
      } else if (this.state.phase === "VERDICT" && e.key === "Enter" && !isTyping && this.isHost) {
        e.preventDefault();
        this.nextCard();
      }
    });
  },

  checkUrlJoinCode() {
    const params = new URLSearchParams(window.location.search);
    const room = params.get("room");
    if (room) {
      this.setLobbyMode("join");
      document.getElementById("joinCodeInput").value = room.toUpperCase();
      setTimeout(() => this.connectToRoom(), 450);
    }
  },

  setLobbyMode(mode) {
    this.lobbyMode = mode;
    document.querySelectorAll(".mode-tab").forEach((el) => {
      el.classList.toggle("active", el.dataset.mode === mode);
    });

    const joinBox = document.getElementById("joinRoomBox");
    const hostBox = document.getElementById("hostSetupBox");
    const onlineBox = document.getElementById("onlineHostBox");

    if (mode === "join") {
      this.isHost = false;
      joinBox.style.display = "block";
      hostBox.style.display = "none";
    } else {
      this.isHost = true;
      joinBox.style.display = "none";
      hostBox.style.display = "flex";

      if (mode === "bots") {
        onlineBox.style.display = "none";
        if (this.rosterNames.length < 2) {
          this.rosterNames = ["คุณ (ทนายกานต์)", "นนท์", "เมย์", "ภูมิ"];
        }
        this.renderRosterChips();
      } else if (mode === "online") {
        onlineBox.style.display = "block";
        if (this.rosterNames[0] === "คุณ (ทนายกานต์)") {
          this.rosterNames = ["ทนายกานต์", "นนท์", "เมย์", "ภูมิ"];
        }
        this.renderRosterChips();
        this.setupOnlineHostRoom();
      }
    }
  },

  addPlayerFromInput() {
    const inp = document.getElementById("playerNameInput");
    const name = inp.value.trim();
    if (!name) return;
    if (this.rosterNames.includes(name)) {
      inp.value = "";
      return;
    }
    this.rosterNames.push(name);
    inp.value = "";
    this.renderRosterChips();
    this.syncLobbyToClients();
  },

  removePlayer(idx) {
    if (this.rosterNames.length <= 2) {
      this.showToast("⚠️ ต้องมีผู้เล่นอย่างน้อย 2 คนขึ้นไปครับ");
      return;
    }
    this.rosterNames.splice(idx, 1);
    this.renderRosterChips();
    this.syncLobbyToClients();
  },

  renderRosterChips() {
    const box = document.getElementById("rosterChips");
    box.innerHTML = this.rosterNames
      .map(
        (name, i) => `
      <span class="player-chip">
        <span>👤 ${this.escapeHtml(name)}${this.lobbyMode === "bots" && i > 0 ? " <small style='color:#93c5fd'>(บอท)</small>" : ""}</span>
        <button class="chip-remove" type="button" onclick="App.removePlayer(${i})" title="ลบรายชื่อ">✕</button>
      </span>
    `
      )
      .join("");

    const hostSel = document.getElementById("hostSelfSelect");
    if (hostSel) {
      const prev = hostSel.value;
      hostSel.innerHTML = this.rosterNames
        .map((n) => `<option value="${this.escapeHtml(n)}">${this.escapeHtml(n)}</option>`)
        .join("");
      if (this.rosterNames.includes(prev)) hostSel.value = prev;
      hostSel.onchange = () => {
        this.claimedSeats[hostSel.value] = this.myClientId;
        this.syncLobbyToClients();
      };
    }
  },

  /* ========================================================================
     NETWORKING (5-LAYER BULLETPROOF CARD SYNC: ~2.5KB PAYLOAD + ACK + HEARTBEAT)
     ======================================================================== */
  getIceServers() {
    return [
      { urls: "stun:stun.l.google.com:19302" },
      { urls: "stun:stun1.l.google.com:19302" },
      { urls: "stun:stun2.l.google.com:19302" },
      { urls: "stun:stun.cloudflare.com:3478" }
    ];
  },

  safeSendConn(conn, payload) {
    if (!conn || !conn.open) return false;
    try {
      if (conn.dataChannel && conn.dataChannel.readyState && conn.dataChannel.readyState !== "open") {
        return false;
      }
      conn.send(payload);
      return true;
    } catch (err) {
      return false;
    }
  },

  pruneDeadConnections() {
    this.connections = (this.connections || []).filter((c) => {
      if (!c || !c.open) return false;
      if (c.dataChannel && c.dataChannel.readyState && c.dataChannel.readyState !== "open") {
        return false;
      }
      return true;
    });
  },

  buildSyncPacket() {
    return {
      type: "STATE_SYNC",
      state: this.state,
      serverNow: Date.now(),
      claimedSeats: this.claimedSeats
    };
  },

  setupOnlineHostRoom() {
    if (!this.roomCode) {
      this.roomCode = String(Math.floor(1000 + Math.random() * 9000));
    }
    document.getElementById("hostRoomCodeDisplay").textContent = this.roomCode;

    try {
      if (this.bc) this.bc.close();
      this.bc = new BroadcastChannel("lawcourt_room_" + this.roomCode);
      this.bc.onmessage = (ev) => this.handleNetworkMessage(ev.data);
    } catch (e) {
      this.bc = null;
    }

    const peerConfig = {
      config: {
        iceServers: this.getIceServers()
      }
    };

    const badge = document.getElementById("onlineConnBadge");
    const initHostPeer = () => {
      if (!window.Peer) {
        setTimeout(initHostPeer, 300);
        return;
      }
      if (this.peer) return;
      try {
        this.peer = new window.Peer("lawcourt-th-" + this.roomCode, peerConfig);
        this.peer.on("open", () => {
          badge.innerHTML = "🟢 ห้องออนไลน์พร้อมใช้งาน!";
        });
        this.peer.on("disconnected", () => {
          try {
            if (this.peer && !this.peer.destroyed) this.peer.reconnect();
          } catch (e) {}
        });
        this.peer.on("connection", (conn) => {
          const removeConn = () => {
            this.connections = this.connections.filter((x) => x !== conn);
          };
          conn.on("open", () => {
            this.pruneDeadConnections();
            if (!this.connections.includes(conn)) {
              this.connections.push(conn);
            }
            this.syncLobbyToClients();
            if (this.state.phase !== "LOBBY") {
              this.safeSendConn(conn, this.buildSyncPacket());
            }
          });
          conn.on("data", (data) => {
            if (data && data.clientId) {
              conn._clientId = data.clientId;
              // Prune any older ghost socket from the exact same clientId
              this.connections = this.connections.filter(
                (c) => c === conn || c._clientId !== data.clientId
              );
              if (!this.connections.includes(conn)) this.connections.push(conn);
            }
            this.handleNetworkMessage(data, conn);
          });
          conn.on("close", removeConn);
          conn.on("error", removeConn);
        });
        this.peer.on("error", (err) => {
          if (err && err.type === "unavailable-id") {
            this.peer.destroy();
            this.peer = null;
            this.roomCode = String(Math.floor(1000 + Math.random() * 9000));
            document.getElementById("hostRoomCodeDisplay").textContent = this.roomCode;
            initHostPeer();
          } else {
            badge.innerHTML = "🟡 รอสัญญาณเครือข่าย...";
          }
        });
      } catch (err) {
        badge.innerHTML = "🟡 โหมดหลายแท็บพร้อมใช้งาน";
      }
    };
    initHostPeer();
    this.startHostSyncHeartbeatLoop();
    this.updateClaimedSeatsUI();
  },

  startHostSyncHeartbeatLoop() {
    if (this.hostHeartbeatTimer) clearInterval(this.hostHeartbeatTimer);
    this.hostHeartbeatTimer = setInterval(() => {
      if (!this.isHost || this.lobbyMode !== "online" || this.state.phase === "LOBBY") return;
      const card = this.getCurrentCard();
      this.broadcastFromHost({
        type: "SYNC_HEARTBEAT",
        matchId: this.state.matchId,
        stateSeq: this.state.stateSeq,
        phase: this.state.phase,
        cardIndex: this.state.cardIndex,
        cardNo: card ? card.no : -1,
        cardTitle: card ? card.title : "",
        serverNow: Date.now(),
        phaseEndsAt: this.state.phaseEndsAt
      });
      this.renderCardSyncStatusBadge();
    }, 1200);
  },

  copyInviteLink() {
    const url = new URL(window.location.href);
    url.searchParams.set("room", this.roomCode);
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard
        .writeText(url.toString())
        .then(() => this.showToast(`📋 คัดลอกลิงก์เชิญแล้ว! (รหัสห้อง: ${this.roomCode})`))
        .catch(() => this.showToast(`รหัสห้องของคุณคือ: ${this.roomCode}`));
    } else {
      this.showToast(`รหัสห้องของคุณคือ: ${this.roomCode}`);
    }
  },

  openTestTab() {
    const url = new URL(window.location.href);
    url.searchParams.set("room", this.roomCode);
    window.open(url.toString(), "_blank");
  },

  connectToRoom() {
    const code = (
      document.getElementById("joinCodeInput").value.trim().toUpperCase() || this.roomCode
    );
    if (!code) return;
    this.roomCode = code;
    this.isHost = false;

    try {
      const savedSeat = window.sessionStorage.getItem(
        "lawcourt_seat_" + code + "_" + this.myClientId
      );
      if (savedSeat) this.myClaimedSeatName = savedSeat;
    } catch (e) {}

    const statusArea = document.getElementById("joinStatusArea");
    if (statusArea && this.state.phase === "LOBBY") {
      statusArea.style.display = "block";
      statusArea.innerHTML = `<div style="color:var(--gold-300); font-size:0.86rem;">⏳ กำลังเชื่อมต่อไปยังห้อง <b>${this.escapeHtml(code)}</b>...</div>`;
    }

    try {
      if (this.bc) this.bc.close();
      this.bc = new BroadcastChannel("lawcourt_room_" + code);
      this.bc.onmessage = (ev) => this.handleClientMessage(ev.data);
      this.bc.postMessage({
        type: "HELLO_JOIN",
        clientId: this.myClientId,
        reclaimSeat: this.myClaimedSeatName || ""
      });
    } catch (e) {
      this.bc = null;
    }

    this.establishClientPeerConnection(code);
    this.startClientConnectionWatchdog();
  },

  establishClientPeerConnection(code) {
    if (this.isHost || !code || this.isReconnectingClient) return;
    const startClientPeer = () => {
      if (!window.Peer) {
        setTimeout(startClientPeer, 300);
        return;
      }
      this.isReconnectingClient = true;
      try {
        if (this.peer) this.peer.destroy();
      } catch (e) {}

      this.peer = new window.Peer({
        config: {
          iceServers: this.getIceServers()
        }
      });

      const clearReconnecting = () => {
        this.isReconnectingClient = false;
      };

      this.peer.on("open", () => {
        clearReconnecting();
        const conn = this.peer.connect("lawcourt-th-" + code, {
          reliable: true,
          serialization: "json"
        });
        this.hostConn = conn;
        conn.on("open", () => {
          this.lastHostPacketAt = Date.now();
          this.safeSendConn(conn, {
            type: "HELLO_JOIN",
            clientId: this.myClientId,
            reclaimSeat: this.myClaimedSeatName || ""
          });
        });
        conn.on("data", (data) => this.handleClientMessage(data));
        conn.on("close", () => {
          this.renderCardSyncStatusBadge(false);
        });
        conn.on("error", () => {
          this.renderCardSyncStatusBadge(false);
        });
      });

      this.peer.on("error", () => {
        clearReconnecting();
      });
    };
    startClientPeer();
  },

  startClientConnectionWatchdog() {
    if (this.clientWatchdogTimer) clearInterval(this.clientWatchdogTimer);
    this.clientWatchdogTimer = setInterval(() => {
      if (this.isHost || !this.roomCode) return;
      const now = Date.now();
      const peerDead =
        !this.hostConn ||
        !this.hostConn.open ||
        (this.hostConn.dataChannel &&
          this.hostConn.dataChannel.readyState &&
          this.hostConn.dataChannel.readyState !== "open");
      const silenceMs = this.lastHostPacketAt ? now - this.lastHostPacketAt : 99999;

      // If WebRTC channel closed or no heartbeat received for >4.2s during match, auto-heal!
      if ((peerDead && silenceMs > 3200) || (this.state.phase !== "LOBBY" && silenceMs > 4200)) {
        if (this.bc) {
          try {
            this.bc.postMessage({ type: "REQUEST_SYNC", clientId: this.myClientId });
          } catch (e) {}
        }
        if (peerDead || silenceMs > 5200) {
          this.establishClientPeerConnection(this.roomCode);
        }
      }
    }, 2200);
  },

  requestManualSync() {
    if (this.isHost) {
      this.broadcastState();
      this.showToast("🔄 ส่งซิงก์ไพ่ล่าสุดให้ผู้เล่นทุกคนแล้ว!");
      return;
    }
    this.sendToHost({ type: "REQUEST_SYNC", clientId: this.myClientId });
    if (!this.hostConn || !this.hostConn.open) {
      this.establishClientPeerConnection(this.roomCode);
    }
    this.showToast("🔄 กำลังดึงไพ่ล่าสุดจากหัวหน้าห้อง...");
  },

  sendToHost(payload) {
    payload.clientId = this.myClientId;
    if (this.isHost) {
      this.handleNetworkMessage(payload);
      return;
    }
    this.safeSendConn(this.hostConn, payload);
    if (this.bc) {
      try {
        this.bc.postMessage(payload);
      } catch (e) {}
    }
  },

  broadcastFromHost(payload) {
    if (this.bc) {
      try {
        this.bc.postMessage(payload);
      } catch (e) {}
    }
    this.pruneDeadConnections();
    for (let i = 0; i < this.connections.length; i++) {
      this.safeSendConn(this.connections[i], payload);
    }
  },

  syncLobbyToClients() {
    if (!this.isHost || this.lobbyMode !== "online") return;
    const hostName = document.getElementById("hostSelfSelect")?.value || this.rosterNames[0];
    this.claimedSeats[hostName] = this.myClientId;
    this.updateClaimedSeatsUI();
    this.broadcastFromHost({
      type: "LOBBY_ROSTER",
      rosterNames: this.rosterNames,
      claimedSeats: this.claimedSeats
    });
  },

  updateClaimedSeatsUI() {
    const el = document.getElementById("claimedSeatsStatus");
    if (!el) return;
    const items = this.rosterNames.map((n) => {
      const claimed = Boolean(this.claimedSeats[n]);
      return `<span style="margin-right:8px; color:${claimed ? "#6ee7b7" : "#94a3b8"}">${claimed ? "🟢" : "⚪"} ${this.escapeHtml(n)}</span>`;
    });
    el.innerHTML = `ผู้เข้าประจำที่นั่ง: ${items.join(" ")}`;
  },

  handleNetworkMessage(msg, senderConn = null) {
    if (!this.isHost || !msg) return;
    if (msg.type === "HELLO_JOIN") {
      if (msg.reclaimSeat && this.rosterNames.includes(msg.reclaimSeat)) {
        const curOwner = this.claimedSeats[msg.reclaimSeat];
        if (!curOwner || curOwner === msg.clientId) {
          this.claimedSeats[msg.reclaimSeat] = msg.clientId;
          this.state.players.forEach((p) => {
            if (p.name === msg.reclaimSeat) p.claimedBy = msg.clientId;
          });
        }
      }
      this.syncLobbyToClients();
      if (this.state.phase !== "LOBBY") {
        const pkt = this.buildSyncPacket();
        if (senderConn) this.safeSendConn(senderConn, pkt);
        else this.broadcastFromHost(pkt);
      }
    } else if (msg.type === "REQUEST_SYNC") {
      if (this.state.phase !== "LOBBY") {
        const pkt = this.buildSyncPacket();
        if (senderConn) this.safeSendConn(senderConn, pkt);
        else this.broadcastFromHost(pkt);
      } else {
        this.syncLobbyToClients();
      }
    } else if (msg.type === "ACK_SYNC") {
      if (msg.clientId) {
        this.clientAckMap[msg.clientId] = {
          matchId: msg.matchId,
          stateSeq: msg.stateSeq,
          cardIndex: msg.cardIndex,
          cardNo: msg.cardNo,
          cardTitle: msg.cardTitle,
          ackedAt: Date.now()
        };
        this.renderCardSyncStatusBadge();
      }
    } else if (msg.type === "CLAIM_SEAT") {
      Object.keys(this.claimedSeats).forEach((k) => {
        if (this.claimedSeats[k] === msg.clientId) delete this.claimedSeats[k];
      });
      this.claimedSeats[msg.name] = msg.clientId;
      this.state.players.forEach((p) => {
        if (p.name === msg.name) p.claimedBy = msg.clientId;
      });
      this.syncLobbyToClients();
      if (this.state.phase !== "LOBBY") this.broadcastState();
    } else if (msg.type === "ACTION_SUBMIT_TURN") {
      this.hostHandleTurnSubmit(msg.playerId, msg.answer);
    } else if (msg.type === "ACTION_OBJECTION") {
      this.hostHandleObjection(msg.playerId);
    } else if (msg.type === "ACTION_SHOOT_SKEET") {
      this.hostHandleShootSkeet(msg.playerId, msg.targetId, msg.reactionMs);
    } else if (msg.type === "ACTION_FLASH_SUBMIT") {
      this.hostHandleFlashSubmit(msg.playerId, msg.answer);
    } else if (msg.type === "ACTION_GOLDEN_SUBMIT") {
      this.hostHandleGoldenSubmit(msg.playerId, msg.answer);
    } else if (msg.type === "ACTION_USE_PERK") {
      this.hostHandleUsePerk(msg.playerId, msg.perkKey);
    } else if (msg.type === "TYPING_PULSE") {
      this.applyLocalTypingPulse(msg.playerId);
      this.broadcastFromHost({ type: "TYPING_PULSE", playerId: msg.playerId });
    }
  },

  handleClientMessage(msg) {
    if (this.isHost || !msg) return;
    this.lastHostPacketAt = Date.now();

    if (msg.type === "LOBBY_ROSTER") {
      this.rosterNames = msg.rosterNames;
      this.claimedSeats = msg.claimedSeats || {};
      this.renderJoinSeatPicker();
    } else if (msg.type === "FX_EVENT") {
      this.playLocalFxEvent(msg);
    } else if (msg.type === "TYPING_PULSE") {
      this.applyLocalTypingPulse(msg.playerId);
    } else if (msg.type === "LOCKED_IN") {
      SoundFX.metallicLatch(msg.lockOrder || 1);
    } else if (msg.type === "SYNC_HEARTBEAT") {
      // ตรวจสอบทั้งข้อมูลในหน่วยความจำ และข้อความชื่อมาตราที่แสดงอยู่บนหน้าไพ่จริง (#cardSectionTitle)!
      const s = this.state;
      const curCard = this.getCurrentCard();
      const domTitle = document.getElementById("cardSectionTitle")?.textContent || "";
      const domMismatch =
        msg.phase !== "LOBBY" &&
        msg.phase !== "SHUFFLE" &&
        msg.phase !== "SUMMARY" &&
        Boolean(msg.cardTitle) &&
        domTitle !== msg.cardTitle;

      const stateMismatch =
        msg.matchId !== s.matchId ||
        msg.stateSeq !== s.stateSeq ||
        msg.phase !== s.phase ||
        msg.cardIndex !== s.cardIndex ||
        !curCard ||
        curCard.no !== msg.cardNo ||
        curCard.title !== msg.cardTitle;

      if (stateMismatch || domMismatch) {
        this.renderCardSyncStatusBadge(false);
        this.sendToHost({ type: "REQUEST_SYNC", clientId: this.myClientId });
      } else {
        // Sync clock offset smoothly on every heartbeat too
        if (msg.serverNow) {
          this.hostClockOffsetMs = msg.serverNow - Date.now();
        }
        this.renderCardSyncStatusBadge(true);
      }
    } else if (msg.type === "STATE_SYNC") {
      const incoming = msg.state;
      if (!incoming) return;

      // ป้องกันแพ็กเก็ตเก่ามาถึงช้ากว่าแพ็กเก็ตใหม่ในแมตช์เดียวกัน (Out-of-order guard)
      if (
        incoming.matchId &&
        incoming.matchId === this.state.matchId &&
        incoming.stateSeq &&
        this.state.stateSeq &&
        incoming.stateSeq < this.state.stateSeq &&
        incoming.phase !== "LOBBY"
      ) {
        return;
      }

      const prevPhase = this.state.phase;
      const prevCardNo = this.state.activeCard ? this.state.activeCard.no : -1;

      if (msg.serverNow) {
        this.hostClockOffsetMs = msg.serverNow - Date.now();
        if (incoming.phaseEndsAt > 0) {
          const remFromHost = Math.max(0, incoming.phaseEndsAt - msg.serverNow);
          incoming.phaseEndsAt = Date.now() + remFromHost;
        }
      }
      this.state = incoming;
      if (msg.claimedSeats) this.claimedSeats = msg.claimedSeats;
      const mine =
        this.state.players.find((p) => p.claimedBy === this.myClientId) ||
        (this.myClaimedSeatName
          ? this.state.players.find((p) => p.name === this.myClaimedSeatName)
          : null);
      if (mine) this.myPlayerId = mine.id;

      // ส่ง ACK ยืนยันกลับไปหา Host ทันทีว่าเครื่องนี้แสดงไพ่ใบเดียวกันเป๊ะแล้ว!
      this.sendToHost({
        type: "ACK_SYNC",
        clientId: this.myClientId,
        matchId: this.state.matchId,
        stateSeq: this.state.stateSeq,
        cardIndex: this.state.cardIndex,
        cardNo: this.state.activeCard ? this.state.activeCard.no : -1,
        cardTitle: this.state.activeCard ? this.state.activeCard.title : ""
      });

      if (this.state.phase === "LOBBY") {
        this.stopSkeetLoop();
        this.hideYourTurnAlerts();
        if (this.timerInterval) clearInterval(this.timerInterval);
        this.switchView("viewLobby");
        this.renderJoinSeatPicker();
      } else if (this.state.phase === "SUMMARY") {
        this.stopSkeetLoop();
        this.hideYourTurnAlerts();
        this.switchView("viewSummary");
        this.renderSummaryView();
      } else {
        this.switchView("viewArena");
        const cardChanged =
          this.state.activeCard && this.state.activeCard.no !== prevCardNo;
        if (prevPhase !== this.state.phase || cardChanged) {
          if (this.state.phase === "TURN") SoundFX.cardFlip();
          if (this.state.phase === "GOLDEN_RUSH") SoundFX.goldenFanfare();
        }
        this.renderArena(prevPhase !== "VERDICT" && this.state.phase === "VERDICT");
        this.renderCardSyncStatusBadge(true);
        this.startClientTimerLoop();
      }
    }
  },

  renderJoinSeatPicker() {
    const statusArea = document.getElementById("joinStatusArea");
    statusArea.style.display = "block";
    const myClaimedName = Object.keys(this.claimedSeats).find(
      (k) => this.claimedSeats[k] === this.myClientId
    );
    const buttons = this.rosterNames
      .map((name) => {
        const owner = this.claimedSeats[name];
        const isMine = owner === this.myClientId;
        const isTaken = owner && !isMine;
        return `<button type="button" class="btn ${isMine ? "btn-gold" : "btn-outline-gold"}" ${isTaken ? "disabled" : ""} onclick="App.claimSeat('${this.escapeJs(name)}')">${isMine ? "✅ " : isTaken ? "🔒 " : "🪑 "}${this.escapeHtml(name)}</button>`;
      })
      .join("");

    statusArea.innerHTML = `
      <div style="color:#6ee7b7; font-weight:700; font-size:0.86rem; margin-bottom:6px;">
        🟢 เชื่อมต่อห้อง ${this.escapeHtml(this.roomCode)} แล้ว! คลิกเลือกชื่อของคุณ:
      </div>
      <div style="display:flex; flex-wrap:wrap; gap:6px; margin-bottom:6px;">${buttons}</div>
      <div style="font-size:0.78rem; color:var(--text-muted);">
        ${myClaimedName ? `ประจำที่นั่ง <b style="color:var(--gold-300)">${this.escapeHtml(myClaimedName)}</b> เรียบร้อย รอหัวหน้าห้องกดเปิดบัลลังก์...` : "กรุณาคลิกชื่อของคุณด้านบน"}
      </div>
    `;
  },

  claimSeat(name) {
    this.myClaimedSeatName = name;
    try {
      if (this.roomCode) {
        window.sessionStorage.setItem(
          "lawcourt_seat_" + this.roomCode + "_" + this.myClientId,
          name
        );
      }
    } catch (e) {}
    this.sendToHost({ type: "CLAIM_SEAT", name });
  },

  broadcastState() {
    if (!this.isHost) return;
    if (this.hostDeckCards && this.hostDeckCards.length > 0) {
      const idx = Math.min(this.state.cardIndex, this.hostDeckCards.length - 1);
      this.state.activeCard = this.hostDeckCards[Math.max(0, idx)] || null;
      this.state.totalCards = this.hostDeckCards.length;
    }
    this.state.stateSeq = (this.state.stateSeq || 0) + 1;
    const pkt = this.buildSyncPacket();
    this.broadcastFromHost(pkt);
    this.renderCardSyncStatusBadge();

    // Fast 380ms Retransmit: หากมีเครื่องลูกข่ายคนไหนยังไม่ได้ส่ง ACK ไพ่ใบล่าสุดกลับมายืนยัน ให้ส่งซ้ำเฉพาะเครื่องนั้นทันที!
    clearTimeout(this.hostRetransmitTimer);
    if (this.lobbyMode === "online" && this.state.phase !== "LOBBY") {
      const expectedSeq = this.state.stateSeq;
      const expectedCardNo = this.state.activeCard ? this.state.activeCard.no : -1;
      this.hostRetransmitTimer = setTimeout(() => {
        if (!this.isHost || this.state.stateSeq !== expectedSeq) return;
        this.pruneDeadConnections();
        const freshPkt = this.buildSyncPacket();
        this.connections.forEach((conn) => {
          const cid = conn._clientId;
          const ack = cid ? this.clientAckMap[cid] : null;
          if (!ack || ack.stateSeq < expectedSeq || ack.cardNo !== expectedCardNo) {
            this.safeSendConn(conn, freshPkt);
          }
        });
      }, 380);
    }
  },

  renderCardSyncStatusBadge(clientSyncedOk = true) {
    const el = document.getElementById("cardSyncStatusBadge");
    if (!el) return;
    if (this.isHost && this.lobbyMode !== "online") {
      el.style.display = "none";
      return;
    }
    el.style.display = "flex";
    const curCard = this.getCurrentCard();
    const curNo = curCard ? curCard.no : -1;

    if (this.isHost) {
      const remoteSeats = (this.state.players || []).filter(
        (p) => !p.isBot && p.claimedBy && p.claimedBy !== this.myClientId
      );
      const totalScreens = remoteSeats.length + 1;
      let syncedScreens = 1; // Host itself
      remoteSeats.forEach((p) => {
        const ack = this.clientAckMap[p.claimedBy];
        if (ack && ack.matchId === this.state.matchId && ack.cardNo === curNo) {
          syncedScreens += 1;
        }
      });
      const allGood = syncedScreens >= totalScreens;
      el.style.color = allGood ? "#6ee7b7" : "#fde047";
      el.innerHTML = `
        <span>${allGood ? "🟢" : "🟡"} ซิงก์ไพ่ตรงกัน ${syncedScreens}/${totalScreens} จอ</span>
        <button type="button" onclick="App.requestManualSync()" style="background:rgba(212,175,55,0.16);border:1px solid rgba(212,175,55,0.4);color:#fbe69c;border-radius:5px;padding:1px 6px;font-size:0.66rem;cursor:pointer;font-family:inherit;">🔄 ส่งซิงก์</button>
      `;
    } else {
      el.style.color = clientSyncedOk ? "#6ee7b7" : "#fde047";
      el.innerHTML = `
        <span>${clientSyncedOk ? "🟢 ไพ่ตรงกับห้องแล้ว" : "🟡 กำลังซิงก์ไพ่ล่าสุด..."}</span>
        <button type="button" onclick="App.requestManualSync()" style="background:rgba(212,175,55,0.16);border:1px solid rgba(212,175,55,0.4);color:#fbe69c;border-radius:5px;padding:1px 6px;font-size:0.66rem;cursor:pointer;font-family:inherit;">🔄 ซิงก์</button>
      `;
    }
  },

  emitRoomFx(fxPayload) {
    const msg = { type: "FX_EVENT", ...fxPayload };
    this.playLocalFxEvent(msg);
    if (this.isHost) this.broadcastFromHost(msg);
  },

  playLocalFxEvent(msg) {
    if (msg.fx === "FIRST_OBJECTION") {
      // 2.1 Hitstop 120ms + 250ms Screen Shake + Heavy Wood Gavel + Angled Velvet Banner
      SoundFX.gavel();
      document.body.classList.add("hitstop-freeze");
      setTimeout(() => {
        document.body.classList.remove("hitstop-freeze");
        this.triggerShake250();
        this.showSlashBanner("ขอคัดค้าน!!", msg.subtitle);
      }, 120);
    } else if (msg.fx === "COMBO_OBJECTION") {
      // 2.1 Semitone Escalation + Combo Pop x2! -> x3! -> x4!
      SoundFX.objectionEscalation(msg.count);
      this.triggerShake250();
      this.showComboCounter(msg.count, msg.name);
    } else if (msg.fx === "SHATTER_OBJECTION") {
      // 2.1 Shattering Objection Banner on False Objection
      SoundFX.shatterBanner();
      this.triggerShake250();
      this.showShatteringBanner();
    } else if (msg.fx === "SLASH") {
      SoundFX.gavel();
      this.triggerShake250();
      this.showSlashBanner(msg.title, msg.subtitle);
    } else if (msg.fx === "BEZIER") {
      CanvasFX.launchBezierStream(msg.fromId, msg.toId, msg.palette || "bounty");
    } else if (msg.fx === "FLOAT_DELTAS") {
      (msg.items || []).forEach((it) => this.spawnSeatFloatingDelta(it.playerId, it.pts));
    } else if (msg.fx === "SKEET_PULL") {
      this.showSlashBanner("คำคัดค้านฟังขึ้น!!", "🎯 เตรียมยิงมาตราที่ถูกต้อง! (PULL!)");
      setTimeout(() => {
        SoundFX.skeetPullLaunch();
        const smoke = document.getElementById("skeetLaunchSmoke");
        if (smoke) {
          smoke.classList.remove("puff");
          void smoke.offsetWidth;
          smoke.classList.add("puff");
        }
      }, 360);
    } else if (msg.fx === "SKEET_FIRST_BLOOD") {
      // 100ms Hitstop + Screen Shake + Ceramic/Gold Bell Shatter + Mid-air Callout
      SoundFX.ceramicGoldShatter();
      SoundFX.metallicLatch(msg.lockOrder || 1);
      const pos = this.getSkeetDiscCenter(msg.targetId);
      CanvasFX.spawnCeramicShatter(pos.screenX, pos.screenY);
      this.spawnSkeetMidairCallout(
        pos.pctX,
        pos.pctY,
        `🎯 ${msg.playerName} ยิงเข้าเป้า! (${(msg.reactionMs / 1000).toFixed(2)}s)`,
        "hit"
      );
      document.body.classList.add("hitstop-freeze");
      setTimeout(() => {
        document.body.classList.remove("hitstop-freeze");
        this.triggerShake250();
      }, 100);
    } else if (msg.fx === "SKEET_AFTERIMAGE_HIT") {
      SoundFX.metallicLatch(msg.lockOrder || 2);
      SoundFX.playTone(1318.5, "triangle", 0.22, 0.2);
      const pos = this.getSkeetDiscCenter(msg.targetId);
      CanvasFX.spawnBurst(pos.screenX, pos.screenY, "#fde047");
      this.spawnSkeetMidairCallout(
        pos.pctX,
        pos.pctY + 7,
        `⚡ ${msg.playerName} ยิงเงาทองทัน! (${(msg.reactionMs / 1000).toFixed(2)}s)`,
        "hit"
      );
    } else if (msg.fx === "SKEET_RICOCHET") {
      SoundFX.bulletRicochet();
      if (msg.playerId === this.myPlayerId) {
        this.myJammedUntilServer = msg.jammedUntilServer || this.serverNow() + 1500;
      }
      const pos = this.getSkeetDiscCenter(msg.targetId);
      CanvasFX.spawnRicochetSparks(pos.screenX, pos.screenY);
      this.spawnSkeetMidairCallout(
        pos.pctX,
        pos.pctY,
        `💥 ${msg.playerName} -30 (แฉลบเป้าหลอก!)`,
        "miss"
      );
      this.spawnSeatFloatingDelta(msg.playerId, -30);
      const disc = document.getElementById(`skeet-target-${msg.targetId}`);
      if (disc) disc.classList.add("ricochet-steel");
    }
  },

  triggerShake250() {
    document.body.classList.remove("shake-250");
    void document.body.offsetWidth;
    document.body.classList.add("shake-250");
  },

  showComboCounter(count, latestName) {
    const el = document.getElementById("comboCounterOverlay");
    if (!el) return;
    el.innerHTML = `<div class="combo-badge-pop">🔥 ร่วมคัดค้าน x${count}! <div style="font-size:0.75rem; font-weight:600; color:var(--gold-200);">+ ${this.escapeHtml(latestName)} เข้าร่วม!</div></div>`;
    clearTimeout(this._comboHideTimer);
    this._comboHideTimer = setTimeout(() => {
      el.innerHTML = "";
    }, 1850);
  },

  showShatteringBanner() {
    const overlay = document.getElementById("dramaticOverlay");
    overlay.innerHTML = `
      <div class="shatter-stage">
        <div class="shatter-shard s-left"><div style="font-size:2rem;font-weight:900;color:#fff;">💥 ประท้วงเก้อ!</div></div>
        <div class="shatter-shard s-mid"><div style="font-size:2rem;font-weight:900;color:#fde047;">⚡</div></div>
        <div class="shatter-shard s-right"><div style="font-size:1.6rem;font-weight:900;color:#fca5a5;">ยกคำคัดค้าน!!</div></div>
      </div>
    `;
    overlay.classList.add("show");
    setTimeout(() => overlay.classList.remove("show"), 980);
  },

  spawnSeatFloatingDelta(playerId, pts) {
    const seat = document.querySelector(`[data-seat-id="${playerId}"]`);
    if (!seat || !pts) return;
    const badge = document.createElement("div");
    badge.className = `seat-floating-delta ${pts > 0 ? "pos" : "neg"}`;
    badge.textContent = pts > 0 ? `+${pts}` : `${pts}`;
    seat.appendChild(badge);
    setTimeout(() => badge.remove(), 1400);
  },

  applyLocalTypingPulse(playerId) {
    const seat = document.querySelector(`[data-seat-id="${playerId}"]`);
    if (!seat) return;
    seat.classList.add("typing-pulse");
    clearTimeout(this.typingPulseTimers[playerId]);
    this.typingPulseTimers[playerId] = setTimeout(() => {
      seat.classList.remove("typing-pulse");
    }, 340);
  },

  notifyMyTyping() {
    const now = Date.now();
    if (now - this.lastTypingSentAt < 140) return;
    this.lastTypingSentAt = now;
    this.applyLocalTypingPulse(this.myPlayerId);
    this.sendToHost({ type: "TYPING_PULSE", playerId: this.myPlayerId });
  },

  /* ========================================================================
     MATCH START & SEAT SHUFFLE
     ======================================================================== */
  startMatchAsHost() {
    if (this.rosterNames.length < 2) {
      this.showToast("⚠️ กรุณาเพิ่มรายชื่อผู้เล่นอย่างน้อย 2 คนครับ");
      return;
    }

    SoundFX.init();
    this.clearBotTimers();
    this.displayedScores = {};

    const deckId = document.getElementById("deckSelect").value;
    const deckMeta = window.LAW_DECKS.find((d) => d.id === deckId) || window.LAW_DECKS[0];
    const orderMode = document.getElementById("cardOrderSelect").value;

    let pool = window.LAW_CARDS.filter((c) => c.deckId === deckMeta.id);
    if (orderMode === "shuffle") pool = shuffleArray(pool);

    const shuffledNames = shuffleArray(this.rosterNames);
    const hostChosenName =
      this.lobbyMode === "online"
        ? document.getElementById("hostSelfSelect")?.value || this.rosterNames[0]
        : this.rosterNames[0];

    this.claimedSeats[hostChosenName] = this.myClientId;

    const players = shuffledNames.map((name, idx) => {
      const isBot = this.lobbyMode === "bots" && name !== this.rosterNames[0];
      const claimedBy = isBot
        ? "BOT"
        : this.claimedSeats[name] || (name === hostChosenName ? this.myClientId : null);

      this.displayedScores["p" + idx] = 0;
      return {
        id: "p" + idx,
        name,
        isBot,
        claimedBy,
        score: 0,
        streak: 0,
        correctTurns: 0,
        steals: 0,
        assists: 0,
        falseObjections: 0,
        fastestSec: null,
        // 1.3 การ์ดอำนาจศาลประจำตัว (ใช้ได้คนละ 1 ครั้งต่อแมตช์)
        perks: {
          passCase: true,
          doubleStakes: true,
          rangeClue: true
        }
      };
    });

    const me = players.find((p) => p.name === hostChosenName) || players[0];
    this.myPlayerId = me.id;

    const now = Date.now();
    this.hostDeckCards = pool;
    this.hostMissedCards = [];
    this.clientAckMap = {};

    this.state = {
      matchId: "m_" + now,
      stateSeq: 0,
      phase: "SHUFFLE",
      deckId: deckMeta.id,
      deckBadge: deckMeta.lawBadge,
      deckTitle: deckMeta.title,
      totalCards: pool.length,
      cardIndex: 0,
      activeCard: pool[0] || null,
      isGoldenCard: false,
      players,
      turnIndex: 0,
      phaseStartedAt: now,
      phaseDurationMs: 2200,
      phaseEndsAt: now + 2200,
      submittedAnswer: "",
      turnElapsedMs: 0,
      turnEarnedIfRight: 150,
      activeDoubleStakes: false,
      activeCluePenalty: false,
      objectors: [],
      skeetTargets: [],
      skeetHits: {},
      skeetDecoyPenalties: {},
      skeetJammedUntil: {},
      skeetFirstBlood: null,
      flashAnswers: {},
      goldenAnswers: {},
      verdict: null,
      missedCards: [],
      autoAdvance: false
    };

    this.switchView("viewArena");
    this.broadcastState();
    this.runSeatShuffleCeremony();
  },

  runSeatShuffleCeremony() {
    this.renderArena();
    let ticks = 0;
    const anim = setInterval(() => {
      ticks++;
      SoundFX.shuffleTick();
      if (ticks >= 9) {
        clearInterval(anim);
        const firstPlayer = this.state.players[0];
        this.emitRoomFx({
          fx: "SLASH",
          title: "เปิดบัลลังก์!",
          subtitle: `สุ่มคิวสำเร็จ! "${firstPlayer.name}" ได้จั่วไพ่ใบแรก`
        });
        setTimeout(() => {
          if (this.isHost) this.beginCardRound();
        }, 1050);
      }
    }, 105);
  },

  /* ========================================================================
     1.3 TACTICAL PERKS (โยนสำนวน / เดิมพัน x2 / ส่องช่วงเลข)
     ======================================================================== */
  useMyPerk(perkKey) {
    this.sendToHost({
      type: "ACTION_USE_PERK",
      playerId: this.myPlayerId,
      perkKey
    });
  },

  hostHandleUsePerk(playerId, perkKey) {
    if (this.state.phase !== "TURN") return;
    const turnPlayer = this.getCurrentTurnPlayer();
    if (!turnPlayer || turnPlayer.id !== playerId) return;
    if (!turnPlayer.perks || !turnPlayer.perks[perkKey]) return;

    const now = Date.now();
    const elapsed = now - this.state.phaseStartedAt;

    if (perkKey === "passCase") {
      // กดใช้ได้เฉพาะภายใน 4.0 วินาทีแรกของ TURN ตัวเอง!
      if (elapsed > 4300) {
        if (playerId === this.myPlayerId) {
          this.showToast("⏰ โยนสำนวนต้องกดใช้ภายใน 4 วินาทีแรกของการเปิดไพ่!");
        }
        return;
      }
      turnPlayer.perks.passCase = false;

      // หาคนที่คะแนนอยู่อันดับ 1 (หากตัวเองอยู่อันดับ 1 จะโยนให้คนอื่นที่คะแนนสูงสุดถัดไป)
      const others = this.state.players.filter((p) => p.id !== turnPlayer.id);
      const target = [...others].sort((a, b) => b.score - a.score)[0];
      if (!target) return;

      this.clearBotTimers();
      const targetIdx = this.state.players.findIndex((p) => p.id === target.id);
      this.state.turnIndex = targetIdx;
      this.state.phaseStartedAt = now;
      this.state.phaseDurationMs = 15000;
      this.state.phaseEndsAt = now + 15000;

      this.emitRoomFx({ fx: "BEZIER", fromId: turnPlayer.id, toId: target.id, palette: "scroll" });
      this.emitRoomFx({
        fx: "SLASH",
        title: "📜 โยนสำนวน!!",
        subtitle: `${turnPlayer.name} โยนไพ่ให้ผู้นำคะแนน "${target.name}" ตอบแทน!`
      });

      this.scheduleBotTurnIfNeeded();
      this.broadcastState();
      this.renderArena();
      this.startHostPhaseTimer();
    } else if (perkKey === "doubleStakes") {
      turnPlayer.perks.doubleStakes = false;
      this.state.activeDoubleStakes = true;
      this.emitRoomFx({
        fx: "SLASH",
        title: "⚡ เดิมพันสองเท่า!",
        subtitle: `${turnPlayer.name} มั่นใจจัด! ตอบถูกแต้มความเร็ว x2!`
      });
      this.broadcastState();
      this.renderArena();
    } else if (perkKey === "rangeClue") {
      turnPlayer.perks.rangeClue = false;
      this.state.activeCluePenalty = true;
      this.broadcastState();
      this.renderArena();
    }
  },

  computeRangeClueText(card) {
    const ans = card.answer;
    if (/^\d+\(\d+/.test(ans)) {
      const base = ans.split("(")[0];
      return `💡 คำใบ้ศาล: อยู่ในมาตรา ${base} วงเล็บอนุมาตรา (...)`;
    }
    const slash = ans.match(/^(\d+)\/(\d+)$/);
    if (slash) {
      return `💡 คำใบ้ศาล: เป็นมาตราทับ ขึ้นต้นด้วย "${slash[1]}/..."`;
    }
    const suf = ans.match(/^(\d+)(ทวิ|ตรี|จัตวา|เบญจ|ฉ)$/);
    if (suf) {
      const n = parseInt(suf[1], 10);
      return `💡 คำใบ้ศาล: ช่วงมาตรา ${Math.max(1, n - 4)}–${n + 4} และมีคำต่อท้าย (ทวิ/ตรี/จัตวา)`;
    }
    const num = parseInt(ans, 10);
    if (!isNaN(num)) {
      const lo = Math.max(1, num - 5);
      const hi = num + 5;
      return `💡 คำใบ้ศาล: เลขมาตราอยู่ในช่วง ${lo} ถึง ${hi}`;
    }
    return `💡 คำใบ้ศาล: สังเกตหมวดของ ${card.law}`;
  },

  /* ========================================================================
     ROUND & PHASE STATE MACHINE
     ======================================================================== */
  beginCardRound() {
    this.clearBotTimers();
    document.getElementById("comboCounterOverlay").innerHTML = "";

    const totalDeckLen = this.hostDeckCards ? this.hostDeckCards.length : this.state.totalCards;
    if (this.state.cardIndex >= totalDeckLen) {
      this.finishMatch();
      return;
    }

    this.state.activeCard = this.hostDeckCards[this.state.cardIndex] || null;
    this.state.totalCards = totalDeckLen;

    const humanCardNum = this.state.cardIndex + 1;
    const isGolden = humanCardNum % 8 === 0;
    const now = Date.now();

    this.state.isGoldenCard = isGolden;
    this.state.submittedAnswer = "";
    this.state.turnElapsedMs = 0;
    this.state.turnEarnedIfRight = 150;
    this.state.activeDoubleStakes = false;
    this.state.activeCluePenalty = false;
    this.state.objectors = [];
    this.state.skeetTargets = [];
    this.state.skeetHits = {};
    this.state.skeetDecoyPenalties = {};
    this.state.skeetJammedUntil = {};
    this.state.skeetFirstBlood = null;
    this.state.flashAnswers = {};
    this.state.goldenAnswers = {};
    this.state.verdict = null;
    this.state.phaseStartedAt = now;
    this.myJammedUntilServer = 0;
    clearTimeout(this._autoAdvanceTimeout);
    this.stopSkeetLoop();

    if (isGolden) {
      this.state.phase = "GOLDEN_RUSH";
      this.state.phaseDurationMs = 12000;
      this.state.phaseEndsAt = now + 12000;
      SoundFX.goldenFanfare();
      this.emitRoomFx({
        fx: "SLASH",
        title: "✨ ไพ่ทองศึกชิงมาตรา!",
        subtitle: "ไร้คิว! ยิ่งพิมพ์ถูกไว คะแนนความเร็วยิ่งพุ่ง (สูงสุด +240)!"
      });
      this.scheduleBotsForGolden();
    } else {
      this.state.phase = "TURN";
      this.state.phaseDurationMs = 15000;
      this.state.phaseEndsAt = now + 15000;
      SoundFX.cardFlip();
      this.scheduleBotTurnIfNeeded();
    }

    this.broadcastState();
    this.renderArena();
    this.startHostPhaseTimer();
  },

  startHostPhaseTimer() {
    if (this.timerInterval) clearInterval(this.timerInterval);
    this.lastDynamicTickBucket = -1;
    this.lastHeartbeatBucket = -1;

    this.timerInterval = setInterval(() => {
      const remMs = Math.max(0, this.state.phaseEndsAt - Date.now());
      this.updateTimerAndLiveScoreUI(remMs, this.state.phaseDurationMs);
      this.processDynamicTensionAudioAndVignette(remMs);

      if (remMs <= 0) {
        clearInterval(this.timerInterval);
        this.onHostPhaseTimeout();
      }
    }, 50);
  },

  startClientTimerLoop() {
    if (this.timerInterval) clearInterval(this.timerInterval);
    this.lastDynamicTickBucket = -1;
    this.lastHeartbeatBucket = -1;

    this.timerInterval = setInterval(() => {
      const remMs = Math.max(0, this.state.phaseEndsAt - Date.now());
      this.updateTimerAndLiveScoreUI(remMs, this.state.phaseDurationMs);
      this.processDynamicTensionAudioAndVignette(remMs);
    }, 50);
  },

  // 2.5 บรรยากาศบีบหัวใจ 3 วินาทีสุดท้าย (Heartbeat Vignette & 1.0s -> 0.5s -> 0.25s Dynamic Tick)
  processDynamicTensionAudioAndVignette(remMs) {
    const p = this.state.phase;
    const isTimedPhase =
      p === "TURN" || p === "OBJECTION" || p === "SKEET_SHOOT" || p === "FLASH_RUSH" || p === "GOLDEN_RUSH";
    const vig = document.getElementById("tensionVignette");
    if (!isTimedPhase || remMs <= 0) {
      vig.classList.remove("active", "final-3s");
      return;
    }

    // Re-enable/disable Pass the Case button cleanly when crossing 4.0s elapsed in TURN
    if (p === "TURN") {
      const passBtn = document.getElementById("perkBtnPassCase");
      if (passBtn && !passBtn.classList.contains("used")) {
        const elapsed = Date.now() - this.state.phaseStartedAt;
        passBtn.disabled = elapsed > 4000;
      }
    }

    if (remMs <= 3000) {
      vig.classList.remove("active");
      vig.classList.add("final-3s");

      // หัวใจเต้น "ตึก-ตัก" ทุก 1 วินาทีในช่วง 3 วินาทีสุดท้าย
      const hbBucket = Math.ceil(remMs / 1000);
      if (hbBucket !== this.lastHeartbeatBucket) {
        this.lastHeartbeatBucket = hbBucket;
        SoundFX.heartbeatLubDub();
      }

      // เข็มนาฬิกาเร่งจังหวะ: 3.0..1.0s = ทุก 0.5s | 1.0..0.0s = ทุก 0.25s!
      const intervalMs = remMs <= 1000 ? 250 : 500;
      const tickBucket = Math.ceil(remMs / intervalMs);
      if (tickBucket !== this.lastDynamicTickBucket) {
        this.lastDynamicTickBucket = tickBucket;
        SoundFX.tick(remMs <= 1000 ? 2 : 1);
      }
    } else {
      vig.classList.remove("final-3s");
      vig.classList.toggle("active", p === "OBJECTION");

      if (p === "OBJECTION" || p === "SKEET_SHOOT" || p === "FLASH_RUSH") {
        const secBucket = Math.ceil(remMs / 1000);
        if (secBucket !== this.lastDynamicTickBucket) {
          this.lastDynamicTickBucket = secBucket;
          SoundFX.tick(0);
        }
      }
    }
  },

  onHostPhaseTimeout() {
    if (!this.isHost) return;
    if (this.state.phase === "TURN") {
      this.hostHandleTurnSubmit(this.getCurrentTurnPlayer().id, "");
    } else if (this.state.phase === "OBJECTION") {
      this.evaluateAfterObjectionWindow();
    } else if (this.state.phase === "SKEET_SHOOT") {
      this.evaluateSkeetResults();
    } else if (this.state.phase === "FLASH_RUSH") {
      this.evaluateFlashRushResults();
    } else if (this.state.phase === "GOLDEN_RUSH") {
      this.evaluateGoldenResults();
    }
  },

  getCurrentCard() {
    return (
      this.state.activeCard ||
      (this.hostDeckCards && this.hostDeckCards[this.state.cardIndex]) ||
      window.LAW_CARDS[0]
    );
  },

  getCurrentTurnPlayer() {
    return this.state.players[this.state.turnIndex] || this.state.players[0];
  },

  /* ========================================================================
     USER INPUT SUBMISSIONS
     ======================================================================== */
  submitMyTurnAnswer() {
    const inp = document.getElementById("turnAnswerInput");
    if (!inp) return;
    const val = inp.value.trim();
    if (!val) {
      inp.focus();
      return;
    }
    this.sendToHost({
      type: "ACTION_SUBMIT_TURN",
      playerId: this.myPlayerId,
      answer: val
    });
  },

  triggerObjectionAction() {
    const turnPlayer = this.getCurrentTurnPlayer();
    if (this.state.phase !== "OBJECTION") return;
    if (turnPlayer.id === this.myPlayerId) return;
    if (this.state.objectors.some((o) => o.playerId === this.myPlayerId)) return;

    this.sendToHost({
      type: "ACTION_OBJECTION",
      playerId: this.myPlayerId
    });
  },

  shootSkeetTarget(targetId) {
    const s = this.state;
    if (s.phase !== "SKEET_SHOOT") return;
    if (!s.objectors.some((o) => o.playerId === this.myPlayerId)) return;
    if (s.skeetHits && s.skeetHits[this.myPlayerId]) return;

    const nowSrv = this.serverNow();
    const jammedUntil = Math.max(
      this.myJammedUntilServer || 0,
      (s.skeetJammedUntil && s.skeetJammedUntil[this.myPlayerId]) || 0
    );
    if (nowSrv < jammedUntil) {
      SoundFX.dryGunClick();
      return;
    }

    const target = (s.skeetTargets || []).find((t) => t.id === targetId);
    if (!target || nowSrv < target.startAt) return;

    const reactionMs = Math.max(80, Math.round(nowSrv - target.startAt));
    this.sendToHost({
      type: "ACTION_SHOOT_SKEET",
      playerId: this.myPlayerId,
      targetId,
      reactionMs
    });
  },

  submitMyFlashAnswer() {
    const inp = document.getElementById("flashInput");
    if (!inp) return;
    const val = inp.value.trim();
    if (!val) return;
    this.sendToHost({
      type: "ACTION_FLASH_SUBMIT",
      playerId: this.myPlayerId,
      answer: val
    });
  },

  submitMyGoldenAnswer() {
    const inp = document.getElementById("goldenInput");
    if (!inp) return;
    const val = inp.value.trim();
    if (!val) return;
    this.sendToHost({
      type: "ACTION_GOLDEN_SUBMIT",
      playerId: this.myPlayerId,
      answer: val
    });
  },

  insertQuickToken(inputId, token) {
    const inp = document.getElementById(inputId);
    if (!inp || inp.disabled) return;
    if (token === "1()") {
      inp.value = "1()";
      inp.focus();
      inp.setSelectionRange(2, 2);
      return;
    }
    if (token === "()") {
      inp.value += "()";
      inp.focus();
      inp.setSelectionRange(inp.value.length - 1, inp.value.length - 1);
      return;
    }
    inp.value += token;
    inp.focus();
  },

  /* ========================================================================
     HOST RESOLUTION: OBJECTION DOMINO, SUA SPONTE RUSH & SKEET SHOOT
     ======================================================================== */
  hostHandleTurnSubmit(playerId, rawAnswer) {
    if (this.state.phase !== "TURN") return;
    const turnPlayer = this.getCurrentTurnPlayer();
    if (playerId !== turnPlayer.id) return;

    this.clearBotTimers();
    const now = Date.now();
    const elapsedMs = Math.max(0, Math.min(this.state.phaseDurationMs, now - this.state.phaseStartedAt));
    const remRatio = Math.max(0, 1 - elapsedMs / this.state.phaseDurationMs);

    let mult = 1;
    if (this.state.activeDoubleStakes) mult *= 2;
    if (this.state.activeCluePenalty) mult *= 0.75;

    this.state.submittedAnswer = String(rawAnswer || "").trim();
    this.state.turnElapsedMs = elapsedMs;
    this.state.turnEarnedIfRight = ScoreCalc.turnPoints(remRatio, mult);

    this.state.phase = "OBJECTION";
    this.state.phaseStartedAt = now;
    this.state.phaseDurationMs = 5000;
    this.state.phaseEndsAt = now + 5000;
    this.state.objectors = [];

    this.scheduleBotsForObjection();
    this.broadcastState();
    this.renderArena();
    this.startHostPhaseTimer();
  },

  hostHandleObjection(playerId) {
    if (this.state.phase !== "OBJECTION") return;
    const turnPlayer = this.getCurrentTurnPlayer();
    if (playerId === turnPlayer.id) return;
    if (this.state.objectors.some((o) => o.playerId === playerId)) return;

    const p = this.state.players.find((pl) => pl.id === playerId);
    if (!p) return;

    const now = Date.now();
    const objElapsedMs = Math.max(0, Math.min(5000, now - this.state.phaseStartedAt));
    const objSpeedRatio = Math.max(0, 1 - objElapsedMs / 5000);

    this.state.objectors.push({
      playerId: p.id,
      name: p.name,
      pressedAt: now,
      objElapsedMs,
      objSpeedRatio
    });

    const count = this.state.objectors.length;
    if (count === 1) {
      this.emitRoomFx({
        fx: "FIRST_OBJECTION",
        subtitle: `${p.name} เปิดประเด็นคัดค้านใน ${(objElapsedMs / 1000).toFixed(2)} วินาที!`
      });
    } else {
      this.emitRoomFx({
        fx: "COMBO_OBJECTION",
        count,
        name: p.name
      });
    }

    this.broadcastState();
    this.renderArena();
  },

  trackFastestTime(player, sec) {
    if (player.fastestSec === null || sec < player.fastestSec) {
      player.fastestSec = sec;
    }
  },

  evaluateAfterObjectionWindow() {
    this.clearBotTimers();
    document.getElementById("comboCounterOverlay").innerHTML = "";

    const card = this.getCurrentCard();
    const turnPlayer = this.getCurrentTurnPlayer();
    const isTurnRight =
      normalizeSectionAnswer(this.state.submittedAnswer) === normalizeSectionAnswer(card.answer);
    const turnSec = Number((this.state.turnElapsedMs / 1000).toFixed(2));

    // 1. ไม่มีใครกดคัดค้านเลยใน 5.0 วินาที
    if (this.state.objectors.length === 0) {
      if (isTurnRight) {
        const pts = this.state.turnEarnedIfRight;
        turnPlayer.score += pts;
        turnPlayer.streak += 1;
        turnPlayer.correctTurns += 1;
        this.trackFastestTime(turnPlayer, turnSec);
        SoundFX.correct();

        this.emitRoomFx({ fx: "FLOAT_DELTAS", items: [{ playerId: turnPlayer.id, pts }] });

        const fireMsg =
          turnPlayer.streak >= 3 ? ` • 🔥 ไฟลุก ${turnPlayer.streak} ใบติด (ค่าหัว +80)` : "";

        this.enterVerdictPhase({
          type: "correct",
          stampText: "คำตอบชอบด้วยกฎหมาย",
          stampClass: "stamp-valid",
          headline: `✅ ถูกต้อง! (${card.displaySection}) — ตอบใน ${turnSec.toFixed(2)}s!`,
          subtext: `${turnPlayer.name} รับคะแนนความเร็ว +${pts} แต้ม${fireMsg}`,
          deltas: [{ name: turnPlayer.name, pts: +pts, note: `⏱️ ${turnSec.toFixed(2)}s` }],
          photoFinish: null
        });
      } else {
        // 1.2 กติกาใหม่: ศาลสั่งเพิกถอนเอง (Sua Sponte Rush 4.0s)!
        turnPlayer.streak = 0;
        const now = Date.now();
        this.state.phase = "FLASH_RUSH";
        this.state.phaseStartedAt = now;
        this.state.phaseDurationMs = 4000;
        this.state.phaseEndsAt = now + 4000;
        this.state.flashAnswers = {};

        this.emitRoomFx({
          fx: "SLASH",
          title: "⚖️ ศาลตรวจพบข้อผิดพลาดเอง!",
          subtitle: "FLASH RUSH 4.0 วิ! ชิงแต้มตกหล่น +80 (พิมพ์ผิดไม่ติดลบ!)"
        });

        this.scheduleBotsForFlashRush();
        this.broadcastState();
        this.renderArena();
        this.startHostPhaseTimer();
      }
      return;
    }

    // 2. มีคนกดคัดค้าน แต่คำตอบเดิม "ถูกอยู่แล้ว" -> แบนเนอร์แตกร้าว + ตัวเลขสีแดงเด้งพร้อมกัน!
    if (isTurnRight) {
      const pts = this.state.turnEarnedIfRight;
      turnPlayer.score += pts;
      turnPlayer.streak += 1;
      turnPlayer.correctTurns += 1;
      this.trackFastestTime(turnPlayer, turnSec);

      const deltas = [{ name: turnPlayer.name, pts: +pts, note: `ตอบถูก ${turnSec.toFixed(2)}s` }];
      const floatItems = [{ playerId: turnPlayer.id, pts: +pts }];

      this.state.objectors.forEach((obj, idx) => {
        const pl = this.state.players.find((x) => x.id === obj.playerId);
        if (pl) {
          const penalty = idx === 0 ? -70 : -50;
          pl.score += penalty;
          pl.falseObjections += 1;
          deltas.push({
            name: pl.name,
            pts: penalty,
            note: idx === 0 ? "เปิดประเด็นเก้อ!" : "อุปทานหมู่กดตาม!"
          });
          floatItems.push({ playerId: pl.id, pts: penalty });
        }
      });

      this.emitRoomFx({ fx: "SHATTER_OBJECTION" });
      this.emitRoomFx({ fx: "FLOAT_DELTAS", items: floatItems });

      const multi = this.state.objectors.length >= 2;
      this.enterVerdictPhase({
        type: "hysteria",
        stampText: "ยกคำคัดค้าน!",
        stampClass: "stamp-dismissed",
        headline: multi
          ? `💥 อุปทานหมู่! ประท้วงเก้อยกแผง (${this.state.objectors.length} คน)!`
          : `💥 ประท้วงเก้อ! ${turnPlayer.name} ตอบถูกอยู่แล้ว!`,
        subtext: `${turnPlayer.name} รับ +${pts} แต้ม • ผู้เปิดประเด็น -70 และผู้แห่กดตาม -50 แต้ม!`,
        deltas,
        photoFinish: null
      });
      return;
    }

    // 3. คำตอบเดิม "ผิดจริง!" -> เปิดสนามดวลยิงเป้าบิน 5 เป้า (SKEET_SHOOT 4.5s + 0.4s PULL windup)!
    const now = Date.now();
    this.state.phase = "SKEET_SHOOT";
    this.state.phaseStartedAt = now;
    this.state.phaseDurationMs = 5050;
    this.state.phaseEndsAt = now + 5050;
    this.state.skeetTargets = this.createSkeetTargets(card, this.state.submittedAnswer, now);
    this.state.skeetHits = {};
    this.state.skeetDecoyPenalties = {};
    this.state.skeetJammedUntil = {};
    this.state.skeetFirstBlood = null;

    SoundFX.gavel();
    this.emitRoomFx({ fx: "SKEET_PULL" });
    this.scheduleBotsForSkeetShoot();
    this.broadcastState();
    this.renderArena();
    this.startHostPhaseTimer();
  },

  /* ========================================================================
     1.2 SUA SPONTE FLASH RUSH (4.0s — +80 แต้มตกหล่น ไม่มีติดลบ)
     ======================================================================== */
  hostHandleFlashSubmit(playerId, rawAnswer) {
    if (this.state.phase !== "FLASH_RUSH") return;
    const turnPlayer = this.getCurrentTurnPlayer();
    if (playerId === turnPlayer.id) return; // คนตอบผิดเดิมหมดสิทธิ์ชิงรอบนี้
    if (this.state.flashAnswers[playerId]) return;

    const now = Date.now();
    const elapsedMs = Math.max(0, Math.min(4000, now - this.state.phaseStartedAt));
    const lockOrder = Object.keys(this.state.flashAnswers).length + 1;

    this.state.flashAnswers[playerId] = {
      raw: String(rawAnswer || "").trim(),
      submittedAt: now,
      elapsedMs,
      lockOrder
    };

    SoundFX.metallicLatch(lockOrder);
    this.broadcastFromHost({ type: "LOCKED_IN", playerId, lockOrder });

    const eligible = this.state.players.filter((p) => p.id !== turnPlayer.id);
    const allDone = eligible.every((p) => Boolean(this.state.flashAnswers[p.id]));
    if (allDone) {
      if (this.timerInterval) clearInterval(this.timerInterval);
      this.evaluateFlashRushResults();
    } else {
      this.broadcastState();
      this.renderArena();
    }
  },

  evaluateFlashRushResults() {
    this.clearBotTimers();
    const card = this.getCurrentCard();
    const turnPlayer = this.getCurrentTurnPlayer();
    const targetNorm = normalizeSectionAnswer(card.answer);

    const eligible = this.state.players.filter((p) => p.id !== turnPlayer.id);
    const evaluated = eligible
      .filter((p) => Boolean(this.state.flashAnswers[p.id]))
      .map((p) => {
        const sub = this.state.flashAnswers[p.id];
        const isCorrect = normalizeSectionAnswer(sub.raw) === targetNorm;
        return {
          player: p,
          raw: sub.raw,
          submittedAt: sub.submittedAt,
          elapsedMs: sub.elapsedMs,
          sec: Number((sub.elapsedMs / 1000).toFixed(2)),
          isCorrect
        };
      });

    const winners = evaluated
      .filter((e) => e.isCorrect)
      .sort((a, b) => a.submittedAt - b.submittedAt);

    const deltas = [];
    const floatItems = [];

    if (winners.length > 0) {
      SoundFX.correct();
      winners.forEach((w, idx) => {
        const pts = idx === 0 ? 80 : 40;
        w.player.score += pts;
        if (idx === 0) w.player.steals += 1;
        else w.player.assists += 1;
        this.trackFastestTime(w.player, w.sec);
        deltas.push({
          name: w.player.name,
          pts: +pts,
          note: idx === 0 ? `⚡ คว้าแต้มศาลเพิกถอน ${w.sec.toFixed(2)}s` : `⚡ ตอบทัน ${w.sec.toFixed(2)}s`
        });
        floatItems.push({ playerId: w.player.id, pts: +pts });
      });
      this.emitRoomFx({ fx: "FLOAT_DELTAS", items: floatItems });
    } else {
      SoundFX.failTrombone();
      this.recordMissedCard(card);
    }

    const photoFinish = this.buildPhotoFinishData(evaluated, 4000);

    this.enterVerdictPhase({
      type: winners.length > 0 ? "steal" : "bluff",
      stampText: winners.length > 0 ? "พิพากษากลับ!" : "ศาลสั่งเพิกถอน!",
      stampClass: "stamp-overturned",
      headline:
        winners.length > 0
          ? `⚖️ ศาลเพิกถอนเอง! ${winners[0].player.name} คว้าแต้มตกหล่น +80 ใน ${winners[0].sec.toFixed(2)}s!`
          : `⚖️ ศาลสั่งเพิกถอนคำตอบเดิม! (ไม่มีผู้ใดชิงตอบถูกใน 4 วิ)`,
      subtext: `คำตอบเดิมของ ${turnPlayer.name} (${formatUserTypedSection(this.state.submittedAnswer)}) ผิด • รอบนี้พิมพ์ผิดไม่ติดลบ`,
      deltas,
      photoFinish
    });
  },

  /* ========================================================================
     SKEET_SHOOT (5-TARGET PARABOLIC CLAY DISC DUEL, 4.5s + 0.6s AFTERIMAGE)
     ======================================================================== */
  generateSmartDecoys(card, wrongTurnAnswer) {
    const picked = [card.answer];
    const seen = new Set([normalizeSectionAnswer(card.answer)]);

    const tryAdd = (raw) => {
      if (!raw) return false;
      const clean = String(raw)
        .trim()
        .replace(/^(มาตรา|ม\.|ม|ข้อ)\s*/i, "")
        .trim();
      if (!clean || clean.length > 18) return false;
      const norm = normalizeSectionAnswer(clean);
      if (!norm || seen.has(norm)) return false;
      seen.add(norm);
      picked.push(clean);
      return true;
    };

    // ชั้นที่ 1: เลขพี่น้องใกล้เคียง ±1..2 หรือสลับเลขทับ/วงเล็บ/ทวิ-ตรี (ดักคนจำสับสน!)
    for (let attempt = 0; attempt < 4 && picked.length < 2; attempt++) {
      tryAdd(this.generatePlausibleWrongAnswer(card));
    }

    // ชั้นที่ 4 (ใส่ก่อนเพื่อให้ติดชัวร์ถ้ามี): เลขคำตอบผิดที่เจ้าของคิวเพิ่งพิมพ์พลาด!
    const cleanedWrong = String(wrongTurnAnswer || "")
      .trim()
      .replace(/^(มาตรา|ม\.|ม|ข้อ)\s*/i, "")
      .trim();
    if (cleanedWrong && /\d/.test(cleanedWrong)) {
      tryAdd(cleanedWrong);
    }

    // ชั้นที่ 2-3: สุ่มเลขมาตราจริงใบอื่นจากสำรับภาค/ลักษณะเดียวกัน (same deckId)
    const sameDeck = shuffleArray(
      (window.LAW_CARDS || []).filter((c) => c.deckId === card.deckId)
    );
    for (const c of sameDeck) {
      if (picked.length >= 5) break;
      tryAdd(c.answer);
    }

    // Fallback กรณีสำรับเล็กมาก (< 5 ใบ): ดึงจากกฎหมายเดียวกันหรือบวกลบเลขข้างเคียง
    if (picked.length < 5) {
      const sameLaw = shuffleArray(
        (window.LAW_CARDS || []).filter((c) => c.law === card.law)
      );
      for (const c of sameLaw) {
        if (picked.length >= 5) break;
        tryAdd(c.answer);
      }
    }
    const baseNum = parseInt(card.answer, 10) || 59;
    let step = 1;
    while (picked.length < 5) {
      tryAdd(String(Math.max(1, baseNum + step)));
      if (picked.length < 5 && baseNum - step >= 1) {
        tryAdd(String(baseNum - step));
      }
      step++;
    }

    return shuffleArray(picked.slice(0, 5));
  },

  createSkeetTargets(card, wrongTurnAnswer, hostNow) {
    const answers = this.generateSmartDecoys(card, wrongTurnAnswer);
    const startAt = hostNow + 400; // ดีเลย์ 0.4s ให้เตรียมเล็งหลังเสียง PULL!
    const endSlots = shuffleArray([16, 33, 50, 67, 84]);

    return answers.map((ans, idx) => {
      const startX = 14 + idx * 18 + (Math.random() * 4 - 2);
      const duration = Math.round(4300 + Math.random() * 320); // ~4.3s - 4.62s
      const endX = endSlots[idx];
      const vx = (endX - startX) / (duration / 1000);
      const peakY = 50 + Math.random() * 24; // จุดยอดพาราโบลา 50%..74% ไม่ทับ HUD ด้านบน

      return {
        id: idx,
        ans,
        label: `ม. ${ans}`,
        isCorrect: normalizeSectionAnswer(ans) === normalizeSectionAnswer(card.answer),
        startX: Number(startX.toFixed(2)),
        vx: Number(vx.toFixed(2)),
        peakY: Number(peakY.toFixed(2)),
        duration,
        startAt,
        ricocheted: false
      };
    });
  },

  hostHandleShootSkeet(playerId, targetId, clientReactionMs) {
    if (this.state.phase !== "SKEET_SHOOT") return;
    if (!this.state.objectors.some((o) => o.playerId === playerId)) return;
    if (this.state.skeetHits[playerId]) return;

    const now = Date.now();
    if (now < (this.state.skeetJammedUntil[playerId] || 0)) return;

    const pl = this.state.players.find((p) => p.id === playerId);
    const target = (this.state.skeetTargets || []).find((t) => t.id === targetId);
    if (!pl || !target || now < target.startAt - 60) return;

    const hostElapsed = Math.max(80, now - target.startAt);
    const rawClientMs = Number(clientReactionMs) || hostElapsed;
    // Lag-Fair Hit Detection: ยึด reactionMs ฝั่งผู้ยิง (คุมขอบเขตป้องกันค่าผิดปกติ)
    const fairReactionMs = Math.max(
      80,
      Math.min(hostElapsed + 180, Math.max(hostElapsed - 450, Math.round(rawClientMs)))
    );

    // กรณียิงโดน "เป้าหลอก" -> แฉลบเหล็ก หัก -30 ทันที & ปืนขัดลำกล้อง 1.5 วินาที!
    if (!target.isCorrect) {
      target.ricocheted = true;
      pl.score -= 30;
      pl.falseObjections += 1;
      this.state.skeetDecoyPenalties[playerId] =
        (this.state.skeetDecoyPenalties[playerId] || 0) + 1;
      const jammedUntilServer = now + 1500;
      this.state.skeetJammedUntil[playerId] = jammedUntilServer;

      this.emitRoomFx({
        fx: "SKEET_RICOCHET",
        playerId: pl.id,
        playerName: pl.name,
        targetId: target.id,
        jammedUntilServer
      });

      this.broadcastState();
      this.renderArena();
      return;
    }

    // กรณียิงโดน "เป้ามาตราที่ถูกต้อง" (หรือเงาทองคำ 0.6s หลัง First Blood!)
    if (
      this.state.skeetFirstBlood &&
      now > this.state.skeetFirstBlood.afterimageEndsAt + 140
    ) {
      return;
    }

    const lockOrder = Object.keys(this.state.skeetHits).length + 1;
    this.state.skeetHits[playerId] = {
      reactionMs: fairReactionMs,
      lockOrder
    };

    if (!this.state.skeetFirstBlood) {
      this.state.skeetFirstBlood = {
        playerId: pl.id,
        name: pl.name,
        reactionMs: fairReactionMs,
        shatteredAt: now,
        afterimageEndsAt: now + 600
      };

      this.emitRoomFx({
        fx: "SKEET_FIRST_BLOOD",
        playerId: pl.id,
        playerName: pl.name,
        targetId: target.id,
        reactionMs: fairReactionMs,
        lockOrder
      });

      clearTimeout(this.skeetAfterimageTimeout);
      const allObjectorsHit =
        Object.keys(this.state.skeetHits).length >= this.state.objectors.length;
      this.skeetAfterimageTimeout = setTimeout(
        () => {
          if (this.state.phase === "SKEET_SHOOT") this.evaluateSkeetResults();
        },
        allObjectorsHit ? 520 : 660
      );
    } else {
      this.emitRoomFx({
        fx: "SKEET_AFTERIMAGE_HIT",
        playerId: pl.id,
        playerName: pl.name,
        targetId: target.id,
        reactionMs: fairReactionMs,
        lockOrder
      });

      const allObjectorsHit =
        Object.keys(this.state.skeetHits).length >= this.state.objectors.length;
      if (allObjectorsHit) {
        clearTimeout(this.skeetAfterimageTimeout);
        this.skeetAfterimageTimeout = setTimeout(() => {
          if (this.state.phase === "SKEET_SHOOT") this.evaluateSkeetResults();
        }, 380);
      }
    }

    this.broadcastState();
    this.renderArena();
  },

  evaluateSkeetResults() {
    if (this.state.phase !== "SKEET_SHOOT") return;
    clearTimeout(this.skeetAfterimageTimeout);
    this.clearBotTimers();
    if (this.timerInterval) clearInterval(this.timerInterval);

    const card = this.getCurrentCard();
    const turnPlayer = this.getCurrentTurnPlayer();
    const hadBounty = turnPlayer.streak >= 3;
    const hadDoubleStakes = this.state.activeDoubleStakes;
    turnPlayer.streak = 0;

    const evaluated = this.state.objectors.map((obj) => {
      const hit = this.state.skeetHits[obj.playerId];
      const decoyCount = this.state.skeetDecoyPenalties[obj.playerId] || 0;
      const reactionMs = hit ? hit.reactionMs : 4500;
      const shootSpeedRatio = hit ? Math.max(0, Math.min(1, 1 - reactionMs / 4500)) : 0;
      const pl = this.state.players.find((p) => p.id === obj.playerId);

      return {
        player: pl,
        playerId: obj.playerId,
        name: obj.name,
        raw: hit
          ? `🎯 ยิงถูก (${card.displaySection})`
          : decoyCount > 0
          ? `💥 ยิงแฉลบเป้าหลอก x${decoyCount}`
          : "",
        elapsedMs: reactionMs,
        speedRatio: shootSpeedRatio,
        objSpeedRatio: obj.objSpeedRatio || 0,
        sec: Number((reactionMs / 1000).toFixed(2)),
        isCorrect: Boolean(hit),
        decoyCount
      };
    });

    // เรียงผู้ชนะจากค่า reactionMs ที่น้อยที่สุด (Lag-Fair Ranking!)
    const winners = evaluated
      .filter((e) => e.isCorrect)
      .sort((a, b) => a.elapsedMs - b.elapsedMs);

    const deltas = [];
    const floatItems = [];

    if (winners.length > 0) {
      SoundFX.correct();
      winners.forEach((w, idx) => {
        const pl = w.player;
        if (!pl) return;
        const isFirst = idx === 0;
        const pts = ScoreCalc.showdownPoints(
          w.objSpeedRatio,
          w.speedRatio,
          isFirst,
          isFirst && hadBounty,
          isFirst && hadDoubleStakes
        );
        pl.score += pts;
        this.trackFastestTime(pl, w.sec);
        floatItems.push({ playerId: pl.id, pts: +pts });

        const decoyNote = w.decoyCount > 0 ? ` (หักแฉลบ -${w.decoyCount * 30} แล้ว)` : "";

        if (isFirst) {
          pl.steals += 1;
          if (hadBounty) {
            this.emitRoomFx({
              fx: "BEZIER",
              fromId: turnPlayer.id,
              toId: pl.id,
              palette: "bounty"
            });
          }
          deltas.push({
            name: pl.name,
            pts: +pts,
            note: `🎯 First Blood ${w.sec.toFixed(2)}s${hadBounty ? " + ค่าหัว 🔥!" : ""}${decoyNote}`
          });
        } else {
          pl.assists += 1;
          deltas.push({
            name: pl.name,
            pts: +pts,
            note: `⚡ ยิงเงาทองทัน ${w.sec.toFixed(2)}s${decoyNote}`
          });
        }
      });
    } else {
      SoundFX.failTrombone();
      this.recordMissedCard(card);
    }

    evaluated
      .filter((e) => !e.isCorrect)
      .forEach((loser) => {
        const pl = loser.player;
        if (!pl) return;
        if (loser.decoyCount > 0) {
          // หัก -30 ไปแล้วสดๆ ตอนยิงโดนเป้าหลอก แสดงสรุปในรายการคะแนนรอบนี้
          deltas.push({
            name: pl.name,
            pts: -30 * loser.decoyCount,
            note: `💥 ยิงโดนเป้าหลอก (${loser.decoyCount} นัด)`
          });
        } else {
          // กดคัดค้านแล้วปล่อยเป้าตกพื้นโดยไม่ลั่นไกโดนเป้าถูกเลย หัก -30
          pl.score -= 30;
          pl.falseObjections += 1;
          deltas.push({ name: pl.name, pts: -30, note: "💨 ปล่อยเป้าตกพื้น!" });
          floatItems.push({ playerId: pl.id, pts: -30 });
        }
      });

    if (floatItems.length > 0) {
      this.emitRoomFx({ fx: "FLOAT_DELTAS", items: floatItems });
    }

    const photoFinish = this.buildPhotoFinishData(evaluated, 4500);

    const headline =
      winners.length > 0
        ? `🎯 ${winners[0].name} ส่องเป้าแตกกลางอากาศ! First Blood ใน ${winners[0].sec.toFixed(2)} วินาที!`
        : `💨 เป้าบินตกพื้นหมด! ไม่มีผู้คัดค้านคนใดยิงถูกเป้า ${card.displaySection}!`;

    this.enterVerdictPhase({
      type: winners.length > 0 ? "steal" : "hysteria",
      stampText: winners.length > 0 ? "พิพากษากลับ!" : "ศาลสั่งเพิกถอน!",
      stampClass: "stamp-overturned",
      headline,
      subtext: `คำตอบเดิมของ ${turnPlayer.name} (${formatUserTypedSection(this.state.submittedAnswer)}) ผิด • เป้าจริงคือ ${card.displaySection}`,
      deltas,
      photoFinish
    });
  },

  getSkeetDiscCenter(targetId) {
    const arena = document.getElementById("skeetArenaOverlay");
    const el = document.getElementById(`skeet-target-${targetId}`);
    if (el && arena) {
      const r = el.getBoundingClientRect();
      const ar = arena.getBoundingClientRect();
      const cx = r.left + r.width * 0.5;
      const cy = r.top + r.height * 0.5;
      const pctX = ar.width > 0 ? ((cx - ar.left) / ar.width) * 100 : 50;
      const pctY = ar.height > 0 ? ((ar.bottom - cy) / ar.height) * 100 : 50;
      return { screenX: cx, screenY: cy, pctX, pctY };
    }
    return {
      screenX: window.innerWidth * 0.6,
      screenY: window.innerHeight * 0.5,
      pctX: 50,
      pctY: 50
    };
  },

  spawnSkeetMidairCallout(pctX, pctY, text, kind = "hit") {
    const layer = document.getElementById("skeetCalloutsLayer");
    if (!layer) return;
    const tag = document.createElement("div");
    tag.className = `skeet-midair-callout ${kind}`;
    tag.style.left = `${Math.max(14, Math.min(86, pctX))}%`;
    tag.style.bottom = `${Math.max(14, Math.min(84, pctY))}%`;
    tag.textContent = text;
    layer.appendChild(tag);
    setTimeout(() => tag.remove(), 1550);
  },

  syncSkeetOverlayDOM() {
    const overlay = document.getElementById("skeetArenaOverlay");
    if (!overlay) return;
    const s = this.state;

    if (s.phase !== "SKEET_SHOOT" || !s.skeetTargets || s.skeetTargets.length === 0) {
      this.stopSkeetLoop();
      return;
    }

    const card = this.getCurrentCard();
    overlay.classList.add("open");
    document.getElementById("skeetPromptTitle").textContent = `🃏 "${card.title}" (${card.law})`;

    const roundKey = `${s.cardIndex}_${s.skeetTargets[0].startAt}`;
    const layer = document.getElementById("skeetTargetsLayer");
    if (this.renderedSkeetRoundKey !== roundKey) {
      this.renderedSkeetRoundKey = roundKey;
      document.getElementById("skeetCalloutsLayer").innerHTML = "";
      layer.innerHTML = s.skeetTargets
        .map(
          (t) => `
          <div
            id="skeet-target-${t.id}"
            class="skeet-disc"
            style="left:${t.startX}%; bottom:-18%;"
            onpointerdown="event.preventDefault(); App.shootSkeetTarget(${t.id});"
          >
            <span class="skeet-disc-emblem">⚖️ มาตรา</span>
            <span class="skeet-disc-label">${this.escapeHtml(t.label)}</span>
          </div>
        `
        )
        .join("");
    }

    // Sync ricochet/afterimage classes immediately
    s.skeetTargets.forEach((t) => {
      const el = document.getElementById(`skeet-target-${t.id}`);
      if (!el) return;
      el.classList.toggle("ricochet-steel", Boolean(t.ricocheted));
    });

    this.ensureSkeetLoop();
  },

  ensureSkeetLoop() {
    if (this.skeetRafId) return;
    const step = () => {
      const s = this.state;
      const overlay = document.getElementById("skeetArenaOverlay");
      if (!overlay || s.phase !== "SKEET_SHOOT") {
        this.stopSkeetLoop();
        return;
      }

      const nowSrv = this.serverNow();
      const amObjector = s.objectors.some((o) => o.playerId === this.myPlayerId);
      const alreadyHit = Boolean(s.skeetHits && s.skeetHits[this.myPlayerId]);
      const jammedUntil = Math.max(
        this.myJammedUntilServer || 0,
        (s.skeetJammedUntil && s.skeetJammedUntil[this.myPlayerId]) || 0
      );
      const jamRemMs = Math.max(0, jammedUntil - nowSrv);
      const isJammed = jamRemMs > 0;

      overlay.classList.toggle("shooter-active", amObjector && !alreadyHit && !isJammed);
      overlay.classList.toggle("weapon-jammed", amObjector && !alreadyHit && isJammed);

      const pill = document.getElementById("skeetWeaponStatus");
      if (pill) {
        if (!amObjector) {
          pill.className = "skeet-weapon-pill spectator";
          pill.textContent = "👀 โหมดผู้ชม (เฉพาะผู้กดคัดค้านมีสิทธิ์ยิง)";
        } else if (alreadyHit) {
          pill.className = "skeet-weapon-pill ready";
          pill.textContent = "🎯 คุณยิงเข้าเป้าสำเร็จแล้ว!";
        } else if (isJammed) {
          pill.className = "skeet-weapon-pill jammed";
          pill.textContent = `❌ ปืนขัดลำกล้อง! รีโหลด ${(jamRemMs / 1000).toFixed(1)}s`;
        } else {
          pill.className = "skeet-weapon-pill ready";
          pill.textContent = "🔫 กระสุนพร้อม! คลิกยิงมาตราที่ถูก!";
        }
      }

      const remPhaseMs = Math.max(0, s.phaseEndsAt - Date.now());
      const timerTxt = document.getElementById("skeetTimerText");
      if (timerTxt) timerTxt.textContent = `${Math.min(4.5, remPhaseMs / 1000).toFixed(1)}s`;

      const fb = s.skeetFirstBlood;
      (s.skeetTargets || []).forEach((t) => {
        const el = document.getElementById(`skeet-target-${t.id}`);
        if (!el) return;

        const elapsed = nowSrv - t.startAt;
        const progress = elapsed / t.duration;

        if (progress < 0 || progress > 1.06) {
          el.style.opacity = "0";
          el.style.pointerEvents = "none";
          return;
        }

        // สมการพาราโบลาซิงก์ตามเวลา serverNow()
        const xPercent = t.startX + t.vx * (elapsed / 1000);
        const yPercent = 4 * t.peakY * progress * (1 - progress);

        el.style.opacity = "";
        el.style.pointerEvents = amObjector && !alreadyHit ? "auto" : "none";
        el.style.left = `${xPercent}%`;
        el.style.bottom = `${yPercent}%`;

        if (t.isCorrect && fb) {
          if (nowSrv <= fb.afterimageEndsAt) {
            el.classList.add("golden-afterimage");
            el.classList.remove("shattered-gone");
          } else {
            el.classList.add("shattered-gone");
          }
        } else {
          el.classList.remove("golden-afterimage", "shattered-gone");
        }
      });

      this.skeetRafId = requestAnimationFrame(step);
    };
    this.skeetRafId = requestAnimationFrame(step);
  },

  stopSkeetLoop() {
    if (this.skeetRafId) {
      cancelAnimationFrame(this.skeetRafId);
      this.skeetRafId = null;
    }
    this.renderedSkeetRoundKey = "";
    const overlay = document.getElementById("skeetArenaOverlay");
    if (overlay) {
      overlay.classList.remove("open", "shooter-active", "weapon-jammed");
    }
  },

  buildPhotoFinishData(evaluatedList, maxMs) {
    if (!evaluatedList || evaluatedList.length === 0) return null;
    const sorted = [...evaluatedList].sort((a, b) => {
      if (a.isCorrect !== b.isCorrect) return a.isCorrect ? -1 : 1;
      return a.elapsedMs - b.elapsedMs;
    });

    const correctOnes = sorted.filter((x) => x.isCorrect);
    let diffBanner = "";
    if (correctOnes.length >= 2) {
      const diffSec = ((correctOnes[1].elapsedMs - correctOnes[0].elapsedMs) / 1000).toFixed(2);
      diffBanner = `🏁 Photo-Finish: 🥇 ${correctOnes[0].name || correctOnes[0].player.name} (${correctOnes[0].sec.toFixed(2)}s) — เฉือนอันดับ 2 ไปเพียง ${diffSec} วินาที!`;
    } else if (correctOnes.length === 1) {
      diffBanner = `🏁 เวลาส่งคำตอบ: 🥇 ${correctOnes[0].name || correctOnes[0].player.name} ล็อกคำตอบแม่นยำใน ${correctOnes[0].sec.toFixed(2)} วินาที!`;
    } else {
      diffBanner = `🏁 บันทึกความไวในการส่งคำตอบ (ไม่มีผู้ตอบถูก):`;
    }

    const rows = sorted.slice(0, 4).map((item, idx) => {
      const nm = item.name || item.player?.name || "";
      const pct = Math.max(12, Math.min(100, Math.round((1 - item.elapsedMs / maxMs) * 85 + 15)));
      return {
        name: nm,
        typed: item.raw || "หมดเวลา",
        secText: item.raw ? `${item.sec.toFixed(2)}s` : "—",
        pct,
        barClass: item.isCorrect ? (idx === 0 ? "win" : "ok") : "bad",
        icon: item.isCorrect ? (idx === 0 ? "🥇" : "🥈") : "❌"
      };
    });

    return { diffBanner, rows };
  },

  /* ========================================================================
     GOLDEN CARD ("ไพ่ทองศึกชิงมาตรา")
     ======================================================================== */
  hostHandleGoldenSubmit(playerId, rawAnswer) {
    if (this.state.phase !== "GOLDEN_RUSH") return;
    if (this.state.goldenAnswers[playerId]) return;

    const now = Date.now();
    const elapsedMs = Math.max(0, Math.min(this.state.phaseDurationMs, now - this.state.phaseStartedAt));
    const speedRatio = Math.max(0, 1 - elapsedMs / this.state.phaseDurationMs);
    const lockOrder = Object.keys(this.state.goldenAnswers).length + 1;

    this.state.goldenAnswers[playerId] = {
      raw: String(rawAnswer || "").trim(),
      submittedAt: now,
      elapsedMs,
      speedRatio,
      lockOrder
    };

    SoundFX.metallicLatch(lockOrder);
    this.broadcastFromHost({ type: "LOCKED_IN", playerId, lockOrder });

    const allDone = this.state.players.every((p) => Boolean(this.state.goldenAnswers[p.id]));
    if (allDone) {
      if (this.timerInterval) clearInterval(this.timerInterval);
      this.evaluateGoldenResults();
    } else {
      this.broadcastState();
      this.renderArena();
    }
  },

  evaluateGoldenResults() {
    this.clearBotTimers();
    const card = this.getCurrentCard();
    const targetNorm = normalizeSectionAnswer(card.answer);

    const entries = this.state.players
      .filter((p) => Boolean(this.state.goldenAnswers[p.id]))
      .map((p) => {
        const sub = this.state.goldenAnswers[p.id];
        const sec = Number((sub.elapsedMs / 1000).toFixed(2));
        const isCorrect = normalizeSectionAnswer(sub.raw) === targetNorm;
        return {
          player: p,
          name: p.name,
          raw: sub.raw,
          submittedAt: sub.submittedAt,
          elapsedMs: sub.elapsedMs,
          speedRatio: sub.speedRatio,
          sec,
          isCorrect
        };
      });

    const winners = entries
      .filter((e) => e.isCorrect)
      .sort((a, b) => a.submittedAt - b.submittedAt);

    const deltas = [];
    const floatItems = [];
    if (winners.length > 0) {
      SoundFX.correct();
      winners.forEach((w, i) => {
        const pts = ScoreCalc.goldenPoints(w.speedRatio, i === 0);
        w.player.score += pts;
        this.trackFastestTime(w.player, w.sec);
        deltas.push({
          name: w.player.name,
          pts: +pts,
          note: i === 0 ? `🏆 ไวสุด ${w.sec.toFixed(2)}s (x2)!` : `✨ ตอบถูก ${w.sec.toFixed(2)}s`
        });
        floatItems.push({ playerId: w.player.id, pts: +pts });
      });
      this.emitRoomFx({ fx: "FLOAT_DELTAS", items: floatItems });
    } else {
      SoundFX.failTrombone();
      this.recordMissedCard(card);
    }

    const photoFinish = this.buildPhotoFinishData(entries, 12000);

    this.enterVerdictPhase({
      type: winners.length > 0 ? "steal" : "bluff",
      stampText: winners.length > 0 ? "คำตอบชอบด้วยกฎหมาย" : "ศาลสั่งเพิกถอน!",
      stampClass: winners.length > 0 ? "stamp-valid" : "stamp-overturned",
      headline:
        winners.length > 0
          ? `✨ ${winners[0].player.name} คว้าไพ่ทองใน ${winners[0].sec.toFixed(2)} วินาที!`
          : `✨ ไพ่ทองศึกชิงมาตราไม่มีผู้ใดตอบถูก!`,
      subtext: `เฉลยไพ่ทอง: ${card.displaySection} — ${card.title}`,
      deltas,
      photoFinish
    });
  },

  enterVerdictPhase(verdictObj) {
    this.stopSkeetLoop();
    this.state.phase = "VERDICT";
    this.state.verdict = verdictObj;
    this.state.phaseDurationMs = 0;
    this.state.phaseEndsAt = 0;

    this.broadcastState();
    this.renderArena(true);

    this.scheduleAutoAdvanceIfNeeded();
  },

  scheduleAutoAdvanceIfNeeded() {
    clearTimeout(this._autoAdvanceTimeout);
    if (this.isHost && this.state.autoAdvance && this.state.phase === "VERDICT") {
      this._autoAdvanceTimeout = setTimeout(() => {
        if (this.state.phase === "VERDICT" && this.state.autoAdvance) {
          this.nextCard();
        }
      }, 5000);
    }
  },

  nextCard() {
    if (!this.isHost || this.state.phase !== "VERDICT") return;
    if (!this.state.isGoldenCard) {
      this.state.turnIndex = (this.state.turnIndex + 1) % this.state.players.length;
    }
    this.state.cardIndex += 1;
    this.beginCardRound();
  },

  recordMissedCard(card) {
    if (!card) return;
    if (!this.hostMissedCards.some((c) => c.no === card.no)) {
      this.hostMissedCards.push(card);
    }
  },

  finishMatch() {
    clearTimeout(this.skeetAfterimageTimeout);
    clearTimeout(this._autoAdvanceTimeout);
    this.stopSkeetLoop();
    this.hideYourTurnAlerts();
    this.clearBotTimers();
    if (this.timerInterval) clearInterval(this.timerInterval);
    this.state.phase = "SUMMARY";
    this.state.missedCards = this.hostMissedCards;
    SoundFX.goldenFanfare();
    this.broadcastState();
    this.switchView("viewSummary");
    this.renderSummaryView();
  },

  /* ========================================================================
     SMART BOTS (พร้อมจำลองจังหวะรัวแป้นพิมพ์และโหมด FLASH RUSH)
     ======================================================================== */
  clearBotTimers() {
    this.botTimeouts.forEach((t) => clearTimeout(t));
    this.botTimeouts = [];
  },

  generatePlausibleWrongAnswer(card) {
    const ans = card.answer;
    if (/^1\(\d+\)$/.test(ans)) {
      const candidates = ["1(4)", "1(7)", "1(8)", "1(9)", "1(10)", "1(13)", "1(14)", "1(15)", "1(17)"].filter(
        (x) => x !== ans
      );
      return candidates[Math.floor(Math.random() * candidates.length)];
    }
    const slashMatch = ans.match(/^(\d+)\/(\d+)$/);
    if (slashMatch) {
      const base = slashMatch[1];
      const sub = parseInt(slashMatch[2], 10);
      const nextSub = sub > 1 && Math.random() < 0.5 ? sub - 1 : sub + 1;
      return `${base}/${nextSub}`;
    }
    const suffixMatch = ans.match(/^(\d+)(ทวิ|ตรี|จัตวา)$/);
    if (suffixMatch) {
      const base = suffixMatch[1];
      const suf = suffixMatch[2];
      return Math.random() < 0.65 ? base : `${base}${suf === "ทวิ" ? "ตรี" : "ทวิ"}`;
    }
    const num = parseInt(ans, 10);
    if (!isNaN(num)) {
      const offsets = [-2, -1, 1, 2];
      const delta = offsets[Math.floor(Math.random() * offsets.length)];
      return String(Math.max(1, num + delta));
    }
    return "59";
  },

  scheduleBotTypingPulses(botId, totalDelayMs) {
    const pulses = [0.35, 0.55, 0.75, 0.88];
    pulses.forEach((ratio) => {
      const t = setTimeout(() => {
        this.applyLocalTypingPulse(botId);
        this.broadcastFromHost({ type: "TYPING_PULSE", playerId: botId });
      }, totalDelayMs * ratio);
      this.botTimeouts.push(t);
    });
  },

  scheduleBotTurnIfNeeded() {
    const turnPlayer = this.getCurrentTurnPlayer();
    if (!turnPlayer || !turnPlayer.isBot) return;
    const card = this.getCurrentCard();
    const delay = 2200 + Math.random() * 3600;
    const willBeRight = Math.random() < 0.56;
    const t = setTimeout(() => {
      const ans = willBeRight ? card.answer : this.generatePlausibleWrongAnswer(card);
      this.hostHandleTurnSubmit(turnPlayer.id, ans);
    }, delay);
    this.botTimeouts.push(t);
  },

  scheduleBotsForObjection() {
    const card = this.getCurrentCard();
    const turnPlayer = this.getCurrentTurnPlayer();
    const isTurnRight =
      normalizeSectionAnswer(this.state.submittedAnswer) === normalizeSectionAnswer(card.answer);

    this.state.players.forEach((bot) => {
      if (!bot.isBot || bot.id === turnPlayer.id) return;
      // เว้นโอกาส ~30% ที่บอทไม่กล้าค้านเพื่อให้ผู้เล่นได้สัมผัสโหมด Sua Sponte Flash Rush ด้วย!
      const chance = isTurnRight ? 0.17 : 0.55;
      if (Math.random() < chance) {
        const delay = 850 + Math.random() * 3200;
        const t = setTimeout(() => this.hostHandleObjection(bot.id), delay);
        this.botTimeouts.push(t);
      }
    });
  },

  scheduleBotsForSkeetShoot() {
    const targets = this.state.skeetTargets || [];
    const correctTarget = targets.find((t) => t.isCorrect);
    const decoyTargets = targets.filter((t) => !t.isCorrect);
    if (!correctTarget) return;

    this.state.objectors.forEach((obj) => {
      const bot = this.state.players.find((p) => p.id === obj.playerId);
      if (!bot || !bot.isBot) return;

      const hitDecoyFirst = Math.random() < 0.24 && decoyTargets.length > 0;
      if (hitDecoyFirst) {
        const firstReaction = Math.round(780 + Math.random() * 900);
        const decoy = decoyTargets[Math.floor(Math.random() * decoyTargets.length)];
        const t1 = setTimeout(() => {
          this.hostHandleShootSkeet(bot.id, decoy.id, firstReaction);
        }, 400 + firstReaction);
        this.botTimeouts.push(t1);

        // หลังปืนหายขัดลำกล้อง 1.5s บอทพยายามเล็งยิงนัดแก้ตัวถ้าเป้ายังไม่ตกพื้น
        if (Math.random() < 0.72) {
          const secondReaction = firstReaction + 1580 + Math.round(Math.random() * 650);
          if (secondReaction < 4350) {
            const t2 = setTimeout(() => {
              this.hostHandleShootSkeet(bot.id, correctTarget.id, secondReaction);
            }, 400 + secondReaction);
            this.botTimeouts.push(t2);
          }
        }
      } else if (Math.random() < 0.82) {
        const reaction = Math.round(880 + Math.random() * 2150);
        const t = setTimeout(() => {
          this.hostHandleShootSkeet(bot.id, correctTarget.id, reaction);
        }, 400 + reaction);
        this.botTimeouts.push(t);
      }
    });
  },

  scheduleBotsForFlashRush() {
    const card = this.getCurrentCard();
    const turnPlayer = this.getCurrentTurnPlayer();
    this.state.players.forEach((bot) => {
      if (!bot.isBot || bot.id === turnPlayer.id) return;
      if (Math.random() < 0.75) {
        const delay = 1200 + Math.random() * 2300;
        this.scheduleBotTypingPulses(bot.id, delay);
        const accurate = Math.random() < 0.64;
        const t = setTimeout(() => {
          const ans = accurate ? card.answer : this.generatePlausibleWrongAnswer(card);
          this.hostHandleFlashSubmit(bot.id, ans);
        }, delay);
        this.botTimeouts.push(t);
      }
    });
  },

  scheduleBotsForGolden() {
    const card = this.getCurrentCard();
    this.state.players.forEach((bot) => {
      if (!bot.isBot) return;
      const delay = 2500 + Math.random() * 5200;
      this.scheduleBotTypingPulses(bot.id, delay);
      const accurate = Math.random() < 0.68;
      const t = setTimeout(() => {
        const ans = accurate ? card.answer : this.generatePlausibleWrongAnswer(card);
        this.hostHandleGoldenSubmit(bot.id, ans);
      }, delay);
      this.botTimeouts.push(t);
    });
  },

  /* ========================================================================
     UI RENDERING (SLOT-MACHINE SCORE ROLL-UP, 3D CARD SLAM & PERK ICONS)
     ======================================================================== */
  switchView(viewId) {
    document.querySelectorAll(".view-section").forEach((el) => {
      el.classList.toggle("active", el.id === viewId);
    });
    document.getElementById("btnBackLobby").style.display =
      viewId === "viewLobby" ? "none" : "inline-flex";
  },

  backToLobby(keepNames = true) {
    clearTimeout(this.skeetAfterimageTimeout);
    clearTimeout(this._autoAdvanceTimeout);
    this.stopSkeetLoop();
    this.hideYourTurnAlerts();
    this.clearBotTimers();
    if (this.timerInterval) clearInterval(this.timerInterval);
    this.state.phase = "LOBBY";
    document.getElementById("tensionVignette").classList.remove("active", "final-3s");
    document.getElementById("comboCounterOverlay").innerHTML = "";
    if (this.isHost && this.lobbyMode === "online") {
      this.broadcastState();
      this.syncLobbyToClients();
    }
    if (keepNames && this.isHost) this.renderRosterChips();
    this.switchView("viewLobby");
  },

  showSlashBanner(title, subtitle) {
    const overlay = document.getElementById("dramaticOverlay");
    overlay.innerHTML = `
      <div class="slash-banner">
        <div class="slash-title">🔨 ${this.escapeHtml(title)}</div>
        <div class="slash-sub">${this.escapeHtml(subtitle || "")}</div>
      </div>
    `;
    overlay.classList.add("show");
    setTimeout(() => overlay.classList.remove("show"), 860);
  },

  animateSlotScores() {
    this.state.players.forEach((p) => {
      const prev = this.displayedScores[p.id] ?? p.score;
      const target = p.score;
      const el = document.getElementById(`seatScore_${p.id}`);
      if (!el) {
        this.displayedScores[p.id] = target;
        return;
      }
      if (prev === target) {
        el.innerHTML = `${target} <small style="font-size:0.68rem; font-weight:500;">แต้ม</small>`;
        return;
      }

      el.classList.add("rolling");
      const startTime = performance.now();
      const dur = 640;
      const tickRoll = (now) => {
        const t = Math.min(1, (now - startTime) / dur);
        const eased = 1 - Math.pow(1 - t, 3);
        const cur = Math.round(prev + (target - prev) * eased);
        const liveEl = document.getElementById(`seatScore_${p.id}`);
        if (liveEl) {
          liveEl.innerHTML = `${cur} <small style="font-size:0.68rem; font-weight:500;">แต้ม</small>`;
          if (t < 1) {
            requestAnimationFrame(tickRoll);
          } else {
            liveEl.classList.remove("rolling");
          }
        }
      };
      this.displayedScores[p.id] = target;
      requestAnimationFrame(tickRoll);
    });
  },

  updateTimerAndLiveScoreUI(remMs, totalMs) {
    const strip = document.getElementById("timerStrip");
    const badge = document.getElementById("livePotentialBadge");
    if (!totalMs || this.state.phase === "VERDICT" || this.state.phase === "SHUFFLE") {
      strip.style.display = "none";
      return;
    }
    strip.style.display = "block";
    const ratio = Math.max(0, Math.min(1, remMs / totalMs));
    const fill = document.getElementById("timerFillBar");
    fill.style.width = ratio * 100 + "%";
    fill.classList.toggle("urgent", this.state.phase === "OBJECTION" || remMs <= 3000);
    document.getElementById("timerRemainingText").textContent = (remMs / 1000).toFixed(1) + "s";

    let mult = 1;
    if (this.state.activeDoubleStakes) mult *= 2;
    if (this.state.activeCluePenalty) mult *= 0.75;

    if (this.state.phase === "TURN") {
      const livePts = ScoreCalc.turnPoints(ratio, mult);
      badge.style.display = "inline-block";
      badge.textContent = `⚡ +${livePts} แต้ม`;
    } else if (this.state.phase === "OBJECTION") {
      const pressBonus = ScoreCalc.objectionPressBonus(ratio, true);
      badge.style.display = "inline-block";
      badge.textContent = `🔨 โบนัสกดไว +${pressBonus}`;
    } else if (this.state.phase === "SKEET_SHOOT") {
      const maxSteal = ScoreCalc.showdownPoints(1, ratio, true, false, false);
      badge.style.display = "inline-block";
      badge.textContent = `🎯 First Blood ถึง +${maxSteal} แต้ม`;
    } else if (this.state.phase === "FLASH_RUSH") {
      badge.style.display = "inline-block";
      badge.textContent = `⚖️ ชิงแต้มศาลเพิกถอน +80 (ผิดไม่ลบ!)`;
    } else if (this.state.phase === "GOLDEN_RUSH") {
      const goldPts = ScoreCalc.goldenPoints(ratio, true);
      badge.style.display = "inline-block";
      badge.textContent = `✨ ไพ่ทอง +${goldPts} แต้ม`;
    } else {
      badge.style.display = "none";
    }
  },

  renderArena(triggerVerdictSlam = false) {
    const s = this.state;
    const card = this.getCurrentCard();
    const turnPlayer = this.getCurrentTurnPlayer();
    const me = s.players.find((p) => p.id === this.myPlayerId);

    document.getElementById("arenaDeckBadge").textContent = s.deckBadge;
    document.getElementById("arenaDeckTitle").textContent = s.deckTitle;
    document.getElementById("viewerIdentityBadge").textContent = me ? `🪑 ที่นั่งคุณ: ${me.name}` : "";
    this.renderCardSyncStatusBadge(true);
    const totalCards = Math.max(1, s.totalCards || (this.hostDeckCards ? this.hostDeckCards.length : 1));
    const curNum = Math.min(s.cardIndex + 1, totalCards);
    document.getElementById("cardCounterText").textContent = `ไพ่ใบที่ ${curNum} / ${totalCards}`;
    document.getElementById("cardProgressBar").style.width =
      ((curNum / totalCards) * 100).toFixed(1) + "%";

    // Render Vertical Player Queue + Iron Lock Stamps + 3 Tactical Perk Icons on Own Row
    const bench = document.getElementById("playersBench");
    bench.innerHTML = s.players
      .map((p, idx) => {
        const isCurrentTurn = !s.isGoldenCard && idx === s.turnIndex && s.phase !== "SHUFFLE";
        const isOnFire = p.streak >= 3;
        const objInfo = s.objectors.find((o) => o.playerId === p.id);
        const isMe = p.id === this.myPlayerId;
        const shownScore = this.displayedScores[p.id] ?? p.score;

        const lockSub =
          s.phase === "SKEET_SHOOT"
            ? s.skeetHits && s.skeetHits[p.id]
            : s.phase === "FLASH_RUSH"
            ? s.flashAnswers[p.id]
            : s.phase === "GOLDEN_RUSH"
            ? s.goldenAnswers[p.id]
            : null;

        let perksHtml = "";
        if (isMe && p.perks) {
          const canActInTurn = s.phase === "TURN" && isCurrentTurn;
          const within4s = canActInTurn && Date.now() - s.phaseStartedAt <= 4000;
          perksHtml = `
            <div class="tactical-perks-row" title="การ์ดอำนาจศาลประจำตัว (ใช้ได้คนละ 1 ครั้งต่อแมตช์)">
              <button
                id="perkBtnPassCase"
                type="button"
                class="perk-btn ${p.perks.passCase ? "" : "used"}"
                ${p.perks.passCase && within4s ? "" : "disabled"}
                onclick="App.useMyPerk('passCase')"
                title="โยนสำนวน: กดใน 4 วิแรกของคิวตัวเอง เพื่อโยนไพ่ให้คนที่คะแนนอันดับ 1 ตอบแทน!"
              >📜 โยน</button>
              <button
                type="button"
                class="perk-btn ${p.perks.doubleStakes ? "" : "used"}"
                ${p.perks.doubleStakes && canActInTurn ? "" : "disabled"}
                onclick="App.useMyPerk('doubleStakes')"
                title="เดิมพันสองเท่า: ตอบถูกในคิวนี้คะแนนความเร็ว x2!"
              >⚡ x2</button>
              <button
                type="button"
                class="perk-btn ${p.perks.rangeClue ? "" : "used"}"
                ${p.perks.rangeClue && canActInTurn ? "" : "disabled"}
                onclick="App.useMyPerk('rangeClue')"
                title="ส่องหมวดตัวบท: ดูคำใบ้ช่วงเลขมาตรา (คะแนนรอบนี้ลด 25%)"
              >🔍 ใบ้</button>
            </div>
          `;
        }

        return `
        <div class="seat-card ${isCurrentTurn ? "active-turn" : ""} ${isCurrentTurn && isMe ? "my-active-seat" : ""} ${isOnFire ? "on-fire" : ""}" data-seat-id="${p.id}">
          <div class="seat-top">
            <span class="seat-order-badge">คิว ${idx + 1}${isMe ? " • คุณ" : ""}</span>
            <span id="seatScore_${p.id}" class="seat-score">${shownScore} <small style="font-size:0.68rem; font-weight:500;">แต้ม</small></span>
          </div>
          <div class="seat-name-row">
            <span>${isOnFire ? "🔥" : isCurrentTurn ? "🎙️" : "⚖️"}</span>
            <span>${this.escapeHtml(p.name)}</span>
          </div>
          ${
            isCurrentTurn || isOnFire || objInfo || lockSub
              ? `<div class="seat-badges">
                  ${
                    isCurrentTurn
                      ? isMe
                        ? `<span class="turn-pill mine-blink">👉 ถึงตาคุณแล้ว!</span>`
                        : `<span class="turn-pill">กำลังจั่วไพ่ตอบ</span>`
                      : ""
                  }
                  ${isOnFire ? `<span class="bounty-pill">🔥 ค่าหัว +80 (${p.streak} ติด)</span>` : ""}
                  ${objInfo && !lockSub ? `<span class="objected-pill">🔨 คัดค้าน (${(objInfo.objElapsedMs / 1000).toFixed(2)}s)</span>` : ""}
                  ${lockSub ? `<span class="iron-lock-stamp">ล็อกคำตอบ #${lockSub.lockOrder} ⚡</span>` : ""}
                 </div>`
              : ""
          }
          ${perksHtml}
        </div>
      `;
      })
      .join("");

    // Slot Machine Score Roll-up
    this.animateSlotScores();

    // 2.3 Render 3D Playing Card + Verdict Slam + Shockwave Ring + Rubber Stamp
    const cardInner = document.getElementById("card3dInner");
    const cardFront = document.getElementById("cardFaceFront");
    const shockwave = document.getElementById("cardShockwaveRing");
    const stamp = document.getElementById("verdictRubberStamp");

    if (s.phase === "SHUFFLE") {
      cardInner.classList.remove("flipped", "verdict-slam");
      stamp.className = "verdict-rubber-stamp";
    } else {
      cardInner.classList.add("flipped");
      cardFront.classList.toggle("golden-card", s.isGoldenCard);

      const rankText = s.phase === "VERDICT" ? `ม.${card.answer}` : s.isGoldenCard ? "★" : `#${curNum}`;
      const suitIcon = s.isGoldenCard ? "👑" : "⚖️";
      document.getElementById("cornerRankTL").textContent = rankText;
      document.getElementById("cornerRankBR").textContent = rankText;
      document.getElementById("cornerSuitTL").textContent = suitIcon;
      document.getElementById("cornerSuitBR").textContent = suitIcon;

      document.getElementById("cardLawTag").textContent = s.isGoldenCard
        ? "✨ ไพ่ทอง • ศึกชิงมาตรา (x2)"
        : card.law;
      document.getElementById("cardSectionTitle").textContent = card.title;

      const subEl = document.getElementById("cardSectionSubtitle");
      if (card.subtitle) {
        subEl.style.display = "inline-block";
        subEl.textContent = card.subtitle;
      } else {
        subEl.style.display = "none";
      }

      document.getElementById("cardBottomCaption").textContent =
        s.phase === "VERDICT" ? `เฉลย: ${card.displaySection}` : "ทายเลขมาตรากฎหมาย";

      if (s.phase === "VERDICT" && s.verdict) {
        stamp.textContent = `[ ${s.verdict.stampText || "คำตอบชอบด้วยกฎหมาย"} ]`;
        stamp.className = `verdict-rubber-stamp ${s.verdict.stampClass || "stamp-valid"} stamped`;

        if (triggerVerdictSlam) {
          SoundFX.rubberStamp();
          cardInner.classList.remove("verdict-slam");
          shockwave.classList.remove("boom");
          void cardInner.offsetWidth;
          cardInner.classList.add("verdict-slam");
          shockwave.classList.add("boom");
        }
      } else {
        cardInner.classList.remove("verdict-slam");
        shockwave.classList.remove("boom");
        stamp.className = "verdict-rubber-stamp";
      }
    }

    const phaseLabel = document.getElementById("phaseLabelText");
    const isMyActiveTurn = s.phase === "TURN" && turnPlayer && turnPlayer.id === this.myPlayerId;
    if (s.phase === "TURN") {
      phaseLabel.textContent = isMyActiveTurn
        ? `🚨 ถึงตาคุณแล้ว!!`
        : `⏳ รอคิว: "${turnPlayer.name}"`;
    } else if (s.phase === "OBJECTION") phaseLabel.textContent = `🚨 เปิดให้กด "คัดค้าน!!" (5.0s)`;
    else if (s.phase === "SKEET_SHOOT") phaseLabel.textContent = `🎯 ดวลยิงเป้าบิน 5 มาตรา! (4.5s)`;
    else if (s.phase === "FLASH_RUSH") phaseLabel.textContent = `⚖️ ศาลสั่งเพิกถอนเอง! FLASH RUSH (4.0s)`;
    else if (s.phase === "GOLDEN_RUSH") phaseLabel.textContent = `✨ ไพ่ทอง! ชิงพิมพ์แข่งกันทุกคน!`;

    if (s.phase === "VERDICT" || s.phase === "SHUFFLE") {
      document.getElementById("timerStrip").style.display = "none";
    }

    this.syncYourTurnAlerts(isMyActiveTurn, turnPlayer, card);
    this.syncSkeetOverlayDOM();
    this.renderActionBox(card, turnPlayer);
  },

  syncYourTurnAlerts(isMyActiveTurn) {
    const spotlight = document.getElementById("yourTurnSpotlight");
    const tableSection = document.getElementById("arenaTableSection");
    const tableBanner = document.getElementById("yourTurnTableBanner");
    const cardWrapper = document.getElementById("playingCardWrapper");

    const active = Boolean(isMyActiveTurn);
    if (spotlight) spotlight.classList.toggle("active", active);
    if (tableSection) tableSection.classList.toggle("has-my-turn-banner", active);
    if (tableBanner) tableBanner.classList.toggle("active", active);
    if (cardWrapper) cardWrapper.classList.toggle("my-turn-card-halo", active);

    if (!active) {
      if (spotlight) spotlight.classList.remove("edge-burst");
      if (tableBanner) tableBanner.classList.remove("pop-in");
      return;
    }

    const s = this.state;
    const turnKey = `${s.cardIndex}_${s.turnIndex}_${s.phaseStartedAt}`;
    if (this.lastAlertedMyTurnKey === turnKey) return;
    this.lastAlertedMyTurnKey = turnKey;

    SoundFX.yourTurnAlert();

    // กระพริบขอบจอ 4 ด้าน + เด้งแถบด้านบนโต๊ะโดย "ไม่บังหน้าไพ่คำถาม" แม้แต่วินาทีเดียว!
    if (spotlight) {
      spotlight.classList.remove("edge-burst");
      void spotlight.offsetWidth;
      spotlight.classList.add("edge-burst");
    }
    if (tableBanner) {
      tableBanner.classList.remove("pop-in");
      void tableBanner.offsetWidth;
      tableBanner.classList.add("pop-in");
    }
  },

  hideYourTurnAlerts() {
    this.lastAlertedMyTurnKey = "";
    document.getElementById("yourTurnSpotlight")?.classList.remove("active", "edge-burst");
    document.getElementById("arenaTableSection")?.classList.remove("has-my-turn-banner");
    document.getElementById("yourTurnTableBanner")?.classList.remove("active", "pop-in");
    document.getElementById("playingCardWrapper")?.classList.remove("my-turn-card-halo");
  },

  renderActionBox(card, turnPlayer) {
    const box = document.getElementById("actionBox");
    const s = this.state;
    const isMyActiveTurn = s.phase === "TURN" && turnPlayer && turnPlayer.id === this.myPlayerId;
    box.classList.toggle("my-turn-console", Boolean(isMyActiveTurn));

    if (s.phase === "SHUFFLE") {
      box.innerHTML = `
        <div style="padding:18px; color:var(--gold-300); font-size:1.25rem; font-weight:700;">
          🎲 กำลังสับสำรับไพ่ & สุ่มลำดับคิวผู้เล่นขึ้นบัลลังก์...
        </div>
      `;
      return;
    }

    if (s.phase === "TURN") {
      const isMyTurn = turnPlayer.id === this.myPlayerId;
      if (isMyTurn) {
        const clueBanner = s.activeCluePenalty
          ? `<div style="font-size:0.82rem; color:#fde047; background:rgba(212,175,55,0.16); border:1px solid rgba(250,204,21,0.45); border-radius:8px; padding:4px 10px; margin:4px auto 0; display:inline-block;">${this.escapeHtml(this.computeRangeClueText(card))}</div>`
          : "";
        const doubleBanner = s.activeDoubleStakes
          ? `<span style="color:#fde047; font-weight:800; margin-left:6px;">⚡ เดิมพันแต้ม x2 ทำงาน!</span>`
          : "";

        box.innerHTML = `
          <div class="my-turn-inline-banner">
            <span>🚨 ถึงตาคุณแล้ว!! พิมพ์เลขมาตราเลย! 🚨</span>
          </div>
          <div style="font-size:1.02rem; color:var(--gold-300); font-weight:700;">
            ไพ่คำถาม: <u style="color:#fff">"${this.escapeHtml(card.title)}"</u>${doubleBanner}
          </div>
          ${clueBanner}
          <div style="font-size:0.77rem; color:var(--text-muted); margin-top:2px;">
            ยิ่งกดส่งเร็ว คะแนนยิ่งสูงตามเสี้ยววินาที • กดสิทธิ์ <b>📜 โยน</b> ใต้ชื่อคุณได้ใน 4 วิแรก!
          </div>
          <form onsubmit="event.preventDefault(); App.submitMyTurnAnswer();">
            <div class="answer-input-row">
              <input
                id="turnAnswerInput"
                class="section-number-input my-turn-input-glow"
                type="text"
                autocomplete="off"
                oninput="App.notifyMyTyping()"
                placeholder="พิมพ์เลขมาตราที่นี่!"
              />
              <button class="btn btn-gold" type="submit" style="padding:12px 22px; font-size:1.05rem;">
                ส่งด่วน ↵
              </button>
            </div>
            <div class="quick-tokens">
              <button type="button" class="token-btn" onclick="App.insertQuickToken('turnAnswerInput','1()')">ลัด: 1( )</button>
              <button type="button" class="token-btn" onclick="App.insertQuickToken('turnAnswerInput','()')">( )</button>
              <button type="button" class="token-btn" onclick="App.insertQuickToken('turnAnswerInput','/')">/</button>
              <button type="button" class="token-btn" onclick="App.insertQuickToken('turnAnswerInput','ทวิ')">ทวิ</button>
              <button type="button" class="token-btn" onclick="App.insertQuickToken('turnAnswerInput','ตรี')">ตรี</button>
              <button type="button" class="token-btn" onclick="App.insertQuickToken('turnAnswerInput','จัตวา')">จัตวา</button>
            </div>
          </form>
        `;
        setTimeout(() => document.getElementById("turnAnswerInput")?.focus(), 25);
      } else {
        box.innerHTML = `
          <div style="padding:12px;">
            <div class="other-turn-waiting-badge">
              👀 ยังไม่ใช่ตาคุณ • รอเพื่อนตอบ
            </div>
            <div style="font-size:1.18rem; font-weight:700; color:#cbd5e1; margin-bottom:6px;">
              ⏳ ตอนนี้เป็นตาของ <span style="color:var(--gold-300)">"${this.escapeHtml(turnPlayer.name)}"</span>...${s.activeDoubleStakes ? " <span style='color:#fde047'>(⚡ เดิมพัน x2!)</span>" : ""}
            </div>
            <div style="color:var(--text-muted); font-size:0.88rem;">
              เตรียมนิ้วรอที่ปุ่ม <code>Spacebar</code>! ทันทีที่คำตอบโชว์ขึ้นมา คุณมีเวลา <b>5.0 วินาที</b> กดปุ่ม <b style="color:#fca5a5;">คัดค้าน!!</b>
            </div>
          </div>
        `;
      }
      return;
    }

    if (s.phase === "OBJECTION") {
      const isTurnOwner = turnPlayer.id === this.myPlayerId;
      const alreadyObjected = s.objectors.some((o) => o.playerId === this.myPlayerId);
      const turnSec = (s.turnElapsedMs / 1000).toFixed(2);

      const objectorChips =
        s.objectors.length > 0
          ? s.objectors
              .map(
                (o) =>
                  `<span class="objected-pill" style="font-size:0.84rem; padding:4px 10px;">🔨 ${this.escapeHtml(o.name)} (${(o.objElapsedMs / 1000).toFixed(2)}s)</span>`
              )
              .join(" ")
          : `<span style="color:var(--text-muted); font-size:0.84rem;">ยังไม่มีผู้ใดกดคัดค้าน...</span>`;

      box.innerHTML = `
        <div style="font-size:0.86rem; color:var(--text-muted);">
          คำให้การของ <b style="color:#fff">${this.escapeHtml(turnPlayer.name)}</b> (ส่งใน ${turnSec}s • ยังไม่เฉลย!):
        </div>
        <div class="testimony-display">
          <span>🃏</span>
          <span class="testimony-number">${this.escapeHtml(formatUserTypedSection(s.submittedAnswer))}</span>
        </div>

        <div style="margin-bottom:12px;">
          ${
            isTurnOwner
              ? `<div style="color:var(--gold-300); font-weight:600;">🤫 หากคำตอบถูก คุณจะได้รับ +${s.turnEarnedIfRight} แต้ม (และถ้ามีคนค้านเก้อ เขาโดนหักแต้ม!)</div>`
              : alreadyObjected
              ? `<div style="color:#fca5a5; font-size:1.08rem; font-weight:800;">🎯 คุณเข้าร่วมคัดค้านแล้ว! เตรียมเล็งเมาส์ยิงเป้าบินมาตราที่ถูกต้องทันที!</div>`
              : `<button class="btn btn-crimson" type="button" onclick="App.triggerObjectionAction()">
                   🔨 ขอคัดค้าน!! (Spacebar)
                 </button>`
          }
        </div>

        <div style="display:flex; flex-wrap:wrap; gap:6px; justify-content:center; align-items:center; padding-top:8px; border-top:1px solid rgba(212,175,55,0.2);">
          ${objectorChips}
        </div>
      `;
      return;
    }

    if (s.phase === "SKEET_SHOOT") {
      box.innerHTML = `
        <div style="color:#fde047; font-weight:900; font-size:1.08rem;">
          🎯 คำคัดค้านฟังขึ้น! กำลังดวลยิงเป้าบิน 5 มาตรากลางอากาศ!
        </div>
        <div style="font-size:0.8rem; color:var(--text-muted); margin-top:4px;">
          First Blood รับสูงสุด +200 แต้ม • ยิงเงาทอง 0.6 วิทันรับแต้มรอง • ยิงผิดโดนเป้าหลอก -30 & ปืนขัดลำกล้อง 1.5 วิ!
        </div>
      `;
      return;
    }

    // 1.2 โหมดใหม่: ศาลสั่งเพิกถอนเอง (Sua Sponte Flash Rush 4.0s)
    if (s.phase === "FLASH_RUSH") {
      const amTurnLoser = turnPlayer.id === this.myPlayerId;
      const mySub = s.flashAnswers[this.myPlayerId];

      box.innerHTML = `
        <div style="color:#fde047; font-weight:900; font-size:1.12rem; margin-bottom:2px;">
          ⚖️ ศาลตรวจพบข้อผิดพลาดเอง! (Sua Sponte FLASH RUSH 4.0s)
        </div>
        <div style="font-size:0.8rem; color:#93c5fd; margin-bottom:6px;">
          ไม่มีใครคัดค้านคำตอบที่ผิด (${this.escapeHtml(formatUserTypedSection(s.submittedAnswer))}) • ทุกคนแย่งชิงแต้มตกหล่น <b>+80 แต้ม</b> (พิมพ์ผิดไม่ติดลบ ซัดเต็มที่!)
        </div>

        ${
          amTurnLoser
            ? `<div style="padding:10px; color:#fca5a5; font-weight:700;">🙈 คำตอบเดิมของคุณไม่ถูกต้อง รอลุ้นว่าเพื่อนคนไหนจะคว้าแต้มตกหล่น +80 ไป!</div>`
            : !mySub
            ? `
            <form onsubmit="event.preventDefault(); App.submitMyFlashAnswer();">
              <div class="answer-input-row">
                <input id="flashInput" class="section-number-input" type="text" autocomplete="off" oninput="App.notifyMyTyping()" placeholder="ซัดเลขมาตราเลย! (ผิดไม่ลบ)" />
                <button class="btn btn-gold" type="submit" style="padding:12px 20px;">ชิง +80 ↵</button>
              </div>
              <div class="quick-tokens">
                <button type="button" class="token-btn" onclick="App.insertQuickToken('flashInput','1()')">ลัด: 1( )</button>
                <button type="button" class="token-btn" onclick="App.insertQuickToken('flashInput','/')">/</button>
                <button type="button" class="token-btn" onclick="App.insertQuickToken('flashInput','ทวิ')">ทวิ</button>
              </div>
            </form>
          `
            : `<div style="padding:8px; color:#6ee7b7; font-weight:800;">⚡ ล็อกคำตอบ #${mySub.lockOrder} ใน ${(mySub.elapsedMs / 1000).toFixed(2)}s แล้ว!</div>`
        }
      `;
      if (!amTurnLoser && !mySub) {
        setTimeout(() => document.getElementById("flashInput")?.focus(), 25);
      }
      return;
    }

    if (s.phase === "GOLDEN_RUSH") {
      const mySub = s.goldenAnswers[this.myPlayerId];
      box.innerHTML = `
        <div style="color:#fef08a; font-weight:800; font-size:1.12rem; margin-bottom:4px;">
          ✨ ไพ่ทองไร้คิว! ยิ่งพิมพ์ถูกไว คะแนนยิ่งสูง (ไวสุดถึง +240 แต้ม!)
        </div>
        ${
          !mySub
            ? `
            <form onsubmit="event.preventDefault(); App.submitMyGoldenAnswer();">
              <div class="answer-input-row">
                <input id="goldenInput" class="section-number-input" type="text" autocomplete="off" oninput="App.notifyMyTyping()" placeholder="พิมพ์เลขมาตรา!" />
                <button class="btn btn-gold" type="submit" style="padding:12px 20px;">ชิงตอบ ↵</button>
              </div>
              <div class="quick-tokens">
                <button type="button" class="token-btn" onclick="App.insertQuickToken('goldenInput','1()')">ลัด: 1( )</button>
                <button type="button" class="token-btn" onclick="App.insertQuickToken('goldenInput','/')">/</button>
                <button type="button" class="token-btn" onclick="App.insertQuickToken('goldenInput','ทวิ')">ทวิ</button>
              </div>
            </form>
          `
            : `<div style="padding:10px; color:#fef08a; font-weight:700;">⚡ ล็อกคำตอบ #${mySub.lockOrder} ใน ${(mySub.elapsedMs / 1000).toFixed(2)}s แล้ว! รอสรุป Photo-Finish...</div>`
        }
      `;
      if (!mySub) setTimeout(() => document.getElementById("goldenInput")?.focus(), 25);
      return;
    }

    if (s.phase === "VERDICT" && s.verdict) {
      const v = s.verdict;
      const deltasHtml =
        v.deltas.length > 0
          ? `<div class="score-delta-list">
              ${v.deltas
                .map(
                  (d) =>
                    `<span class="delta-pill ${d.pts >= 0 ? "plus" : "minus"}">${this.escapeHtml(d.name)} ${d.pts >= 0 ? "+" + d.pts : d.pts} (${this.escapeHtml(d.note)})</span>`
                )
                .join("")}
            </div>`
          : "";

      let pfHtml = "";
      if (v.photoFinish && v.photoFinish.rows && v.photoFinish.rows.length > 0) {
        pfHtml = `
          <div class="photo-finish-box">
            <div class="pf-headline">${this.escapeHtml(v.photoFinish.diffBanner)}</div>
            ${v.photoFinish.rows
              .map(
                (r) => `
              <div class="pf-row">
                <span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${r.icon} <b>${this.escapeHtml(r.name)}</b> <small style="color:var(--text-muted)">(${this.escapeHtml(r.typed)})</small></span>
                <div class="pf-track"><div class="pf-fill ${r.barClass}" style="width:${r.pct}%"></div></div>
                <span style="text-align:right;font-variant-numeric:tabular-nums;font-weight:700;color:#e2e8f0;">${this.escapeHtml(r.secText)}</span>
              </div>
            `
              )
              .join("")}
          </div>
        `;
      }

      const totalCards = Math.max(1, s.totalCards || (this.hostDeckCards ? this.hostDeckCards.length : 1));
      const isLastCard = s.cardIndex + 1 >= totalCards;

      box.innerHTML = `
        <div class="verdict-banner ${v.type}">
          <div style="font-size:1.08rem;">${this.escapeHtml(v.headline)}</div>
          <div style="font-size:0.79rem; font-weight:500; opacity:0.92; margin-top:2px;">${this.escapeHtml(v.subtext)}</div>
        </div>

        ${deltasHtml}
        ${pfHtml}

        <div class="full-law-scroll">
          <div class="full-law-section-head">
            <span>📖 ${this.escapeHtml(card.displaySection)} — ${this.escapeHtml(card.title)}</span>
            <span style="font-size:0.74rem; font-weight:500; color:var(--text-muted);">${this.escapeHtml(card.law)}</span>
          </div>
          <div class="full-law-body">${this.escapeHtml(card.fullText)}</div>
        </div>

        ${
          this.isHost
            ? `<div style="display:flex; align-items:center; justify-content:space-between; gap:10px; flex-shrink:0;">
                 <label style="font-size:0.8rem; color:var(--text-muted); display:flex; align-items:center; gap:6px; cursor:pointer;">
                   <input type="checkbox" ${s.autoAdvance ? "checked" : ""} onchange="App.toggleAutoAdvance(this.checked)" />
                   จั่วไพ่ใบถัดไปอัตโนมัติ (5 วิ)
                 </label>
                 <button class="btn btn-gold" type="button" onclick="App.nextCard()">
                   ${isLastCard ? "🏆 ดูสรุปผลท้ายเกม ➔" : "จั่วไพ่ใบถัดไป ➔ (Enter)"}
                 </button>
               </div>`
            : `<div style="font-size:0.85rem; color:var(--gold-300); flex-shrink:0;">⏳ รอหัวหน้าห้องจั่วไพ่ใบถัดไป...</div>`
        }
      `;
    }
  },

  toggleAutoAdvance(checked) {
    this.state.autoAdvance = Boolean(checked);
    this.scheduleAutoAdvanceIfNeeded();
    this.broadcastState();
  },

  /* ========================================================================
     SUMMARY VIEW
     ======================================================================== */
  renderSummaryView() {
    const sorted = [...this.state.players].sort((a, b) => b.score - a.score);
    const totalCards = Math.max(
      1,
      this.state.totalCards || (this.hostDeckCards ? this.hostDeckCards.length : 1)
    );
    document.getElementById("summarySubtitle").textContent =
      `${this.state.deckBadge} • ${this.state.deckTitle} (เล่นครบ ${totalCards} ใบ)`;

    const medals = ["🥇 ชนะเลิศอันดับ 1", "🥈 รองอันดับ 1", "🥉 รองอันดับ 2"];
    document.getElementById("podiumGrid").innerHTML = sorted
      .map(
        (p, idx) => `
        <div class="podium-card ${idx === 0 ? "rank-1" : ""}">
          <div style="font-size:0.78rem; color:var(--gold-300); font-weight:700;">
            ${medals[idx] || `อันดับที่ ${idx + 1}`}
          </div>
          <div style="font-size:1.12rem; font-weight:800; margin:3px 0;">${this.escapeHtml(p.name)}</div>
          <div style="font-size:1.55rem; font-weight:900; color:var(--gold-300);">${p.score} <small style="font-size:0.75rem;">แต้ม</small></div>
          <div style="font-size:0.74rem; color:var(--text-muted); margin-top:4px;">
            ตอบถูก ${p.correctTurns} • ฉกไวสุด ${p.steals}${p.fastestSec !== null ? ` • เร็วสุด ${p.fastestSec.toFixed(2)}s` : ""}
          </div>
        </div>
      `
      )
      .join("");

    const topStealer = [...this.state.players].sort((a, b) => b.steals - a.steals)[0];
    const fastestPl = [...this.state.players]
      .filter((p) => p.fastestSec !== null)
      .sort((a, b) => a.fastestSec - b.fastestSec)[0];
    const topTrigger = [...this.state.players].sort((a, b) => b.falseObjections - a.falseObjections)[0];

    const awards = [];
    if (fastestPl) {
      awards.push(`⚡ <b>เสือปืนไวประจำศาล:</b> ${this.escapeHtml(fastestPl.name)} (${fastestPl.fastestSec.toFixed(2)} วินาที)`);
    }
    if (topStealer && topStealer.steals > 0) {
      awards.push(`🦅 <b>จอมฉกแห่งบัลลังก์:</b> ${this.escapeHtml(topStealer.name)} (${topStealer.steals} ครั้ง)`);
    }
    if (topTrigger && topTrigger.falseObjections > 0) {
      awards.push(`🚨 <b>นักประท้วงมือลั่น:</b> ${this.escapeHtml(topTrigger.name)} (${topTrigger.falseObjections} ครั้ง)`);
    }

    document.getElementById("awardsSection").innerHTML = awards.length
      ? `<div style="background:rgba(6,10,20,0.6); border:1px solid rgba(212,175,55,0.3); border-radius:11px; padding:8px 14px; display:flex; flex-wrap:wrap; gap:16px; font-size:0.84rem;">
           ${awards.map((a) => `<span>${a}</span>`).join("")}
         </div>`
      : "";

    const missed = this.state.missedCards;
    document.getElementById("missedReviewSection").innerHTML =
      missed.length > 0
        ? `<div style="color:#fca5a5; font-weight:700; font-size:0.86rem; margin-bottom:6px; flex-shrink:0;">
             📌 ทบทวนไพ่มาตราที่ห้องนี้ตอบพลาด (${missed.length} มาตรา)
           </div>
           <div style="flex:1; min-height:0; overflow-y:auto; display:flex; flex-direction:column; gap:8px; padding-right:4px;">
             ${missed
               .map(
                 (c) => `
               <div style="background:rgba(6,10,20,0.72); border:1px solid rgba(212,175,55,0.3); border-radius:10px; padding:10px 12px;">
                 <div style="color:var(--gold-300); font-weight:700; font-size:0.9rem;">${this.escapeHtml(c.displaySection)} — ${this.escapeHtml(c.title)}</div>
                 <div style="font-family:'Sarabun',sans-serif; font-size:0.88rem; color:#cbd5e1; white-space:pre-line; margin-top:3px;">${this.escapeHtml(c.fullText)}</div>
               </div>
             `
               )
               .join("")}
           </div>`
        : `<div style="color:#6ee7b7; text-align:center; font-weight:700; margin:auto;">🌟 ยอดเยี่ยม! ห้องนี้ตอบถูกครบทุกใบโดยไม่มีมาตราไหนหลุดรอดเลย!</div>`;
  },

  /* ========================================================================
     DECK INSPECTOR MODAL
     ======================================================================== */
  openDeckModal() {
    document.getElementById("deckModalBackdrop").classList.add("open");
    document.getElementById("deckSearchInput").value = "";
    const curDeckId = document.getElementById("deckSelect")?.value;
    this.renderDeckModalList("", curDeckId);
  },

  closeDeckModal() {
    document.getElementById("deckModalBackdrop").classList.remove("open");
  },

  renderDeckModalList(query, deckFilterId = null) {
    const q = String(query || "").trim().toLowerCase();
    const activeDeckId = deckFilterId || document.getElementById("deckSelect")?.value;
    let pool = q
      ? window.LAW_CARDS
      : window.LAW_CARDS.filter((c) => !activeDeckId || c.deckId === activeDeckId);

    const filtered = pool
      .filter(
        (c) =>
          !q ||
          c.title.toLowerCase().includes(q) ||
          c.displaySection.toLowerCase().includes(q) ||
          c.answer.toLowerCase().includes(q) ||
          c.fullText.toLowerCase().includes(q) ||
          (c.law && c.law.toLowerCase().includes(q))
      )
      .slice(0, 120);

    document.getElementById("deckModalList").innerHTML = filtered
      .map(
        (c) => `
      <div style="background:rgba(6,10,20,0.75); border:1px solid rgba(212,175,55,0.32); border-radius:11px; padding:11px 14px;">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; margin-bottom:4px;">
          <span style="font-weight:700; font-size:0.98rem; color:#fff;">🃏 #${c.no} • <span style="color:var(--gold-300)">${this.escapeHtml(c.title)}</span></span>
          <span style="background:rgba(212,175,55,0.18); border:1px solid var(--gold-400); color:var(--gold-300); padding:2px 10px; border-radius:99px; font-weight:700; font-size:0.82rem;">
            ${this.escapeHtml(c.displaySection)}
          </span>
        </div>
        ${c.subtitle ? `<div style="font-size:0.78rem; color:#93c5fd; margin-bottom:4px;">คำบ่งชี้: ${this.escapeHtml(c.subtitle)}</div>` : ""}
        <div style="font-family:'Sarabun',sans-serif; font-size:0.92rem; line-height:1.6; color:#cbd5e1; white-space:pre-line;">${this.escapeHtml(c.fullText)}</div>
      </div>
    `
      )
      .join("");
  },

  escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  },

  escapeJs(str) {
    return String(str ?? "").replace(/\\/g, "\\\\").replace(/'/g, "\\'");
  }
};

window.addEventListener("DOMContentLoaded", () => App.init());
