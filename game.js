/* ==========================================================================
   ศาลเดือด ชิงมาตรา — Speed-Proportional Scoring Engine & Playing Card UI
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
      osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
    }
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  },

  gavel() {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.playTone(135, "triangle", 0.24, 0.45, 0, 42);
    this.playTone(260, "sine", 0.11, 0.32, 0, 75);

    const bufferSize = this.ctx.sampleRate * 0.09;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.25));
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = 950;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.36, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.09);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    noise.start(now);
  },

  cardFlip() {
    this.playTone(300, "sine", 0.11, 0.13, 0, 600);
  },

  tick(urgent = false) {
    this.playTone(urgent ? 880 : 620, "sine", 0.045, urgent ? 0.11 : 0.06);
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
  if (/^(มาตรา|ม\.)/i.test(clean)) return clean;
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
  // รอบปกติ (15 วิ): ฐาน 60 + โบนัสความเร็วตามเสี้ยววินาที 0..90 = 60..150 แต้ม
  turnPoints(remRatio) {
    const r = Math.max(0, Math.min(1, remRatio));
    return 60 + Math.round(90 * r);
  },

  // โบนัสความไวในการกดปุ่ม "คัดค้าน!!" ในช่วง 7 วินาที (0..30 สำหรับที่ 1, 0..20 สำหรับคนตาม)
  objectionPressBonus(objSpeedRatio, isFirstWinner) {
    const r = Math.max(0, Math.min(1, objSpeedRatio));
    return Math.round((isFirstWinner ? 30 : 20) * r);
  },

  // คะแนนศึกดวลพิมพ์พร้อมกัน 5.5 วินาที (Blind Showdown)
  // ที่ 1: ฐาน 100 + โบนัสกดไว(0..30) + โบนัสพิมพ์ไว(0..70) = 100..200 แต้ม (+ ค่าหัว 80 ถ้ามี)
  // คนถูกตามหลัง: ฐาน 50 + โบนัสกดไว(0..20) + โบนัสพิมพ์ไว(0..50) = 50..120 แต้ม ตามความไวจริงของแต่ละคน
  showdownPoints(objSpeedRatio, typeSpeedRatio, isFirstWinner, hasBounty) {
    const rt = Math.max(0, Math.min(1, typeSpeedRatio));
    const pressBonus = this.objectionPressBonus(objSpeedRatio, isFirstWinner);
    if (isFirstWinner) {
      const typeBonus = Math.round(70 * rt);
      return 100 + pressBonus + typeBonus + (hasBounty ? 80 : 0);
    }
    const typeBonus = Math.round(50 * rt);
    return 50 + pressBonus + typeBonus;
  },

  // ไพ่ทองพิเศษ "ศึกชิงมาตรา" (12 วิ): ที่ 1 ได้ 120..240 แต้ม / คนถูกตามหลังได้ 70..140 แต้ม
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

  peer: null,
  connections: [],
  hostConn: null,
  bc: null,

  state: {
    phase: "LOBBY",
    deckId: "crim_part1",
    deckBadge: "ประมวลกฎหมายอาญา",
    deckTitle: "ภาค ๑ บทบัญญัติทั่วไป & ลหุโทษ",
    cards: [],
    cardIndex: 0,
    isGoldenCard: false,
    players: [],
    turnIndex: 0,
    phaseStartedAt: 0,
    phaseDurationMs: 15000,
    phaseEndsAt: 0,
    submittedAnswer: "",
    turnElapsedMs: 0,
    turnEarnedIfRight: 100,
    objectors: [], // [{ playerId, name, pressedAt, objElapsedMs, objSpeedRatio }]
    showdownAnswers: {}, // { playerId: { raw, submittedAt, elapsedMs, speedRatio } }
    goldenAnswers: {},   // { playerId: { raw, submittedAt, elapsedMs, speedRatio } }
    verdict: null,
    missedCards: [],
    autoAdvance: false
  },

  claimedSeats: {},
  myClientId: "client_" + Math.random().toString(36).slice(2, 9),
  timerInterval: null,
  botTimeouts: [],
  lastTickSec: -1,

  init() {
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

  selectedCategory: "criminal",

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

    // ถ้าหมวดที่เลือกยังไม่มีไพ่ ให้เลือกหมวดแรกที่มีไพ่เป็นค่าเริ่มต้น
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
              title="${hasDecks ? `${cat.label} (${decksInCat.length} ชุด)` : `${cat.label} (รอเพิ่มข้อมูลไพ่)`}"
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
      if (badge) badge.textContent = `🂡 เล่นครบทั้งหมด ${count} ใบ`;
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
     NETWORKING (PEERJS + BROADCASTCHANNEL)
     ======================================================================== */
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
        iceServers: [
          { urls: "stun:stun.l.google.com:19302" },
          { urls: "stun:stun1.l.google.com:19302" }
        ]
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
        this.peer.on("connection", (conn) => {
          this.connections.push(conn);
          conn.on("open", () => {
            this.syncLobbyToClients();
            if (this.state.phase !== "LOBBY") {
              conn.send({ type: "STATE_SYNC", state: this.state, serverNow: Date.now(), claimedSeats: this.claimedSeats });
            }
          });
          conn.on("data", (data) => this.handleNetworkMessage(data));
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
    this.updateClaimedSeatsUI();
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
    const code = document.getElementById("joinCodeInput").value.trim().toUpperCase();
    if (!code) return;
    this.roomCode = code;
    this.isHost = false;

    const statusArea = document.getElementById("joinStatusArea");
    statusArea.style.display = "block";
    statusArea.innerHTML = `<div style="color:var(--gold-300); font-size:0.86rem;">⏳ กำลังเชื่อมต่อไปยังห้อง <b>${this.escapeHtml(code)}</b>...</div>`;

    try {
      if (this.bc) this.bc.close();
      this.bc = new BroadcastChannel("lawcourt_room_" + code);
      this.bc.onmessage = (ev) => this.handleClientMessage(ev.data);
      this.bc.postMessage({ type: "HELLO_JOIN", clientId: this.myClientId });
    } catch (e) {
      this.bc = null;
    }

    const startClientPeer = () => {
      if (!window.Peer) {
        setTimeout(startClientPeer, 300);
        return;
      }
      if (this.peer) this.peer.destroy();
      this.peer = new window.Peer({
        config: {
          iceServers: [
            { urls: "stun:stun.l.google.com:19302" },
            { urls: "stun:stun1.l.google.com:19302" }
          ]
        }
      });
      this.peer.on("open", () => {
        const conn = this.peer.connect("lawcourt-th-" + code, { reliable: true });
        this.hostConn = conn;
        conn.on("open", () => conn.send({ type: "HELLO_JOIN", clientId: this.myClientId }));
        conn.on("data", (data) => this.handleClientMessage(data));
      });
    };
    startClientPeer();
  },

  sendToHost(payload) {
    payload.clientId = this.myClientId;
    if (this.isHost) {
      this.handleNetworkMessage(payload);
      return;
    }
    if (this.hostConn && this.hostConn.open) this.hostConn.send(payload);
    if (this.bc) this.bc.postMessage(payload);
  },

  broadcastFromHost(payload) {
    if (this.bc) this.bc.postMessage(payload);
    this.connections.forEach((c) => {
      if (c && c.open) c.send(payload);
    });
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

  handleNetworkMessage(msg) {
    if (!this.isHost || !msg) return;
    if (msg.type === "HELLO_JOIN") {
      this.syncLobbyToClients();
      if (this.state.phase !== "LOBBY") {
        this.broadcastFromHost({ type: "STATE_SYNC", state: this.state, serverNow: Date.now(), claimedSeats: this.claimedSeats });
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
    } else if (msg.type === "ACTION_SHOWDOWN_SUBMIT") {
      this.hostHandleShowdownSubmit(msg.playerId, msg.answer);
    } else if (msg.type === "ACTION_GOLDEN_SUBMIT") {
      this.hostHandleGoldenSubmit(msg.playerId, msg.answer);
    }
  },

  handleClientMessage(msg) {
    if (this.isHost || !msg) return;
    if (msg.type === "LOBBY_ROSTER") {
      this.rosterNames = msg.rosterNames;
      this.claimedSeats = msg.claimedSeats || {};
      this.renderJoinSeatPicker();
    } else if (msg.type === "FX_SLASH") {
      SoundFX.gavel();
      this.showSlashBanner(msg.title, msg.subtitle);
    } else if (msg.type === "STATE_SYNC") {
      const prevPhase = this.state.phase;
      const incoming = msg.state;
      // ปรับชดเชยเวลาเครื่องผู้เล่นแต่ละบ้านให้ตรงกับนาฬิกาของ Host เป๊ะระดับมิลลิวินาที
      if (msg.serverNow && incoming.phaseEndsAt > 0) {
        const remFromHost = Math.max(0, incoming.phaseEndsAt - msg.serverNow);
        incoming.phaseEndsAt = Date.now() + remFromHost;
      }
      this.state = incoming;
      if (msg.claimedSeats) this.claimedSeats = msg.claimedSeats;
      const mine = this.state.players.find((p) => p.claimedBy === this.myClientId);
      if (mine) this.myPlayerId = mine.id;

      if (this.state.phase === "SUMMARY") {
        this.switchView("viewSummary");
        this.renderSummaryView();
      } else if (this.state.phase !== "LOBBY") {
        this.switchView("viewArena");
        if (prevPhase !== this.state.phase) {
          if (this.state.phase === "TURN") SoundFX.cardFlip();
          if (this.state.phase === "GOLDEN_RUSH") SoundFX.goldenFanfare();
        }
        this.renderArena();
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
    this.sendToHost({ type: "CLAIM_SEAT", name });
  },

  broadcastState() {
    if (!this.isHost) return;
    this.broadcastFromHost({
      type: "STATE_SYNC",
      state: this.state,
      serverNow: Date.now(),
      claimedSeats: this.claimedSeats
    });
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

    const deckId = document.getElementById("deckSelect").value;
    const deckMeta = window.LAW_DECKS.find((d) => d.id === deckId) || window.LAW_DECKS[0];
    const orderMode = document.getElementById("cardOrderSelect").value;

    // เล่นครบทุกใบในภาค/ลักษณะที่เลือกทั้งหมด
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
        fastestSec: null
      };
    });

    const me = players.find((p) => p.name === hostChosenName) || players[0];
    this.myPlayerId = me.id;

    const now = Date.now();
    this.state = {
      phase: "SHUFFLE",
      deckId: deckMeta.id,
      deckBadge: deckMeta.lawBadge,
      deckTitle: deckMeta.title,
      cards: pool,
      cardIndex: 0,
      isGoldenCard: false,
      players,
      turnIndex: 0,
      phaseStartedAt: now,
      phaseDurationMs: 2200,
      phaseEndsAt: now + 2200,
      submittedAnswer: "",
      turnElapsedMs: 0,
      turnEarnedIfRight: 150,
      objectors: [],
      showdownAnswers: {},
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
        SoundFX.gavel();
        const firstPlayer = this.state.players[0];
        this.triggerSlashAcrossRoom(
          "เปิดบัลลังก์!",
          `สุ่มคิวสำเร็จ! "${firstPlayer.name}" ได้จั่วไพ่ใบแรก`
        );
        setTimeout(() => {
          if (this.isHost) this.beginCardRound();
        }, 1050);
      }
    }, 105);
  },

  /* ========================================================================
     ROUND & SPEED-SCORING PHASE MACHINE
     ======================================================================== */
  beginCardRound() {
    this.clearBotTimers();

    if (this.state.cardIndex >= this.state.cards.length) {
      this.finishMatch();
      return;
    }

    const humanCardNum = this.state.cardIndex + 1;
    const isGolden = humanCardNum % 8 === 0;
    const now = Date.now();

    this.state.isGoldenCard = isGolden;
    this.state.submittedAnswer = "";
    this.state.turnElapsedMs = 0;
    this.state.turnEarnedIfRight = 150;
    this.state.objectors = [];
    this.state.showdownAnswers = {};
    this.state.goldenAnswers = {};
    this.state.verdict = null;
    this.state.phaseStartedAt = now;

    if (isGolden) {
      this.state.phase = "GOLDEN_RUSH";
      this.state.phaseDurationMs = 12000;
      this.state.phaseEndsAt = now + 12000;
      SoundFX.goldenFanfare();
      this.triggerSlashAcrossRoom("✨ ไพ่ทองศึกชิงมาตรา!", "ไร้คิว! ยิ่งพิมพ์ถูกไว คะแนนความเร็วยิ่งพุ่ง (สูงสุด +240)!");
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
    this.lastTickSec = -1;

    this.timerInterval = setInterval(() => {
      const remMs = Math.max(0, this.state.phaseEndsAt - Date.now());
      this.updateTimerAndLiveScoreUI(remMs, this.state.phaseDurationMs);

      const secCeil = Math.ceil(remMs / 1000);
      if (
        (this.state.phase === "OBJECTION" || this.state.phase === "SHOWDOWN") &&
        secCeil > 0 &&
        secCeil !== this.lastTickSec
      ) {
        this.lastTickSec = secCeil;
        SoundFX.tick(this.state.phase === "OBJECTION");
      }

      if (remMs <= 0) {
        clearInterval(this.timerInterval);
        this.onHostPhaseTimeout();
      }
    }, 55);
  },

  startClientTimerLoop() {
    if (this.timerInterval) clearInterval(this.timerInterval);
    this.timerInterval = setInterval(() => {
      const remMs = Math.max(0, this.state.phaseEndsAt - Date.now());
      this.updateTimerAndLiveScoreUI(remMs, this.state.phaseDurationMs);
    }, 55);
  },

  onHostPhaseTimeout() {
    if (!this.isHost) return;
    if (this.state.phase === "TURN") {
      this.hostHandleTurnSubmit(this.getCurrentTurnPlayer().id, "");
    } else if (this.state.phase === "OBJECTION") {
      this.evaluateAfterObjectionWindow();
    } else if (this.state.phase === "SHOWDOWN") {
      this.evaluateShowdownResults();
    } else if (this.state.phase === "GOLDEN_RUSH") {
      this.evaluateGoldenResults();
    }
  },

  getCurrentCard() {
    return this.state.cards[this.state.cardIndex] || window.LAW_CARDS[0];
  },

  getCurrentTurnPlayer() {
    return this.state.players[this.state.turnIndex] || this.state.players[0];
  },

  /* ========================================================================
     USER INPUT TRIGGERS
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

  submitMyShowdownAnswer() {
    const inp = document.getElementById("showdownInput");
    if (!inp) return;
    const val = inp.value.trim();
    if (!val) return;
    this.sendToHost({
      type: "ACTION_SHOWDOWN_SUBMIT",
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
     HOST RESOLUTION WITH FRACTIONAL-SECOND SPEED SCORING
     ======================================================================== */
  hostHandleTurnSubmit(playerId, rawAnswer) {
    if (this.state.phase !== "TURN") return;
    const turnPlayer = this.getCurrentTurnPlayer();
    if (playerId !== turnPlayer.id) return;

    this.clearBotTimers();
    const now = Date.now();
    const elapsedMs = Math.max(0, Math.min(this.state.phaseDurationMs, now - this.state.phaseStartedAt));
    const remRatio = Math.max(0, 1 - elapsedMs / this.state.phaseDurationMs);

    this.state.submittedAnswer = String(rawAnswer || "").trim();
    this.state.turnElapsedMs = elapsedMs;
    this.state.turnEarnedIfRight = ScoreCalc.turnPoints(remRatio);

    this.state.phase = "OBJECTION";
    this.state.phaseStartedAt = now;
    this.state.phaseDurationMs = 7000;
    this.state.phaseEndsAt = now + 7000;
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
    const objElapsedMs = Math.max(0, Math.min(7000, now - this.state.phaseStartedAt));
    const objSpeedRatio = Math.max(0, 1 - objElapsedMs / 7000);

    const isFirstObjector = this.state.objectors.length === 0;
    this.state.objectors.push({
      playerId: p.id,
      name: p.name,
      pressedAt: now,
      objElapsedMs,
      objSpeedRatio
    });

    SoundFX.gavel();
    if (isFirstObjector) {
      this.triggerSlashAcrossRoom(
        "คัดค้าน!!",
        `${p.name} กดคัดค้านใน ${(objElapsedMs / 1000).toFixed(1)} วินาที!`
      );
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
    const card = this.getCurrentCard();
    const turnPlayer = this.getCurrentTurnPlayer();
    const isTurnRight =
      normalizeSectionAnswer(this.state.submittedAnswer) === normalizeSectionAnswer(card.answer);
    const turnSec = Number((this.state.turnElapsedMs / 1000).toFixed(1));

    // 1. ไม่มีใครกดคัดค้าน
    if (this.state.objectors.length === 0) {
      if (isTurnRight) {
        const pts = this.state.turnEarnedIfRight;
        turnPlayer.score += pts;
        turnPlayer.streak += 1;
        turnPlayer.correctTurns += 1;
        this.trackFastestTime(turnPlayer, turnSec);
        SoundFX.correct();

        const fireMsg =
          turnPlayer.streak >= 3 ? ` • 🔥 ไฟลุก ${turnPlayer.streak} ใบติด (ค่าหัว +80)` : "";

        this.enterVerdictPhase({
          type: "correct",
          headline: `✅ ถูกต้อง! (${card.displaySection}) — ตอบไวใน ${turnSec} วินาที!`,
          subtext: `${turnPlayer.name} รับคะแนนความเร็ว +${pts} แต้ม (ฐาน 60 + โบนัสความไว +${pts - 60})${fireMsg}`,
          deltas: [{ name: turnPlayer.name, pts: +pts, note: `⏱️ ${turnSec} วิ` }],
          submissions: []
        });
      } else {
        turnPlayer.streak = 0;
        this.recordMissedCard(card);
        SoundFX.failTrombone();

        const hasTyped = Boolean(this.state.submittedAnswer);
        this.enterVerdictPhase({
          type: "bluff",
          headline: hasTyped
            ? `🕵️ เนียนสำเร็จ! หลุดรอดสายตาทั้งห้อง!`
            : `⏰ หมดเวลา และไม่มีผู้ใดกดคัดค้านชิงตอบ!`,
          subtext: hasTyped
            ? `${turnPlayer.name} ตอบว่า "${formatUserTypedSection(this.state.submittedAnswer)}" ซึ่งผิด แต่ไม่มีใครกล้าคัดค้าน!`
            : `เฉลยคือ ${card.displaySection}`,
          deltas: [],
          submissions: []
        });
      }
      return;
    }

    // 2. มีคนกดคัดค้าน แต่คำตอบเดิม "ถูกอยู่แล้ว" -> หักแต้มตามสัดส่วนความรับผิด! (คนเปิดประเด็น -70, คนแห่ตาม -50)
    if (isTurnRight) {
      const pts = this.state.turnEarnedIfRight;
      turnPlayer.score += pts;
      turnPlayer.streak += 1;
      turnPlayer.correctTurns += 1;
      this.trackFastestTime(turnPlayer, turnSec);

      const deltas = [{ name: turnPlayer.name, pts: +pts, note: `ตอบถูกใน ${turnSec} วิ` }];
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
        }
      });

      SoundFX.gavel();
      SoundFX.failTrombone();
      const multi = this.state.objectors.length >= 2;

      this.enterVerdictPhase({
        type: "hysteria",
        headline: multi
          ? `💥 อุปทานหมู่! ประท้วงเก้อยกแผง (${this.state.objectors.length} คน)!`
          : `💥 ประท้วงเก้อ! ${turnPlayer.name} ตอบถูกอยู่แล้ว!`,
        subtext: `${turnPlayer.name} รับ +${pts} แต้ม • ผู้เปิดประเด็นถูกหัก -70 และผู้แห่กดตามถูกหัก -50 แต้ม!`,
        deltas,
        submissions: []
      });
      return;
    }

    // 3. คำตอบเดิม "ผิดจริง!" -> เปิดศึกดวลพิมพ์พร้อมกัน 5.5 วินาที
    const now = Date.now();
    this.state.phase = "SHOWDOWN";
    this.state.phaseStartedAt = now;
    this.state.phaseDurationMs = 5500;
    this.state.phaseEndsAt = now + 5500;
    this.state.showdownAnswers = {};

    SoundFX.gavel();
    this.scheduleBotsForShowdown();
    this.broadcastState();
    this.renderArena();
    this.startHostPhaseTimer();
  },

  hostHandleShowdownSubmit(playerId, rawAnswer) {
    if (this.state.phase !== "SHOWDOWN") return;
    if (!this.state.objectors.some((o) => o.playerId === playerId)) return;
    if (this.state.showdownAnswers[playerId]) return;

    const now = Date.now();
    const elapsedMs = Math.max(0, Math.min(this.state.phaseDurationMs, now - this.state.phaseStartedAt));
    const speedRatio = Math.max(0, 1 - elapsedMs / this.state.phaseDurationMs);

    this.state.showdownAnswers[playerId] = {
      raw: String(rawAnswer || "").trim(),
      submittedAt: now,
      elapsedMs,
      speedRatio
    };

    const allSubmitted = this.state.objectors.every(
      (o) => Boolean(this.state.showdownAnswers[o.playerId])
    );

    if (allSubmitted) {
      if (this.timerInterval) clearInterval(this.timerInterval);
      this.evaluateShowdownResults();
    } else {
      this.broadcastState();
      this.renderArena();
    }
  },

  evaluateShowdownResults() {
    this.clearBotTimers();
    const card = this.getCurrentCard();
    const turnPlayer = this.getCurrentTurnPlayer();
    const targetNorm = normalizeSectionAnswer(card.answer);

    const hadBounty = turnPlayer.streak >= 3;
    turnPlayer.streak = 0;

    const evaluated = this.state.objectors.map((obj) => {
      const sub = this.state.showdownAnswers[obj.playerId];
      const raw = sub ? sub.raw : "";
      const submittedAt = sub ? sub.submittedAt : Infinity;
      const elapsedMs = sub ? sub.elapsedMs : 5500;
      const speedRatio = sub ? sub.speedRatio : 0;
      const isCorrect = Boolean(raw) && normalizeSectionAnswer(raw) === targetNorm;
      return {
        playerId: obj.playerId,
        name: obj.name,
        raw,
        submittedAt,
        elapsedMs,
        speedRatio,
        objSpeedRatio: obj.objSpeedRatio || 0,
        objSec: Number(((obj.objElapsedMs || 2000) / 1000).toFixed(1)),
        typeSec: Number((elapsedMs / 1000).toFixed(1)),
        isCorrect
      };
    });

    const winners = evaluated
      .filter((e) => e.isCorrect)
      .sort((a, b) => a.submittedAt - b.submittedAt);

    const deltas = [];
    const submissions = evaluated.map((e) => ({
      name: e.name,
      typed: e.raw ? `ม.${e.raw.replace(/^(มาตรา|ม\.)\s*/i, "")} (${e.typeSec}วิ)` : "ไม่ทันเวลา",
      isCorrect: e.isCorrect
    }));

    if (winners.length > 0) {
      SoundFX.correct();
      winners.forEach((w, idx) => {
        const pl = this.state.players.find((p) => p.id === w.playerId);
        if (!pl) return;
        const isFirst = idx === 0;
        const pts = ScoreCalc.showdownPoints(
          w.objSpeedRatio,
          w.speedRatio,
          isFirst,
          isFirst && hadBounty
        );
        pl.score += pts;
        this.trackFastestTime(pl, w.typeSec);

        if (isFirst) {
          pl.steals += 1;
          deltas.push({
            name: pl.name,
            pts: +pts,
            note: `🥇 ฉกไวสุด ${w.typeSec} วิ${hadBounty ? " + ค่าหัว!" : ""}`
          });
        } else {
          pl.assists += 1;
          deltas.push({
            name: pl.name,
            pts: +pts,
            note: `🥈 พิมพ์ถูกใน ${w.typeSec} วิ`
          });
        }
      });
    } else {
      SoundFX.failTrombone();
      this.recordMissedCard(card);
    }

    // คัดค้านถูกจุดแต่พิมพ์เลขแก้ผิด -> หักสัดส่วนเหมาะสม -40 แต้ม
    evaluated
      .filter((e) => !e.isCorrect)
      .forEach((loser) => {
        const pl = this.state.players.find((p) => p.id === loser.playerId);
        if (pl) {
          pl.score -= 40;
          pl.falseObjections += 1;
          deltas.push({
            name: pl.name,
            pts: -40,
            note: "💥 แก้เลขไม่ถูก"
          });
        }
      });

    const headline =
      winners.length > 0
        ? `🦅 ${winners[0].name} ขโมยซีนสำเร็จใน ${winners[0].typeSec} วินาที!`
        : `💥 คัดค้านถูกจุด แต่ไม่มีใครพิมพ์เลขมาตราถูกเลย!`;

    this.enterVerdictPhase({
      type: winners.length > 0 ? "steal" : "hysteria",
      headline,
      subtext: `คำตอบเดิมของ ${turnPlayer.name} (${formatUserTypedSection(this.state.submittedAnswer)}) ผิด • เฉลยคือ ${card.displaySection}`,
      deltas,
      submissions
    });
  },

  /* ========================================================================
     GOLDEN CARD ("ไพ่ทองศึกชิงมาตรา") SPEED SCORING
     ======================================================================== */
  hostHandleGoldenSubmit(playerId, rawAnswer) {
    if (this.state.phase !== "GOLDEN_RUSH") return;
    if (this.state.goldenAnswers[playerId]) return;

    const now = Date.now();
    const elapsedMs = Math.max(0, Math.min(this.state.phaseDurationMs, now - this.state.phaseStartedAt));
    const speedRatio = Math.max(0, 1 - elapsedMs / this.state.phaseDurationMs);

    this.state.goldenAnswers[playerId] = {
      raw: String(rawAnswer || "").trim(),
      submittedAt: now,
      elapsedMs,
      speedRatio
    };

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
        const sec = Number((sub.elapsedMs / 1000).toFixed(1));
        const isCorrect = normalizeSectionAnswer(sub.raw) === targetNorm;
        return {
          player: p,
          raw: sub.raw,
          submittedAt: sub.submittedAt,
          speedRatio: sub.speedRatio,
          sec,
          isCorrect
        };
      });

    const winners = entries
      .filter((e) => e.isCorrect)
      .sort((a, b) => a.submittedAt - b.submittedAt);

    const deltas = [];
    if (winners.length > 0) {
      SoundFX.correct();
      winners.forEach((w, i) => {
        const pts = ScoreCalc.goldenPoints(w.speedRatio, i === 0);
        w.player.score += pts;
        this.trackFastestTime(w.player, w.sec);
        deltas.push({
          name: w.player.name,
          pts: +pts,
          note: i === 0 ? `🏆 ไวสุด ${w.sec} วิ (x2)!` : `✨ ตอบถูก ${w.sec} วิ`
        });
      });
    } else {
      SoundFX.failTrombone();
      this.recordMissedCard(card);
    }

    const submissions = entries.map((e) => ({
      name: e.player.name,
      typed: `ม.${e.raw.replace(/^(มาตรา|ม\.)\s*/i, "")} (${e.sec}วิ)`,
      isCorrect: e.isCorrect
    }));

    this.enterVerdictPhase({
      type: winners.length > 0 ? "steal" : "bluff",
      headline:
        winners.length > 0
          ? `✨ ${winners[0].player.name} คว้าไพ่ทองใน ${winners[0].sec} วินาที!`
          : `✨ ไพ่ทองศึกชิงมาตราไม่มีผู้ใดตอบถูก!`,
      subtext: `เฉลยไพ่ทอง: ${card.displaySection} — ${card.title}`,
      deltas,
      submissions
    });
  },

  enterVerdictPhase(verdictObj) {
    this.state.phase = "VERDICT";
    this.state.verdict = verdictObj;
    this.state.phaseDurationMs = 0;
    this.state.phaseEndsAt = 0;

    this.broadcastState();
    this.renderArena();

    if (this.isHost && this.state.autoAdvance) {
      const t = setTimeout(() => {
        if (this.state.phase === "VERDICT") this.nextCard();
      }, 8000);
      this.botTimeouts.push(t);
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
    if (!this.state.missedCards.some((c) => c.no === card.no)) {
      this.state.missedCards.push(card);
    }
  },

  finishMatch() {
    this.clearBotTimers();
    if (this.timerInterval) clearInterval(this.timerInterval);
    this.state.phase = "SUMMARY";
    SoundFX.goldenFanfare();
    this.broadcastState();
    this.switchView("viewSummary");
    this.renderSummaryView();
  },

  /* ========================================================================
     SMART BOTS
     ======================================================================== */
  clearBotTimers() {
    this.botTimeouts.forEach((t) => clearTimeout(t));
    this.botTimeouts = [];
  },

  generatePlausibleWrongAnswer(card) {
    const ans = card.answer;
    // กรณี ม.1(4) -> สุ่มอนุมาตราอื่นใน ม.1
    if (/^1\(\d+\)$/.test(ans)) {
      const candidates = ["1(4)", "1(7)", "1(8)", "1(9)", "1(10)", "1(13)", "1(14)", "1(15)", "1(17)"].filter(
        (x) => x !== ans
      );
      return candidates[Math.floor(Math.random() * candidates.length)];
    }
    // กรณีมาตราทับ เช่น 135/2, 269/4, 366/1 -> แกล้งตอบทับข้างเคียงหรือลืมทับ
    const slashMatch = ans.match(/^(\d+)\/(\d+)$/);
    if (slashMatch) {
      const base = slashMatch[1];
      const sub = parseInt(slashMatch[2], 10);
      const nextSub = sub > 1 && Math.random() < 0.5 ? sub - 1 : sub + 1;
      return `${base}/${nextSub}`;
    }
    // กรณีมี ทวิ / ตรี เช่น 277ทวิ, 340ตรี -> แกล้งตกคำว่า ทวิ/ตรี หรือสลับกัน!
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

  scheduleBotTurnIfNeeded() {
    const turnPlayer = this.getCurrentTurnPlayer();
    if (!turnPlayer || !turnPlayer.isBot) return;
    const card = this.getCurrentCard();
    const delay = 2200 + Math.random() * 3800;
    const willBeRight = Math.random() < 0.58;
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
      const chance = isTurnRight ? 0.16 : 0.65;
      if (Math.random() < chance) {
        const delay = 1000 + Math.random() * 4200;
        const t = setTimeout(() => this.hostHandleObjection(bot.id), delay);
        this.botTimeouts.push(t);
      }
    });
  },

  scheduleBotsForShowdown() {
    const card = this.getCurrentCard();
    this.state.objectors.forEach((obj) => {
      const bot = this.state.players.find((p) => p.id === obj.playerId);
      if (!bot || !bot.isBot) return;
      const delay = 1400 + Math.random() * 2900;
      const accurate = Math.random() < 0.76;
      const t = setTimeout(() => {
        const ans = accurate ? card.answer : this.generatePlausibleWrongAnswer(card);
        this.hostHandleShowdownSubmit(bot.id, ans);
      }, delay);
      this.botTimeouts.push(t);
    });
  },

  scheduleBotsForGolden() {
    const card = this.getCurrentCard();
    this.state.players.forEach((bot) => {
      if (!bot.isBot) return;
      const delay = 2800 + Math.random() * 5500;
      const accurate = Math.random() < 0.68;
      const t = setTimeout(() => {
        const ans = accurate ? card.answer : this.generatePlausibleWrongAnswer(card);
        this.hostHandleGoldenSubmit(bot.id, ans);
      }, delay);
      this.botTimeouts.push(t);
    });
  },

  /* ========================================================================
     UI RENDERING (PLAYING CARD + LIVE SPEED METER + NO-SCROLL CONSOLE)
     ======================================================================== */
  switchView(viewId) {
    document.querySelectorAll(".view-section").forEach((el) => {
      el.classList.toggle("active", el.id === viewId);
    });
    document.getElementById("btnBackLobby").style.display =
      viewId === "viewLobby" ? "none" : "inline-flex";
  },

  backToLobby(keepNames = true) {
    this.clearBotTimers();
    if (this.timerInterval) clearInterval(this.timerInterval);
    this.state.phase = "LOBBY";
    document.getElementById("tensionVignette").classList.remove("active");
    if (keepNames) this.renderRosterChips();
    this.switchView("viewLobby");
  },

  triggerSlashAcrossRoom(title, subtitle) {
    this.showSlashBanner(title, subtitle);
    if (this.isHost) {
      this.broadcastFromHost({ type: "FX_SLASH", title, subtitle });
    }
  },

  showSlashBanner(title, subtitle) {
    document.body.classList.remove("screen-shake");
    void document.body.offsetWidth;
    document.body.classList.add("screen-shake");

    const overlay = document.getElementById("dramaticOverlay");
    overlay.innerHTML = `
      <div class="slash-banner">
        <div class="slash-title">🔨 ${this.escapeHtml(title)}</div>
        <div class="slash-sub">${this.escapeHtml(subtitle || "")}</div>
      </div>
    `;
    overlay.classList.add("show");
    setTimeout(() => overlay.classList.remove("show"), 850);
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
    fill.classList.toggle("urgent", this.state.phase === "OBJECTION" || remMs <= 4000);
    document.getElementById("timerRemainingText").textContent = (remMs / 1000).toFixed(1) + "s";

    // โชว์คะแนนความเร็วสดๆ ลดหลั่นตามเสี้ยววินาที!
    if (this.state.phase === "TURN") {
      const livePts = ScoreCalc.turnPoints(ratio);
      badge.style.display = "inline-block";
      badge.textContent = `⚡ ความเร็วตอนนี้ +${livePts} แต้ม`;
    } else if (this.state.phase === "OBJECTION") {
      const pressBonus = ScoreCalc.objectionPressBonus(ratio, true);
      badge.style.display = "inline-block";
      badge.textContent = `🔨 โบนัสกดคัดค้านไว +${pressBonus}`;
    } else if (this.state.phase === "SHOWDOWN") {
      const maxSteal = ScoreCalc.showdownPoints(1, ratio, true, false);
      badge.style.display = "inline-block";
      badge.textContent = `⚔️ ฉกไวสุดตอนนี้ถึง +${maxSteal} แต้ม`;
    } else if (this.state.phase === "GOLDEN_RUSH") {
      const goldPts = ScoreCalc.goldenPoints(ratio, true);
      badge.style.display = "inline-block";
      badge.textContent = `✨ ไพ่ทองตอนนี้ +${goldPts} แต้ม`;
    } else {
      badge.style.display = "none";
    }
  },

  renderArena() {
    const s = this.state;
    const card = this.getCurrentCard();
    const turnPlayer = this.getCurrentTurnPlayer();
    const me = s.players.find((p) => p.id === this.myPlayerId);

    document.getElementById("tensionVignette").classList.toggle("active", s.phase === "OBJECTION");

    document.getElementById("arenaDeckBadge").textContent = s.deckBadge;
    document.getElementById("arenaDeckTitle").textContent = s.deckTitle;
    document.getElementById("viewerIdentityBadge").textContent = me ? `🪑 ที่นั่งคุณ: ${me.name}` : "";
    const curNum = Math.min(s.cardIndex + 1, s.cards.length);
    document.getElementById("cardCounterText").textContent = `ไพ่ใบที่ ${curNum} / ${s.cards.length}`;
    document.getElementById("cardProgressBar").style.width =
      ((curNum / Math.max(1, s.cards.length)) * 100).toFixed(1) + "%";

    // Render Vertical Player Queue in Sidebar
    const bench = document.getElementById("playersBench");
    bench.innerHTML = s.players
      .map((p, idx) => {
        const isCurrentTurn = !s.isGoldenCard && idx === s.turnIndex && s.phase !== "SHUFFLE";
        const isOnFire = p.streak >= 3;
        const objInfo = s.objectors.find((o) => o.playerId === p.id);
        const isMe = p.id === this.myPlayerId;

        return `
        <div class="seat-card ${isCurrentTurn ? "active-turn" : ""} ${isOnFire ? "on-fire" : ""}">
          <div class="seat-top">
            <span class="seat-order-badge">คิว ${idx + 1}${isMe ? " • คุณ" : ""}</span>
            <span class="seat-score">${p.score} <small style="font-size:0.68rem; font-weight:500;">แต้ม</small></span>
          </div>
          <div class="seat-name-row">
            <span>${isOnFire ? "🔥" : isCurrentTurn ? "🎙️" : "⚖️"}</span>
            <span>${this.escapeHtml(p.name)}</span>
          </div>
          ${
            isCurrentTurn || isOnFire || objInfo
              ? `<div class="seat-badges">
                  ${isCurrentTurn ? `<span class="turn-pill">กำลังจั่วไพ่ตอบ</span>` : ""}
                  ${isOnFire ? `<span class="bounty-pill">🔥 ค่าหัว +80 (${p.streak} ติด)</span>` : ""}
                  ${objInfo ? `<span class="objected-pill">🔨 คัดค้าน (${(objInfo.objElapsedMs / 1000).toFixed(1)}วิ)</span>` : ""}
                 </div>`
              : ""
          }
        </div>
      `;
      })
      .join("");

    // Render Playing Card (ทรงไพ่แนวตั้ง พร้อมมุมไพ่บนซ้าย-ล่างขวากลับหัว)
    const cardInner = document.getElementById("card3dInner");
    const cardFront = document.getElementById("cardFaceFront");
    if (s.phase === "SHUFFLE") {
      cardInner.classList.remove("flipped");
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
    }

    const phaseLabel = document.getElementById("phaseLabelText");
    if (s.phase === "TURN") phaseLabel.textContent = `🎙️ คิวของ "${turnPlayer.name}"`;
    else if (s.phase === "OBJECTION") phaseLabel.textContent = `🚨 เปิดให้กด "คัดค้าน!!"`;
    else if (s.phase === "SHOWDOWN") phaseLabel.textContent = `⚔️ ดวลพิมพ์เลขแก้แข่งความไว!`;
    else if (s.phase === "GOLDEN_RUSH") phaseLabel.textContent = `✨ ไพ่ทอง! ชิงพิมพ์แข่งกันทุกคน!`;

    if (s.phase === "VERDICT" || s.phase === "SHUFFLE") {
      document.getElementById("timerStrip").style.display = "none";
    }

    this.renderActionBox(card, turnPlayer);
  },

  renderActionBox(card, turnPlayer) {
    const box = document.getElementById("actionBox");
    const s = this.state;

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
        box.innerHTML = `
          <div style="font-size:1.05rem; color:var(--gold-300); font-weight:700;">
            🎙️ ตาของคุณ! พิมพ์เลขมาตราของไพ่ <u style="color:#fff">"${this.escapeHtml(card.title)}"</u>
          </div>
          <div style="font-size:0.8rem; color:var(--text-muted); margin-top:2px;">
            ยิ่งกดส่งเร็ว คะแนนยิ่งสูงตามสัดส่วนวินาที (60 – 150 แต้ม)
          </div>
          <form onsubmit="event.preventDefault(); App.submitMyTurnAnswer();">
            <div class="answer-input-row">
              <input
                id="turnAnswerInput"
                class="section-number-input"
                type="text"
                autocomplete="off"
                placeholder="เช่น 59 หรือ 1(4)"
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
            </div>
          </form>
        `;
        setTimeout(() => document.getElementById("turnAnswerInput")?.focus(), 25);
      } else {
        box.innerHTML = `
          <div style="padding:12px;">
            <div style="font-size:1.2rem; font-weight:700; color:var(--gold-300); margin-bottom:6px;">
              ⏳ รอคำให้การจาก "${this.escapeHtml(turnPlayer.name)}"...
            </div>
            <div style="color:var(--text-muted); font-size:0.92rem;">
              นึกเลขมาตราของไพ่ใบนี้รอไว้เลย! ทันทีที่คำตอบเปิดขึ้นจอ ยิ่งกดปุ่ม <b style="color:#fca5a5;">คัดค้าน!!</b> ไว ยิ่งได้โบนัสความเร็วเพิ่ม!
            </div>
          </div>
        `;
      }
      return;
    }

    if (s.phase === "OBJECTION") {
      const isTurnOwner = turnPlayer.id === this.myPlayerId;
      const alreadyObjected = s.objectors.some((o) => o.playerId === this.myPlayerId);
      const turnSec = (s.turnElapsedMs / 1000).toFixed(1);

      const objectorChips =
        s.objectors.length > 0
          ? s.objectors
              .map(
                (o) =>
                  `<span class="objected-pill" style="font-size:0.84rem; padding:4px 10px;">🔨 ${this.escapeHtml(o.name)} (${(o.objElapsedMs / 1000).toFixed(1)}วิ)</span>`
              )
              .join(" ")
          : `<span style="color:var(--text-muted); font-size:0.84rem;">ยังไม่มีผู้ใดกดคัดค้าน...</span>`;

      box.innerHTML = `
        <div style="font-size:0.88rem; color:var(--text-muted);">
          คำให้การของ <b style="color:#fff">${this.escapeHtml(turnPlayer.name)}</b> (ใช้เวลา ${turnSec} วิ • ยังไม่เฉลย!):
        </div>
        <div class="testimony-display">
          <span>🂡</span>
          <span class="testimony-number">${this.escapeHtml(formatUserTypedSection(s.submittedAnswer))}</span>
        </div>

        <div style="margin-bottom:12px;">
          ${
            isTurnOwner
              ? `<div style="color:var(--gold-300); font-weight:600;">🤫 ถ้าไม่มีใครจับได้และคำตอบถูก คุณจะได้รับ +${s.turnEarnedIfRight} แต้ม!</div>`
              : alreadyObjected
              ? `<div style="color:#fca5a5; font-size:1.1rem; font-weight:800;">🔨 บันทึกความไวคัดค้านของคุณแล้ว! เตรียมพิมพ์เลขที่ถูกทันที!</div>`
              : `<button class="btn btn-crimson" type="button" onclick="App.triggerObjectionAction()">
                   🔨 คัดค้าน!! (Spacebar)
                 </button>`
          }
        </div>

        <div style="display:flex; flex-wrap:wrap; gap:6px; justify-content:center; align-items:center; padding-top:8px; border-top:1px solid rgba(212,175,55,0.2);">
          ${objectorChips}
        </div>
      `;
      return;
    }

    if (s.phase === "SHOWDOWN") {
      const amIObjector = s.objectors.some((o) => o.playerId === this.myPlayerId);
      const mySub = s.showdownAnswers[this.myPlayerId];

      const statusBadges = s.objectors
        .map((o) => {
          const sub = s.showdownAnswers[o.playerId];
          return `<span class="player-chip" style="border-color:${sub ? "#34d399" : "#f87171"}">
            ${sub ? `🔒 ${(sub.elapsedMs / 1000).toFixed(1)}วิ` : "⌨️ กำลังพิมพ์..."} • <b>${this.escapeHtml(o.name)}</b>
          </span>`;
        })
        .join(" ");

      box.innerHTML = `
        <div style="color:#fca5a5; font-weight:800; font-size:1.1rem; margin-bottom:2px;">
          ⚔️ คำตอบเดิม (${this.escapeHtml(formatUserTypedSection(s.submittedAnswer))}) ผิดจริง! ดวลความไวพิมพ์เลขแก้!
        </div>
        <div style="font-size:0.8rem; color:var(--text-muted); margin-bottom:8px;">
          ยิ่งพิมพ์ถูกเร็ว คะแนนยิ่งสูงตามเสี้ยววินาที (ไวสุดถึง +200 | ตามหลัง +55..120 | แก้ผิด -40)
        </div>

        ${
          amIObjector && !mySub
            ? `
            <form onsubmit="event.preventDefault(); App.submitMyShowdownAnswer();">
              <div class="answer-input-row">
                <input id="showdownInput" class="section-number-input" type="text" autocomplete="off" placeholder="พิมพ์เลขที่ถูก!" />
                <button class="btn btn-gold" type="submit" style="padding:12px 20px;">ส่งด่วน ↵</button>
              </div>
              <div class="quick-tokens">
                <button type="button" class="token-btn" onclick="App.insertQuickToken('showdownInput','1()')">ลัด: 1( )</button>
                <button type="button" class="token-btn" onclick="App.insertQuickToken('showdownInput','()')">( )</button>
                <button type="button" class="token-btn" onclick="App.insertQuickToken('showdownInput','/')">/</button>
                <button type="button" class="token-btn" onclick="App.insertQuickToken('showdownInput','ทวิ')">ทวิ</button>
              </div>
            </form>
          `
            : amIObjector && mySub
            ? `<div style="padding:10px; color:#6ee7b7; font-weight:700;">🔒 ส่งคำคัดค้านใน ${(mySub.elapsedMs / 1000).toFixed(1)} วินาทีแล้ว! รอคนอื่นส่งครบ...</div>`
            : `<div style="padding:10px; color:var(--gold-300);">👀 กำลังชมศึกดวลความไวพิมพ์เลขมาตราระหว่างผู้คัดค้าน...</div>`
        }

        <div style="display:flex; flex-wrap:wrap; gap:6px; justify-content:center; margin-top:10px;">
          ${statusBadges}
        </div>
      `;
      if (amIObjector && !mySub) {
        setTimeout(() => document.getElementById("showdownInput")?.focus(), 25);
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
                <input id="goldenInput" class="section-number-input" type="text" autocomplete="off" placeholder="พิมพ์เลขมาตรา!" />
                <button class="btn btn-gold" type="submit" style="padding:12px 20px;">ชิงตอบ ↵</button>
              </div>
              <div class="quick-tokens">
                <button type="button" class="token-btn" onclick="App.insertQuickToken('goldenInput','1()')">ลัด: 1( )</button>
                <button type="button" class="token-btn" onclick="App.insertQuickToken('goldenInput','()')">( )</button>
              </div>
            </form>
          `
            : `<div style="padding:10px; color:#fef08a; font-weight:700;">🔒 ส่งคำตอบใน ${(mySub.elapsedMs / 1000).toFixed(1)} วินาทีแล้ว! รอสรุปความไว...</div>`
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

      const subsHtml =
        v.submissions && v.submissions.length > 0
          ? `<div style="font-size:0.8rem; color:var(--text-muted); margin-bottom:6px; flex-shrink:0;">
              ความไวที่พิมพ์เข้ามา:
              ${v.submissions
                .map(
                  (sub) =>
                    `<span style="margin:0 5px; color:${sub.isCorrect ? "#6ee7b7" : "#fca5a5"};"><b>${this.escapeHtml(sub.name)}</b>: ${this.escapeHtml(sub.typed)} ${sub.isCorrect ? "✅" : "❌"}</span>`
                )
                .join(" | ")}
            </div>`
          : "";

      const isLastCard = s.cardIndex + 1 >= s.cards.length;

      box.innerHTML = `
        <div class="verdict-banner ${v.type}">
          <div style="font-size:1.14rem;">${this.escapeHtml(v.headline)}</div>
          <div style="font-size:0.82rem; font-weight:500; opacity:0.92; margin-top:2px;">${this.escapeHtml(v.subtext)}</div>
        </div>

        ${deltasHtml}
        ${subsHtml}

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
                   จั่วไพ่ใบถัดไปอัตโนมัติ (8 วิ)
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
    this.broadcastState();
  },

  /* ========================================================================
     SUMMARY VIEW (Fits 100% on single screen)
     ======================================================================== */
  renderSummaryView() {
    const sorted = [...this.state.players].sort((a, b) => b.score - a.score);
    document.getElementById("summarySubtitle").textContent =
      `${this.state.deckBadge} • ${this.state.deckTitle} (เล่นครบ ${this.state.cards.length} ใบ)`;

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
            ตอบถูก ${p.correctTurns} • ฉกไวสุด ${p.steals}${p.fastestSec !== null ? ` • เร็วสุด ${p.fastestSec}วิ` : ""}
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
      awards.push(`⚡ <b>เสือปืนไวประจำศาล:</b> ${this.escapeHtml(fastestPl.name)} (${fastestPl.fastestSec} วินาที)`);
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
     50-CARD DECK MODAL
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
    // ถ้าไม่ได้พิมพ์ค้นหา ให้แสดงเฉพาะสำรับที่เลือกอยู่ (เพื่อความลื่นไหลเมื่อมีกว่า 1,300 มาตรา) แต่ถ้าพิมพ์ค้นหา จะค้นจากทั้ง 5 หมวด!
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
          <span style="font-weight:700; font-size:0.98rem; color:#fff;">🂡 #${c.no} • <span style="color:var(--gold-300)">${this.escapeHtml(c.title)}</span></span>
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
