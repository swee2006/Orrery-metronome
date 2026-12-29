// ============================================================
// ORRERY METRONOME — 2D Adventure Puzzle Game (HTML5 Canvas)
// ============================================================

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const W = canvas.width;  // 900
const H = canvas.height; // 600

// HUD Elements
const levelBadge = document.getElementById("level-badge");
const levelTitleEl = document.getElementById("level-title");
const tempoLabel = document.getElementById("tempo-label");
const scoreText = document.getElementById("score-text");
const coresText = document.getElementById("cores-text");
const beatDots = Array.from(document.querySelectorAll(".beat-dot"));
const btnRestart = document.getElementById("btn-restart");
const btnMute = document.getElementById("btn-mute");

// Overlays
const overlayStart = document.getElementById("overlay-start");
const overlayInstructions = document.getElementById("overlay-instructions");
const overlayLevel = document.getElementById("overlay-level");
const overlayVictory = document.getElementById("overlay-victory");
const overlayFailure = document.getElementById("overlay-failure");
const overlayPause = document.getElementById("overlay-pause");
const levelCompleteMsg = document.getElementById("level-complete-msg");

function togglePause() {
  if (gameState === "playing") {
    gameState = "paused";
    overlayPause.classList.add("active");
  } else if (gameState === "paused") {
    gameState = "playing";
    overlayPause.classList.remove("active");
  }
}

function resetFullGame() {
  overlayPause.classList.remove("active");
  overlayFailure.classList.remove("active");
  overlayLevel.classList.remove("active");
  overlayVictory.classList.remove("active");

  score = 0;
  currentLevelIndex = 0;
  isSynced = false;
  syncBannerTimer = 0;
  warningTimer = 0;
  mistakes = 0;

  // Reset planetary arms
  planetaryArms[0].angle = 0.5;
  planetaryArms[1].angle = 3.6;

  // Reset all orrery nodes to initial rail positions
  const initialPositions = ["c_140_1", "c_200_4", "c_265_8", "h_top_L", "h_bot_R", "c_330_10"];
  orreryNodes.forEach((node, idx) => {
    const posId = initialPositions[idx % initialPositions.length];
    const pt = railGraph[posId];
    node.posId = posId;
    node.x = pt.x;
    node.y = pt.y;
    node.targetX = pt.x;
    node.targetY = pt.y;
  });

  loadLevel(0);
  gameState = "playing";
}

document.getElementById("btn-pause").addEventListener("click", togglePause);
document.getElementById("btn-resume").addEventListener("click", togglePause);
document.getElementById("btn-pause-restart").addEventListener("click", resetFullGame);

document.getElementById("btn-retry-fail").addEventListener("click", () => {
  overlayFailure.classList.remove("active");
  loadLevel(currentLevelIndex);
  gameState = "playing";
});

document.getElementById("btn-start").addEventListener("click", startGame);
document.getElementById("btn-instructions").addEventListener("click", () => {
  overlayStart.classList.remove("active");
  overlayInstructions.classList.add("active");
});
document.getElementById("btn-close-instructions").addEventListener("click", () => {
  overlayInstructions.classList.remove("active");
  overlayStart.classList.add("active");
});
document.getElementById("btn-next-level").addEventListener("click", nextLevel);
document.getElementById("btn-play-again").addEventListener("click", () => {
  currentLevelIndex = 0;
  overlayVictory.classList.remove("active");
  loadLevel(0);
  gameState = "playing";
});

btnRestart.addEventListener("click", () => {
  resetFullGame();
});
btnMute.addEventListener("click", toggleMute);

// ============================================================
// Web Audio Synthesizer (Clockwork Ticks & Celestial Chimes)
// ============================================================
let audioCtx = null;
let isMuted = false;

function initAudio() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }
  if (audioCtx.state === "suspended") {
    audioCtx.resume();
    // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }
}

function toggleMute() {
  isMuted = !isMuted;
  btnMute.textContent = isMuted ? "🔇" : "🔊";
}

function playTick(accent = false) {
  if (isMuted || !audioCtx) return;
  const now = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = accent ? "triangle" : "sine";
  osc.frequency.setValueAtTime(accent ? 880 : 520, now);
  osc.frequency.exponentialRampToValueAtTime(accent ? 440 : 260, now + 0.04);

  gain.gain.setValueAtTime(accent ? 0.14 : 0.07, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);

  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start(now);
  osc.stop(now + 0.055);
}

function playChime(freq = 660, duration = 0.25) {
  if (isMuted || !audioCtx) return;
  const now = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(freq, now);
  osc.frequency.exponentialRampToValueAtTime(freq * 1.5, now + duration);

  gain.gain.setValueAtTime(0.16, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start(now);
  osc.stop(now + duration);
}

function playErrorSound() {
  if (isMuted || !audioCtx) return;
  const now = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = "sawtooth";
  osc.frequency.setValueAtTime(180, now);
  osc.frequency.linearRampToValueAtTime(90, now + 0.2);

  gain.gain.setValueAtTime(0.12, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start(now);
  osc.stop(now + 0.23);
}

// ============================================================
// Input Handling
// ============================================================
const keys = {};
window.addEventListener("keydown", (e) => {
  const k = e.key.toLowerCase();
  keys[k] = true;

  if (k === "r" && gameState === "playing") {
    loadLevel(currentLevelIndex);
    // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }
  if (k === "m") {
    toggleMute();
    // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }
  if (k === " " && gameState === "playing") {
    e.preventDefault();
    attemptDash();
    // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }
  if (k === "e" && gameState === "playing") {
    interactPedestal();
    // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }
  if (k === "q" || k === "tab") {
    e.preventDefault();
    selectedNodeIndex = (selectedNodeIndex + 1) % orreryNodes.length;
    // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }
  if (k === "[" || k === "j") {
    moveSelectedNodeInDirection(-1, 0);
    // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }
  if (k === "]" || k === "l") {
    moveSelectedNodeInDirection(1, 0);
    // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }
  if (k === "u") {
    moveSelectedNodeInDirection(0, -1);
    // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }
  if (k === "n") {
    moveSelectedNodeInDirection(0, 1);
    // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }
});

window.addEventListener("keyup", (e) => {
  keys[e.key.toLowerCase()] = false;
});

// ============================================================
// Connected Circular & Horizontal Rail Network + Movable Nodes
// ============================================================
const RAIL_SLOTS = 12;
const railGraph = {}; // id -> { id, x, y, neighbors: [] }

  function addRailPoint(id, x, y) {
    if (!railGraph[id]) {
      railGraph[id] = { id, x, y, neighbors: [] };
      // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }
    return railGraph[id];
    // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }

  function connectRailPoints(idA, idB) {
    if (!railGraph[idA] || !railGraph[idB]) return;
    if (!railGraph[idA].neighbors.includes(idB)) railGraph[idA].neighbors.push(idB);
    if (!railGraph[idB].neighbors.includes(idA)) railGraph[idB].neighbors.push(idA);
    // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }

  // Build circular rails (radii 85, 140, 200, 265, 330)
  const circularRadii = [85, 140, 200, 265, 330];
  circularRadii.forEach((r) => {
    for (let i = 0; i < RAIL_SLOTS; i++) {
      const a = (i / RAIL_SLOTS) * Math.PI * 2;
      addRailPoint(`c_${r}_${i}`, W / 2 + Math.cos(a) * r, H / 2 + Math.sin(a) * r);
      // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }
    for (let i = 0; i < RAIL_SLOTS; i++) {
      const next = (i + 1) % RAIL_SLOTS;
      connectRailPoints(`c_${r}_${i}`, `c_${r}_${next}`);
      // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }
    // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  });

  // Build horizontal equator rail (y = H/2) connecting left-to-right across all circular rails
  const equatorIds = ["c_330_6", "c_265_6", "c_200_6", "c_140_6", "c_85_6", "center", "c_85_0", "c_140_0", "c_200_0", "c_265_0", "c_330_0"];
  addRailPoint("center", W / 2, H / 2);
  for (let i = 0; i < equatorIds.length - 1; i++) {
    connectRailPoints(equatorIds[i], equatorIds[i + 1]);
    // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }

  // Build upper & lower horizontal rails (y = H/2 - 140, y = H/2 + 140)
  const upperRailIds = ["h_top_L", "c_140_9", "h_top_R"];
  addRailPoint("h_top_L", W / 2 - 220, H / 2 - 140);
  addRailPoint("h_top_R", W / 2 + 220, H / 2 - 140);
  connectRailPoints("h_top_L", "c_140_9");
  connectRailPoints("c_140_9", "h_top_R");

  const lowerRailIds = ["h_bot_L", "c_140_3", "h_bot_R"];
  addRailPoint("h_bot_L", W / 2 - 220, H / 2 + 140);
  addRailPoint("h_bot_R", W / 2 + 220, H / 2 + 140);
  connectRailPoints("h_bot_L", "c_140_3");
  connectRailPoints("c_140_3", "h_bot_R");

  function createChargedNode(posId, charge, color, symbol) {
    const pt = railGraph[posId];
    return { posId, x: pt.x, y: pt.y, targetX: pt.x, targetY: pt.y, r: 12, charge, color, symbol };
    // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }

  const orreryNodes = [
  createChargedNode("c_140_1", "BLUE", "#38bdf8", "+"),
    createChargedNode("c_200_4", "RED", "#ff4d6d", "-"),
    createChargedNode("c_265_8", "YELLOW", "#facc15", "⚡"),
    createChargedNode("h_top_L", "RED", "#ff4d6d", "-"),
    createChargedNode("h_bot_R", "BLUE", "#38bdf8", "+"),
    createChargedNode("c_330_10", "YELLOW", "#facc15", "⚡")
  ];

  let selectedNodeIndex = 0;
  let draggedNode = null;
  let warningMessage = "";
  let warningTimer = 0;
  let isSynced = false;
  let syncBannerTimer = 0;

  const syncTargets = [
    { posId: "c_85_0", charge: "BLUE", color: "#38bdf8" },
    { posId: "c_140_0", charge: "BLUE", color: "#38bdf8" },
    { posId: "c_200_6", charge: "RED", color: "#ff4d6d" },
    { posId: "c_265_9", charge: "YELLOW", color: "#facc15" },
    { posId: "h_top_R", charge: "RED", color: "#ff4d6d" },
    { posId: "c_330_0", charge: "YELLOW", color: "#facc15" }
  ];

  function isWithinBeatWindow() {
    const beatInterval = 60 / bpm;
    const progress = beatTimer / beatInterval;
    return progress <= 0.35 || progress >= 0.75;
  }

  function checkSynchronization() {
    const nowSynced = syncTargets.every((target) =>
      orreryNodes.some((n) => n.posId === target.posId && n.charge === target.charge)
    );
    if (nowSynced && !isSynced) {
      if (!isWithinBeatWindow()) {
        showWarning("TIMING: Complete the final alignment ON the metronome beat!");
        return;
      }
      isSynced = true;
      isSynced = true;
      syncBannerTimer = 2.8;
      score += 250; // Synchronization accuracy bonus
      updateHud();
      playChime(880, 0.45);
      for (const t of syncTargets) {
        const pt = railGraph[t.posId];
        spawnParticles(pt.x, pt.y, t.color, 14);
        // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }
      // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  } else if (!nowSynced) {
      isSynced = false;
      // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }
    // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }

  let mistakes = 0;
  const MAX_MISTAKES = 3;

  function showWarning(msg) {
    warningMessage = msg;
    warningTimer = 2.0;
    playErrorSound();
    if (gameState === "playing") {
      mistakes++;
      if (mistakes >= MAX_MISTAKES) {
        gameState = "failed";
        overlayFailure.classList.add("active");
      }
    }
  }
    // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }

  function getRailGroup(posId) {
    if (posId.startsWith("c_")) {
      const parts = posId.split("_");
      return `c_${parts[1]}`;
      // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }
    if (posId.startsWith("h_top")) return "h_top";
    if (posId.startsWith("h_bot")) return "h_bot";
    return posId;
    // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }

  const planetaryArms = [
    { angle: 0.5, speed: 0.38, length: 335 },
    { angle: 3.6, speed: -0.26, length: 335 }
  ];

  function isPositionBlockedByArm(posId) {
    const pt = railGraph[posId];
    const dx = pt.x - W / 2;
    const dy = pt.y - H / 2;
    if (Math.hypot(dx, dy) < 30) return false;
    const posAngle = Math.atan2(dy, dx);
    for (const arm of planetaryArms) {
      let diff = Math.abs(posAngle - arm.angle) % (Math.PI * 2);
      if (diff > Math.PI) diff = Math.PI * 2 - diff;
      if (diff < 0.18) return true;
    }
    return false;
  }

  function canMoveNodeTo(movingNode, targetPosId) {
    if (isPositionBlockedByArm(targetPosId)) {
      showWarning("BLOCKED: Planetary arm is sweeping this position!");
      return false;
    }
    for (const other of orreryNodes) {
      if (other === movingNode) continue;
      if (other.posId === targetPosId) {
        showWarning("COLLISION: Rail position is already occupied!");
        return false;
        // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }
      // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }

    const targetRail = getRailGroup(targetPosId);
    for (const other of orreryNodes) {
      if (other === movingNode) continue;
      if (other.charge === movingNode.charge && getRailGroup(other.posId) === targetRail) {
        showWarning(`INVALID: Two ${movingNode.charge} nodes cannot share the same rail!`);
        return false;
        // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }
      // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }

    return true;
    // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }

  function moveSelectedNodeInDirection(dx, dy) {
    const node = orreryNodes[selectedNodeIndex];
    const current = railGraph[node.posId];
    let bestId = null;
    let bestScore = 0.25;
    for (const nId of current.neighbors) {
      const nPt = railGraph[nId];
      const vx = nPt.x - current.x;
      const vy = nPt.y - current.y;
      const len = Math.hypot(vx, vy) || 1;
      const dot = (vx / len) * dx + (vy / len) * dy;
      if (dot > bestScore) {
        bestScore = dot;
        bestId = nId;
        // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }
      // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }
    if (bestId && canMoveNodeTo(node, bestId)) {
      node.posId = bestId;
      node.targetX = railGraph[bestId].x;
      node.targetY = railGraph[bestId].y;
      checkSynchronization();
      // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }
    // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }

  function getCanvasCoords(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * W,
      y: ((e.clientY - rect.top) / rect.height) * H
      // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  };
    // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }

  canvas.addEventListener("mousedown", (e) => {
    const pos = getCanvasCoords(e);
    for (let i = 0; i < orreryNodes.length; i++) {
      const node = orreryNodes[i];
        if (Math.hypot(pos.x - node.x, pos.y - node.y) <= node.r + 8) {
          draggedNode = node;
          selectedNodeIndex = i;
          break;
          // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }
        // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }
      // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  });

  canvas.addEventListener("mousemove", (e) => {
    if (!draggedNode) return;
    const pos = getCanvasCoords(e);
    const current = railGraph[draggedNode.posId];
    let bestId = draggedNode.posId;
    let bestDist = Math.hypot(pos.x - current.x, pos.y - current.y);

    for (const nId of current.neighbors) {
      const nPt = railGraph[nId];
      const d = Math.hypot(pos.x - nPt.x, pos.y - nPt.y);
      if (d < bestDist) {
        bestDist = d;
        bestId = nId;
        // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }
      // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }

    if (bestId !== draggedNode.posId && canMoveNodeTo(draggedNode, bestId)) {
      draggedNode.posId = bestId;
      draggedNode.targetX = railGraph[bestId].x;
      draggedNode.targetY = railGraph[bestId].y;
      checkSynchronization();
      // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }
    // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  });

  window.addEventListener("mouseup", () => {
    draggedNode = null;
    // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  });

  // ============================================================
  // Game State & Metronome
  // ============================================================
  let gameState = "start"; // "start" | "playing" | "levelComplete" | "victory"
  let currentLevelIndex = 0;

  let bpm = 100;
  let baseBpm = 100;
  let beatTimer = 0;
  let beatCount = 0;      // Total beats elapsed in level
  let beatPhase = 0;      // 0..3
  let beatPulse = 0;      // 1.0 on beat, decays to 0

  let particles = [];
  let stars = Array.from({ length: 85 }, () => ({
    x: Math.random() * W,
    y: Math.random() * H,
    r: Math.random() * 1.6 + 0.4,
    alpha: Math.random() * 0.6 + 0.2,
    speed: Math.random() * 0.3 + 0.1
    // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }));

  // Player
  const player = {
    x: 100,
    y: 300,
    r: 13,
    speed: 215,
    vx: 0,
    vy: 0,
    dashTimer: 0,
    dashCooldown: 0,
    dashDirX: 1,
    dashDirY: 0,
    invulnTimer: 0
    // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  };

  // Level Data Structures
  let level = null;
  let collectedCores = 0;
  let totalCores = 0;
  let tempoSlowTimer = 0; // If > 0, BPM is halved

  // ============================================================
  // Level Definitions (4 Handcrafted Chambers)
  // ============================================================
  const LEVELS = [
    {
      name: "Tutorial: First Alignment",
      bpm: 84,
      msg: "Tutorial complete! You learned basic sliding and metronome alignment.",
      spawn: { x: 120, y: 300 },
      portal: { x: 780, y: 300, r: 22 },
      platforms: [
        { x: 60, y: 230, w: 160, h: 140 },
        { x: 370, y: 230, w: 160, h: 140 },
        { x: 680, y: 230, w: 160, h: 140 }
      ],
      bridges: [
        { x: 220, y: 265, w: 150, h: 70, activeBeats: [0, 1] },
        { x: 530, y: 265, w: 150, h: 70, activeBeats: [2, 3] }
      ],
      cores: [
        { x: 450, y: 300, collected: false }
      ],
      beams: [],
      sentinels: [],
      pedestals: [],
      movingPlatforms: []
    },
    {
      name: "First Tick",
      bpm: 96,
      msg: "You mastered the rhythm of the first chamber.",
      spawn: { x: 85, y: 300 },
      portal: { x: 815, y: 300, r: 22 },
      // Static platforms (solid floor)
      platforms: [
        { x: 40, y: 220, w: 150, h: 160 },
        { x: 350, y: 220, w: 180, h: 160 },
        { x: 700, y: 220, w: 160, h: 160 },
        { x: 390, y: 70, w: 100, h: 90 },
        { x: 390, y: 440, w: 100, h: 90 }
      ],
      // Beat-synced bridges: active when (beatPhase in activeBeats)
      bridges: [
        { x: 190, y: 265, w: 160, h: 70, activeBeats: [0, 1] },
        { x: 530, y: 265, w: 170, h: 70, activeBeats: [2, 3] },
        { x: 415, y: 160, w: 50, h: 60, activeBeats: [0, 1, 2, 3] },
        { x: 415, y: 380, w: 50, h: 60, activeBeats: [0, 1, 2, 3] }
      ],
      cores: [
        { x: 440, y: 115, collected: false },
        { x: 440, y: 485, collected: false },
        { x: 780, y: 250, collected: false }
      ],
      beams: [],
      sentinels: [],
      pedestals: [],
      movingPlatforms: [
        // 2-beat rhythmic shuttle between center-left and center-right
        {
          x: 240, y: 120, w: 90, h: 65,
          pattern: [
            { x: 240, y: 120 },
            { x: 240, y: 120 },
            { x: 560, y: 120 },
            { x: 560, y: 120 }
          ]
          // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }
      ]
      // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  },
    {
      name: "Solar Pendulum",
      bpm: 108,
      msg: "The solar beams bow to your timing.",
      spawn: { x: 90, y: 500 },
      portal: { x: 810, y: 100, r: 22 },
      platforms: [
        { x: 40, y: 430, w: 160, h: 130 },
        { x: 320, y: 430, w: 220, h: 130 },
        { x: 320, y: 230, w: 220, h: 120 },
        { x: 680, y: 40, w: 180, h: 130 },
        { x: 680, y: 230, w: 180, h: 120 }
      ],
      bridges: [
        { x: 200, y: 465, w: 120, h: 60, activeBeats: [0, 1] },
        { x: 395, y: 350, w: 70, h: 80, activeBeats: [2, 3] },
        { x: 540, y: 260, w: 140, h: 60, activeBeats: [0, 1] },
        { x: 735, y: 170, w: 70, h: 60, activeBeats: [2, 3] }
      ],
      cores: [
        { x: 430, y: 495, collected: false },
        { x: 430, y: 290, collected: false },
        { x: 770, y: 290, collected: false }
      ],
      // Solar beams fire on specific beats (warn 1 beat before)
      beams: [
        { x1: 350, y1: 430, x2: 350, y2: 560, fireBeats: [0] },
        { x1: 500, y1: 230, x2: 500, y2: 350, fireBeats: [2] }
      ],
      sentinels: [],
      pedestals: [
        { x: 120, y: 495, r: 16, label: "SLOW" }
      ],
      movingPlatforms: [
        // 4-beat square loop in upper-left void
        {
          x: 160, y: 160, w: 95, h: 65,
          pattern: [
            { x: 160, y: 160 },
            { x: 220, y: 160 },
            { x: 220, y: 240 },
            { x: 160, y: 240 }
          ]
          // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }
      ]
      // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  },
    {
      name: "Twin Orbits",
      bpm: 112,
      msg: "Even the clockwork sentinels cannot break your stride.",
      spawn: { x: 85, y: 300 },
      portal: { x: 815, y: 300, r: 22 },
      platforms: [
        { x: 40, y: 230, w: 130, h: 140 },
        { x: 250, y: 100, w: 400, h: 120 },
        { x: 250, y: 380, w: 400, h: 120 },
        { x: 730, y: 230, w: 130, h: 140 }
      ],
      bridges: [
        { x: 170, y: 130, w: 80, h: 130, activeBeats: [0, 1] },
        { x: 170, y: 340, w: 80, h: 130, activeBeats: [2, 3] },
        { x: 650, y: 130, w: 80, h: 130, activeBeats: [2, 3] },
        { x: 650, y: 340, w: 80, h: 130, activeBeats: [0, 1] }
      ],
      cores: [
        { x: 450, y: 160, collected: false },
        { x: 450, y: 440, collected: false },
        { x: 795, y: 250, collected: false }
      ],
      beams: [
        { x1: 450, y1: 100, x2: 450, y2: 220, fireBeats: [1] },
        { x1: 450, y1: 380, x2: 450, y2: 500, fireBeats: [3] }
      ],
      sentinels: [
        { x1: 280, y1: 160, x2: 620, y2: 160, speed: 120, t: 0, dir: 1, r: 12 },
        { x1: 620, y1: 440, x2: 280, y2: 440, speed: 120, t: 0, dir: 1, r: 12 }
      ],
      pedestals: []
      // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  },
    {
      name: "The Grand Orrery",
      bpm: 120,
      msg: "All celestial gears are aligned!",
      spawn: { x: 80, y: 300 },
      portal: { x: 450, y: 300, r: 24 },
      platforms: [
        { x: 35, y: 240, w: 110, h: 120 },
        { x: 220, y: 80, w: 140, h: 110 },
        { x: 540, y: 80, w: 140, h: 110 },
        { x: 220, y: 410, w: 140, h: 110 },
        { x: 540, y: 410, w: 140, h: 110 },
        { x: 380, y: 235, w: 140, h: 130 },
        { x: 755, y: 240, w: 110, h: 120 }
      ],
      bridges: [
        { x: 145, y: 120, w: 75, h: 140, activeBeats: [0, 1] },
        { x: 145, y: 340, w: 75, h: 140, activeBeats: [2, 3] },
        { x: 360, y: 110, w: 180, h: 50, activeBeats: [1, 2] },
        { x: 360, y: 440, w: 180, h: 50, activeBeats: [3, 0] },
        { x: 680, y: 120, w: 75, h: 140, activeBeats: [2, 3] },
        { x: 680, y: 340, w: 75, h: 140, activeBeats: [0, 1] },
        { x: 520, y: 270, w: 235, h: 60, activeBeats: [0, 2] }
      ],
      cores: [
        { x: 290, y: 135, collected: false },
        { x: 610, y: 135, collected: false },
        { x: 290, y: 465, collected: false },
        { x: 810, y: 300, collected: false }
      ],
      beams: [
        { x1: 450, y1: 80, x2: 450, y2: 190, fireBeats: [0] },
        { x1: 450, y1: 410, x2: 450, y2: 520, fireBeats: [2] }
      ],
      sentinels: [
        { x1: 240, y1: 465, x2: 660, y2: 465, speed: 135, t: 0, dir: 1, r: 12 }
      ],
      pedestals: [
        { x: 90, y: 300, r: 15, label: "SLOW" }
      ]
      // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }
  ];

  // ============================================================
  // Level Loading & Management
  // ============================================================
  function startGame() {
    initAudio();
    overlayStart.classList.remove("active");
    currentLevelIndex = 0;
    loadLevel(0);
    gameState = "playing";
    // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }

  function nextLevel() {
    overlayLevel.classList.remove("active");
    currentLevelIndex++;
    if (currentLevelIndex >= LEVELS.length) {
      gameState = "victory";
      overlayVictory.classList.add("active");
      playChime(880, 0.5);
      // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  } else {
      loadLevel(currentLevelIndex);
      gameState = "playing";
      // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }
    // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }

  function loadLevel(idx) {
    const template = LEVELS[idx];
    level = JSON.parse(JSON.stringify(template));

    player.x = level.spawn.x;
    player.y = level.spawn.y;
    player.vx = 0;
    player.vy = 0;
    player.dashTimer = 0;
    player.dashCooldown = 0;
    player.invulnTimer = 0.4;

    baseBpm = level.bpm;
    bpm = baseBpm;
    tempoSlowTimer = 0;
    beatTimer = 0;
    beatCount = 0;
    beatPhase = 0;
    beatPulse = 1;

    collectedCores = 0;
    totalCores = level.cores.length;
    particles = [];
    mistakes = 0;

    levelBadge.textContent = `LEVEL ${idx + 1}`;
    levelTitleEl.textContent = level.name;
    updateHud();
    // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }

  function updateHud() {
    coresText.textContent = `${collectedCores} / ${totalCores}`;
    tempoLabel.textContent = `${Math.round(bpm)} BPM`;
    beatDots.forEach((dot, i) => {
      dot.classList.toggle("active", i === beatPhase);
      dot.classList.toggle("accent", i === 0);
      // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  });
    // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }

  // ============================================================
  // Player Actions
  // ============================================================
  function attemptDash() {
    if (player.dashCooldown > 0 || player.dashTimer > 0) return;
    let dx = 0;
    let dy = 0;
    if (keys["w"] || keys["arrowup"]) dy -= 1;
    if (keys["s"] || keys["arrowdown"]) dy += 1;
    if (keys["a"] || keys["arrowleft"]) dx -= 1;
    if (keys["d"] || keys["arrowright"]) dx += 1;

    if (dx === 0 && dy === 0) {
      dx = player.dashDirX;
      dy = player.dashDirY;
      // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  } else {
      const len = Math.hypot(dx, dy);
      dx /= len;
      dy /= len;
      // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }

    player.dashDirX = dx;
    player.dashDirY = dy;
    player.dashTimer = 0.16;
    player.dashCooldown = 0.55;
    player.invulnTimer = 0.22;

    spawnParticles(player.x, player.y, "#5ce1e6", 10);
    playChime(520, 0.12);
    // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }

  function interactPedestal() {
    if (!level || !level.pedestals) return;
    for (const ped of level.pedestals) {
      const dist = Math.hypot(player.x - ped.x, player.y - ped.y);
      if (dist < ped.r + player.r + 18) {
        tempoSlowTimer = 6.0; // 6 seconds of half-speed metronome
        bpm = baseBpm * 0.5;
        spawnParticles(ped.x, ped.y, "#ffb84d", 16);
        playChime(440, 0.3);
        updateHud();
        break;
        // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }
      // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }
    // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }

  function spawnParticles(x, y, color, count = 8) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = Math.random() * 110 + 40;
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.45 + Math.random() * 0.25,
        maxLife: 0.7,
        color,
        r: Math.random() * 3 + 1.5
        // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  });
      // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }
    // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }

  // ============================================================
  // Collision & Floor Checks
  // ============================================================
  function pointInRect(px, py, r) {
    return px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
    // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }

  function isOnSolidGround(px, py) {
    for (const p of level.platforms) {
      if (pointInRect(px, py, p)) return true;
      // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }
    if (level.movingPlatforms) {
      for (const mp of level.movingPlatforms) {
        if (pointInRect(px, py, mp)) return true;
        // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }
      // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }
    for (const b of level.bridges) {
      if (b.activeBeats.includes(beatPhase) && pointInRect(px, py, b)) {
        return true;
        // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }
      // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }
    return false;
    // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }

  function distToSegment(px, py, x1, y1, x2, y2) {
    const l2 = (x2 - x1) ** 2 + (y2 - y1) ** 2;
    if (l2 === 0) return Math.hypot(px - x1, py - y1);
    let t = ((px - x1) * (x2 - x1) + (py - y1) * (y2 - y1)) / l2;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(px - (x1 + t * (x2 - x1)), py - (y1 + t * (y2 - y1)));
    // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }

  function killPlayer() {
    playErrorSound();
    spawnParticles(player.x, player.y, "#ff4d6d", 18);
    loadLevel(currentLevelIndex);
    // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }

  // ============================================================
  // Main Update Loop
  // ============================================================
  function update(dt) {
    // Update background stars
    for (const s of stars) {
      s.y += s.speed * dt * 15;
      if (s.y > H) {
        s.y = 0;
        s.x = Math.random() * W;
        // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }
      // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }

    // Warning & sync timers
  if (warningTimer > 0) {
    warningTimer -= dt;
    // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }
  if (syncBannerTimer > 0) {
    syncBannerTimer -= dt;
    // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }

  // Rotate planetary arms in opposite directions
  for (const arm of planetaryArms) {
    arm.angle = (arm.angle + arm.speed * dt) % (Math.PI * 2);
  }

  // Smoothly interpolate movable orrery nodes along connected rail positions
    for (const node of orreryNodes) {
      node.x += (node.targetX - node.x) * Math.min(1, dt * 14);
      node.y += (node.targetY - node.y) * Math.min(1, dt * 14);
      // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }

    // Update particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
      // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }

    if (gameState !== "playing") return;

    levelTime += dt;

    // Tempo slow timer
    if (tempoSlowTimer > 0) {
      tempoSlowTimer -= dt;
      if (tempoSlowTimer <= 0) {
        bpm = baseBpm;
        updateHud();
        // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }
      // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }

    // Metronome Beat
    const beatInterval = 60 / bpm;
    beatTimer += dt;
    beatPulse = Math.max(0, beatPulse - dt * 3.5);

    if (beatTimer >= beatInterval) {
      beatTimer -= beatInterval;
      beatCount++;
      beatPhase = beatCount % 4;
      beatPulse = 1.0;

      // Dynamic tempo shifts every 8 beats (unless a Tempo Pedestal slow is active)
      if (tempoSlowTimer <= 0 && beatCount > 0 && beatCount % 8 === 0) {
        const multipliers = [1.0, 1.25, 0.75];
        const mult = multipliers[(beatCount / 8) % multipliers.length];
        bpm = Math.round(baseBpm * mult);
      }

      playTick(beatPhase === 0);
      updateHud();
      // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }

    // Update moving platforms according to the metronome beat
    if (level.movingPlatforms) {
      for (const mp of level.movingPlatforms) {
        const target = mp.pattern[beatPhase % mp.pattern.length];
        const prevX = mp.x;
        const prevY = mp.y;
        mp.x += (target.x - mp.x) * Math.min(1, dt * 10);
        mp.y += (target.y - mp.y) * Math.min(1, dt * 10);

        // Carry player if standing on this moving platform
        if (pointInRect(player.x, player.y, mp)) {
          player.x += mp.x - prevX;
          player.y += mp.y - prevY;
          // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }
        // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }
      // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }

    // Player timers
    if (player.dashCooldown > 0) player.dashCooldown -= dt;
    if (player.invulnTimer > 0) player.invulnTimer -= dt;

    // Player movement
    if (player.dashTimer > 0) {
      player.dashTimer -= dt;
      const dashSpeed = 560;
      player.x += player.dashDirX * dashSpeed * dt;
      player.y += player.dashDirY * dashSpeed * dt;
      // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  } else {
      let dx = 0;
      let dy = 0;
      if (keys["w"] || keys["arrowup"]) dy -= 1;
      if (keys["s"] || keys["arrowdown"]) dy += 1;
      if (keys["a"] || keys["arrowleft"]) dx -= 1;
      if (keys["d"] || keys["arrowright"]) dx += 1;

      if (dx !== 0 || dy !== 0) {
        const len = Math.hypot(dx, dy);
        dx /= len;
        dy /= len;
        player.dashDirX = dx;
        player.dashDirY = dy;
        // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }

      player.x += dx * player.speed * dt;
      player.y += dy * player.speed * dt;
      // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }

    // Keep in bounds
    player.x = Math.max(player.r, Math.min(W - player.r, player.x));
    player.y = Math.max(player.r, Math.min(H - player.r, player.y));

    // Check void chasm fall (only if not dashing/invulnerable)
    if (player.invulnTimer <= 0 && !isOnSolidGround(player.x, player.y)) {
      killPlayer();
      return;
      // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }

    // Collect Starlight Cores
    for (const core of level.cores) {
      if (!core.collected) {
        const d = Math.hypot(player.x - core.x, player.y - core.y);
        if (d < player.r + 14) {
          core.collected = true;
          collectedCores++;
          spawnParticles(core.x, core.y, "#5ce1e6", 14);
          playChime(740 + collectedCores * 80, 0.25);
          updateHud();
          // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }
        // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }
      // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }

    // Check Solar Beams
    if (player.invulnTimer <= 0) {
      for (const beam of level.beams) {
        if (beam.fireBeats.includes(beatPhase)) {
          const d = distToSegment(player.x, player.y, beam.x1, beam.y1, beam.x2, beam.y2);
          if (d < player.r + 6) {
            killPlayer();
            return;
            // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }
          // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }
        // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }
      // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }

    // Update & Check Sentinels
    for (const s of level.sentinels) {
      const totalDist = Math.hypot(s.x2 - s.x1, s.y2 - s.y1);
      const step = (s.speed * dt) / totalDist;
      s.t += step * s.dir;
      if (s.t >= 1) {
        s.t = 1;
        s.dir = -1;
        // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  } else if (s.t <= 0) {
        s.t = 0;
        s.dir = 1;
        // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }
      const sx = s.x1 + (s.x2 - s.x1) * s.t;
      const sy = s.y1 + (s.y2 - s.y1) * s.t;

      if (player.invulnTimer <= 0 && Math.hypot(player.x - sx, player.y - sy) < player.r + s.r) {
        killPlayer();
        return;
        // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }
      // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }

    // Check Portal Exit (requires all cores AND orrery node synchronization)
    if (collectedCores >= totalCores && isSynced) {
      const dPortal = Math.hypot(player.x - level.portal.x, player.y - level.portal.y);
      if (dPortal < player.r + level.portal.r) {
        const timeBonus = Math.max(0, Math.round(500 - levelTime * 5));
        score += timeBonus;
        updateHud();
        gameState = "levelComplete";
        levelCompleteMsg.textContent = level.msg;
        overlayLevel.classList.add("active");
        playChime(880, 0.4);
        // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }
      // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }
    // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }

  // ============================================================
  // Rendering
  // ============================================================
  function draw() {
    ctx.clearRect(0, 0, W, H);

    // 1. Glowing Twinkling Starfield
    const nowSec = performance.now() * 0.002;
    for (const s of stars) {
      const twinkle = 0.65 + 0.35 * Math.sin(nowSec + s.x);
      ctx.fillStyle = `rgba(238, 242, 255, ${s.alpha * twinkle})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
      // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }

    // 2. Circular Celestial Orrery (Concentric Brass Rails, Planetary Rings & Central Clock)
    const nowMs = performance.now();
    const time = nowMs * 0.00035;
    ctx.save();
    ctx.translate(W / 2, H / 2);

    // Horizontal brass rails
    ctx.strokeStyle = `rgba(212, 168, 83, ${0.18 + beatPulse * 0.08})`;
    ctx.lineWidth = 1.6;
    // Equator rail
    ctx.beginPath();
    ctx.moveTo(-330, 0);
    ctx.lineTo(330, 0);
    ctx.stroke();
    // Upper & lower horizontal rails
    ctx.beginPath();
    ctx.moveTo(-220, -140);
    ctx.lineTo(220, -140);
    ctx.moveTo(-220, 140);
    ctx.lineTo(220, 140);
    ctx.stroke();

    // Concentric brass rails
    const rails = [85, 140, 200, 265, 330];
    rails.forEach((radius, idx) => {
      ctx.strokeStyle = `rgba(212, 168, 83, ${0.16 + beatPulse * 0.08})`;
      ctx.lineWidth = idx % 2 === 0 ? 1.8 : 1.1;
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.stroke();

      // Subtle brass degree tick marks on outer rails
      if (idx >= 2) {
        const ticks = 24;
        ctx.strokeStyle = "rgba(212, 168, 83, 0.14)";
        ctx.lineWidth = 1;
        for (let t = 0; t < ticks; t++) {
          const a = (t / ticks) * Math.PI * 2 + time * (idx % 2 === 0 ? 0.15 : -0.1);
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * (radius - 4), Math.sin(a) * (radius - 4));
          ctx.lineTo(Math.cos(a) * (radius + 4), Math.sin(a) * (radius + 4));
          ctx.stroke();
          // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }
        // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }
      // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  });

    // Central Clock Mechanism (Rotating Brass Gear + Hands)
    ctx.save();
    ctx.rotate(time * 0.8);
    ctx.strokeStyle = "rgba(212, 168, 83, 0.35)";
    ctx.fillStyle = "rgba(212, 168, 83, 0.08)";
    ctx.lineWidth = 1.6;
    const gearTeeth = 12;
    const innerR = 32;
    const outerR = 42;
    ctx.beginPath();
    for (let i = 0; i < gearTeeth * 2; i++) {
      const a = (i / (gearTeeth * 2)) * Math.PI * 2;
      const r = i % 2 === 0 ? outerR : innerR;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Beat-Synced Metronome Pendulum & 4-Beat Clock Hand
    const beatInterval = 60 / bpm;
    const beatProgress = Math.min(1, beatTimer / beatInterval);
    const pendulumAngle = Math.sin((beatCount + beatProgress) * Math.PI) * 0.55;

    // Swinging Brass Pendulum (hangs from center)
    ctx.save();
    ctx.rotate(pendulumAngle);
    ctx.strokeStyle = "rgba(212, 168, 83, 0.7)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, 68);
    ctx.stroke();

    ctx.fillStyle = beatPhase === 0 ? "#5ce1e6" : "#d4a853";
    ctx.shadowColor = beatPhase === 0 ? "#5ce1e6" : "#d4a853";
    ctx.shadowBlur = 10 + beatPulse * 10;
    ctx.beginPath();
    ctx.arc(0, 68, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 4-Beat Clock Hand (points to 12, 3, 6, 9 o'clock per beat)
    const beatHandAngle = (beatPhase * (Math.PI / 2)) - Math.PI / 2;
    ctx.strokeStyle = beatPhase === 0 ? "#5ce1e6" : "rgba(255, 184, 77, 0.85)";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(beatHandAngle) * 34, Math.sin(beatHandAngle) * 34);
    ctx.stroke();

    ctx.fillStyle = "#d4a853";
    ctx.beginPath();
    ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
    ctx.fill();

    // Orbiting Planets & Planetary Rings
    const planets = [
      { radius: 140, size: 7, color: "#5ce1e6", ring: false, speed: 1.0 },
      { radius: 200, size: 10, color: "#d4a853", ring: true, speed: -0.75 },
      { radius: 265, size: 8, color: "#ffb84d", ring: false, speed: 0.5 },
      { radius: 330, size: 12, color: "#d4a853", ring: true, speed: -0.35 }
    ];

    planets.forEach((p, idx) => {
      const angle = time * p.speed + idx * 1.7;
      const px = Math.cos(angle) * p.radius;
      const py = Math.sin(angle) * p.radius;

      ctx.save();
      ctx.translate(px, py);
      ctx.fillStyle = p.color;
      ctx.shadowColor = p.color;
      ctx.shadowBlur = 12;
      ctx.globalAlpha = 0.5;
      ctx.beginPath();
      ctx.arc(0, 0, p.size, 0, Math.PI * 2);
      ctx.fill();

      if (p.ring) {
        ctx.strokeStyle = "#d4a853";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size * 2.0, p.size * 0.65, 0.4, 0, Math.PI * 2);
        ctx.stroke();
        // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }
      ctx.restore();
      // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  });

    // Rotating Planetary Arms
    for (const arm of planetaryArms) {
      ctx.save();
      ctx.rotate(arm.angle);
      ctx.strokeStyle = "rgba(212, 168, 83, 0.45)";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(42, 0);
      ctx.lineTo(arm.length, 0);
      ctx.stroke();

      ctx.fillStyle = "#ffb84d";
      ctx.beginPath();
      ctx.arc(arm.length, 0, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Target Sync Sockets on Rails
    for (const t of syncTargets) {
      const pt = railGraph[t.posId];
      const tx = pt.x - W / 2;
      const ty = pt.y - H / 2;
      const matched = orreryNodes.some((n) => n.posId === t.posId && n.charge === t.charge);
      ctx.save();
      ctx.translate(tx, ty);
      ctx.strokeStyle = t.color;
      ctx.lineWidth = matched ? 2.5 : 1.5;
      ctx.setLineDash(matched ? [] : [4, 4]);
      ctx.beginPath();
      ctx.arc(0, 0, 17, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
      // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }

    // Movable Charged Nodes on Connected Rails
    orreryNodes.forEach((node, idx) => {
      const nx = node.x - W / 2;
      const ny = node.y - H / 2;

      ctx.save();
      ctx.translate(nx, ny);

      // Selection ring for keyboard-selected node
      if (idx === selectedNodeIndex) {
        ctx.strokeStyle = "#d4a853";
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.arc(0, 0, node.r + 5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }

      // Outer charge glow
      ctx.fillStyle = node.color;
      ctx.shadowColor = node.color;
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.arc(0, 0, node.r, 0, Math.PI * 2);
      ctx.fill();

      // Brass rim
      ctx.shadowBlur = 0;
      ctx.strokeStyle = "#d4a853";
      ctx.lineWidth = 2;
      ctx.stroke();

      // Charge symbol inside node
      ctx.fillStyle = "#070913";
      ctx.font = "bold 12px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(node.symbol, 0, 1);

      // Clear charge label above node
      ctx.fillStyle = node.color;
      ctx.font = "bold 9px sans-serif";
      ctx.fillText(node.charge, 0, -node.r - 7);
      ctx.restore();
      // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  });
    ctx.restore();

    if (!level) return;

    // 3. Platforms
    for (const p of level.platforms) {
      ctx.fillStyle = "#151c38";
      ctx.strokeStyle = "#7a5f2c";
      ctx.lineWidth = 2;
      ctx.fillRect(p.x, p.y, p.w, p.h);
      ctx.strokeRect(p.x, p.y, p.w, p.h);
      // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }

    // 3b. Rhythmic Moving Platforms
    if (level.movingPlatforms) {
      for (const mp of level.movingPlatforms) {
        ctx.save();
        ctx.fillStyle = isSynced ? "rgba(92, 225, 230, 0.24)" : "rgba(212, 168, 83, 0.16)";
        ctx.strokeStyle = isSynced ? "#5ce1e6" : "#d4a853";
        ctx.lineWidth = 2;
        if (isSynced) {
          ctx.shadowColor = "#5ce1e6";
          ctx.shadowBlur = 12;
          // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }
        ctx.fillRect(mp.x, mp.y, mp.w, mp.h);
        ctx.strokeRect(mp.x, mp.y, mp.w, mp.h);
        ctx.restore();
        // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }
      // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }

    // 4. Beat-Synced Bridges
    for (const b of level.bridges) {
      const active = b.activeBeats.includes(beatPhase);
      if (active) {
        ctx.fillStyle = "rgba(92, 225, 230, 0.18)";
        ctx.strokeStyle = "#5ce1e6";
        ctx.lineWidth = 2;
        ctx.fillRect(b.x, b.y, b.w, b.h);
        ctx.strokeRect(b.x, b.y, b.w, b.h);
        // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  } else {
        ctx.strokeStyle = "rgba(92, 225, 230, 0.2)";
        ctx.setLineDash([5, 5]);
        ctx.strokeRect(b.x, b.y, b.w, b.h);
        ctx.setLineDash([]);
        // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }
      // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }

    // 5. Tempo Pedestals
    for (const ped of level.pedestals) {
      ctx.save();
      ctx.fillStyle = tempoSlowTimer > 0 ? "#ffb84d" : "#252f54";
      ctx.strokeStyle = "#ffb84d";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(ped.x, ped.y, ped.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#eef2ff";
      ctx.font = "bold 10px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("E", ped.x, ped.y + 4);
      ctx.restore();
      // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }

    // 6. Solar Beams
    for (const beam of level.beams) {
      const firing = beam.fireBeats.includes(beatPhase);
      const warning = beam.fireBeats.includes((beatPhase + 1) % 4);
      if (firing) {
        ctx.strokeStyle = "#ff4d6d";
        ctx.lineWidth = 8;
        ctx.shadowColor = "#ff4d6d";
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.moveTo(beam.x1, beam.y1);
        ctx.lineTo(beam.x2, beam.y2);
        ctx.stroke();
        ctx.shadowBlur = 0;
        // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  } else if (warning) {
        ctx.strokeStyle = "rgba(255, 77, 109, 0.35)";
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.moveTo(beam.x1, beam.y1);
        ctx.lineTo(beam.x2, beam.y2);
        ctx.stroke();
        ctx.setLineDash([]);
        // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }
      // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }

    // 7. Starlight Cores
    for (const core of level.cores) {
      if (core.collected) continue;
      const pulse = 1 + Math.sin(performance.now() * 0.006) * 0.15;
      ctx.save();
      ctx.translate(core.x, core.y);
      ctx.scale(pulse, pulse);
      ctx.fillStyle = "#5ce1e6";
      ctx.shadowColor = "#5ce1e6";
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.moveTo(0, -11);
      ctx.lineTo(8, 0);
      ctx.lineTo(0, 11);
      ctx.lineTo(-8, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }

    // 8. Celestial Gateway (Portal Exit)
    const portalOpen = collectedCores >= totalCores && isSynced;
    ctx.save();
    ctx.translate(level.portal.x, level.portal.y);
    ctx.strokeStyle = portalOpen ? "#d4a853" : "#3a456b";
    ctx.lineWidth = 3;
    if (portalOpen) {
      ctx.shadowColor = "#d4a853";
      ctx.shadowBlur = 18;
      // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }
    ctx.beginPath();
    ctx.arc(0, 0, level.portal.r, 0, Math.PI * 2);
    ctx.stroke();

    if (portalOpen) {
      ctx.fillStyle = "rgba(212, 168, 83, 0.25)";
      ctx.fill();
      // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }
    ctx.restore();

    // 9. Clockwork Sentinels
    for (const s of level.sentinels) {
      const sx = s.x1 + (s.x2 - s.x1) * s.t;
      const sy = s.y1 + (s.y2 - s.y1) * s.t;
      ctx.fillStyle = "#ff4d6d";
      ctx.strokeStyle = "#ffb84d";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }

    // 10. Player
    ctx.save();
    ctx.translate(player.x, player.y);
    ctx.fillStyle = player.dashTimer > 0 ? "#5ce1e6" : "#eef2ff";
    ctx.strokeStyle = "#d4a853";
    ctx.lineWidth = 2.5;
    ctx.shadowColor = "#5ce1e6";
    ctx.shadowBlur = player.dashTimer > 0 ? 16 : 8;
    ctx.beginPath();
    ctx.arc(0, 0, player.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // 11. Particles
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
      // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }
    ctx.globalAlpha = 1;

    // 12. Invalid Movement Warning Banner
    if (warningTimer > 0 && warningMessage) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, warningTimer * 1.5);
      ctx.fillStyle = "rgba(255, 77, 109, 0.2)";
      ctx.strokeStyle = "#ff4d6d";
      ctx.lineWidth = 1.5;
      const bw = 440;
      const bh = 34;
      const bx = (W - bw) / 2;
      const by = 18;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#ff4d6d";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(warningMessage, W / 2, by + bh / 2);
      ctx.restore();
      // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }
    // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }

  // ============================================================
  // Game Loop
  // ============================================================
  let lastTime = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;

    update(dt);
    draw();
    requestAnimationFrame(loop);
    // 13. Synchronization Success Banner
    if (syncBannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, syncBannerTimer * 1.5);
      ctx.fillStyle = "rgba(92, 225, 230, 0.2)";
      ctx.strokeStyle = "#5ce1e6";
      ctx.lineWidth = 1.5;
      const bw = 380;
      const bh = 36;
      const bx = (W - bw) / 2;
      const by = 60;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);

      ctx.fillStyle = "#5ce1e6";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("✦ TEMPO SYNCHRONIZED! Platforms Aligned ✦", W / 2, by + bh / 2);
      ctx.restore();
    }
  }

  requestAnimationFrame(loop);
