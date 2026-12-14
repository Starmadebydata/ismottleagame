(() => {
  "use strict";

  // --- Safe GA4 Event Helper & Deterministic UTC Daily Seed Engine ---
  function trackEvent(eventName, eventParams = {}) {
    try {
      if (typeof window.gtag === "function") {
        window.gtag("event", eventName, eventParams);
      } else if (Array.isArray(window.dataLayer)) {
        window.dataLayer.push({ event: eventName, ...eventParams });
      }
    } catch {
      // Ignore analytics blocked environments
    }
  }

  function hashSeed(str) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function getUtcDailyInfo() {
    const now = new Date();
    const yyyy = now.getUTCFullYear();
    const mm = String(now.getUTCMonth() + 1).padStart(2, "0");
    const dd = String(now.getUTCDate()).padStart(2, "0");
    const dateStr = `${yyyy}-${mm}-${dd}`;
    const epochMs = Date.UTC(2026, 10, 15); // 2026-11-15 = Day #1
    const todayMs = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
    const dayNum = Math.max(1, Math.floor((todayMs - epochMs) / 86400000) + 1);
    const biomeOrder = ["daylight", "forest", "tidepool", "ember"];
    const biomeKey = biomeOrder[(dayNum - 1) % biomeOrder.length];
    return { dateStr, dayNum, seed: hashSeed(`mottle-daily-${dateStr}`), biomeKey };
  }

  const DAILY_INFO = getUtcDailyInfo();

  // --- Tabs (Hide & Seek vs Word Challenge) + URL Scope Sync ---
  const tabArcade = document.getElementById("tab-arcade");
  const tabWord = document.getElementById("tab-word");
  const panelArcade = document.getElementById("panel-arcade");
  const panelWord = document.getElementById("panel-word");
  const arcadeControls = document.getElementById("arcade-controls");
  const jumpWordBtn = document.getElementById("jump-word-mode");
  const mobileJumpWordBtn = document.getElementById("mobile-jump-word");
  const mobileJumpArcadeBtn = document.getElementById("mobile-jump-arcade");
  const btnShareScope = document.getElementById("btn-share-scope");
  const scopeToast = document.getElementById("scope-toast");
  const stageShell = document.querySelector(".stage-shell");
  const btnFullscreen = document.getElementById("btn-fullscreen");

  const tabs = [tabArcade, tabWord];
  const panels = [panelArcade, panelWord];
  let currentMode = "arcade";
  let currentBiome = "daylight";
  let canvasInViewport = true;

  function syncUrlScope(pushHistory = false) {
    try {
      const url = new URL(window.location.href);
      if (currentBiome && currentBiome !== "daylight") {
        url.searchParams.set("biome", currentBiome);
      } else {
        url.searchParams.delete("biome");
      }
      if (currentMode === "word") {
        url.searchParams.set("mode", "word");
      } else {
        url.searchParams.delete("mode");
      }
      if (pushHistory) {
        window.history.replaceState(null, "", url.toString());
      }
    } catch {
      // Ignore restricted URL environments
    }
  }

  function selectTab(targetTab, focusTab = false, updateUrl = true) {
    if (!tabArcade || !tabWord) return;
    currentMode = targetTab === tabWord ? "word" : "arcade";
    tabs.forEach((tab, idx) => {
      if (!tab || !panels[idx]) return;
      const active = tab === targetTab;
      tab.setAttribute("aria-selected", String(active));
      panels[idx].hidden = active ? false : "until-found";
    });
    if (arcadeControls) arcadeControls.hidden = targetTab !== tabArcade;
    if (focusTab && targetTab) targetTab.focus();
    if (updateUrl) syncUrlScope(true);
    syncLoopActivity();
  }

  if (tabArcade && tabWord) {
    tabs.forEach((tab) => {
      tab.addEventListener("click", () => selectTab(tab));
      tab.addEventListener("keydown", (e) => {
        if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
          e.preventDefault();
          const next = tab === tabArcade ? tabWord : tabArcade;
          selectTab(next, true);
        }
      });
    });
  }

  document.addEventListener("beforematch", (e) => {
    const panel = e.target.closest('[role="tabpanel"]');
    if (!panel) return;
    const targetTab = panel === panelWord ? tabWord : tabArcade;
    selectTab(targetTab);
  });

  if (jumpWordBtn) {
    jumpWordBtn.addEventListener("click", () => {
      selectTab(tabWord);
      document.getElementById("play").scrollIntoView({ behavior: "smooth" });
    });
  }

  if (mobileJumpWordBtn) {
    mobileJumpWordBtn.addEventListener("click", () => {
      selectTab(tabWord);
      document.getElementById("play").scrollIntoView({ behavior: "smooth" });
    });
  }

  if (mobileJumpArcadeBtn) {
    mobileJumpArcadeBtn.addEventListener("click", () => {
      selectTab(tabArcade);
    });
  }

  // Fullscreen Cinema Toggle
  if (btnFullscreen && stageShell) {
    btnFullscreen.addEventListener("click", async () => {
      try {
        if (!document.fullscreenElement) {
          await stageShell.requestFullscreen();
        } else {
          await document.exitFullscreen();
        }
      } catch {
        // Ignore if fullscreen blocked
      }
    });
    document.addEventListener("fullscreenchange", () => {
      const isFs = Boolean(document.fullscreenElement);
      btnFullscreen.setAttribute("aria-pressed", String(isFs));
      btnFullscreen.textContent = isFs ? "Exit Full" : "Fullscreen";
    });
  }

  // --- Hero Cutaway Pointer Spotlight & 3-State Vector Telemetry HUD ---
  const heroStage = document.getElementById("hero-cutaway-stage");
  if (heroStage) {
    let stageRect = heroStage.getBoundingClientRect();
    if ("ResizeObserver" in window) {
      new ResizeObserver(() => {
        stageRect = heroStage.getBoundingClientRect();
      }).observe(heroStage);
    }
    heroStage.addEventListener("pointermove", (e) => {
      if (!stageRect.width || !stageRect.height) return;
      const x = ((e.clientX - stageRect.left) / stageRect.width) * 100;
      const y = ((e.clientY - stageRect.top) / stageRect.height) * 100;
      heroStage.style.setProperty("--mx", `${x.toFixed(1)}%`);
      heroStage.style.setProperty("--my", `${y.toFixed(1)}%`);
    });
  }

  const HERO_HUD_STATES = {
    ghost: {
      camoPct: 94,
      camoText: "94%",
      camoColor: "#34d399",
      alertPct: 8,
      alertText: "08%",
      alertColor: "#f5c451",
      outcome: "+75 Ghost Stealth Armed",
      svgLabel: "CAMO 94% • GHOST HIDDEN",
      coneStroke: "#f5c451",
      ringStroke: "#34d399",
      labelFill: "#a7f3d0"
    },
    sprint: {
      camoPct: 28,
      camoText: "28%",
      camoColor: "#f59e0b",
      alertPct: 66,
      alertText: "66%",
      alertColor: "#f87171",
      outcome: "Combo x4 (+400 / Firefly)",
      svgLabel: "CAMO 28% • SPRINTING x4",
      coneStroke: "#f87171",
      ringStroke: "#f59e0b",
      labelFill: "#fde68a"
    },
    queen: {
      camoPct: 84,
      camoText: "84%",
      camoColor: "#38bdf8",
      alertPct: 14,
      alertText: "14%",
      alertColor: "#38bdf8",
      outcome: "Queen +1♥ • -40% Alert Vent",
      svgLabel: "QUEEN CAUGHT • -40% ALERT",
      coneStroke: "#38bdf8",
      ringStroke: "#38bdf8",
      labelFill: "#bae6fd"
    }
  };

  document.querySelectorAll("[data-hero-hud]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const st = HERO_HUD_STATES[btn.dataset.heroHud];
      if (!st) return;
      document.querySelectorAll("[data-hero-hud]").forEach((b) => {
        const active = b === btn;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-pressed", String(active));
      });
      const camoReadout = document.getElementById("hero-camo-readout");
      const camoFill = document.getElementById("hero-camo-fill");
      const alertReadout = document.getElementById("hero-alert-readout");
      const alertFill = document.getElementById("hero-alert-fill");
      const outcomeReadout = document.getElementById("hero-outcome-readout");
      const svgLabel = document.getElementById("hero-svg-label");
      const svgCone = document.getElementById("hero-svg-cone");
      const svgRing = document.getElementById("hero-svg-ring");
      const svgDot = document.getElementById("hero-svg-dot");
      const svgLeader = document.getElementById("hero-svg-leader");
      const svgPill = document.getElementById("hero-svg-pill");

      if (camoReadout) camoReadout.textContent = st.camoText;
      if (camoFill) {
        camoFill.style.width = `${st.camoPct}%`;
        camoFill.style.background = st.camoColor;
      }
      if (alertReadout) alertReadout.textContent = st.alertText;
      if (alertFill) {
        alertFill.style.width = `${st.alertPct}%`;
        alertFill.style.background = st.alertColor;
      }
      if (outcomeReadout) outcomeReadout.textContent = st.outcome;
      if (svgLabel) {
        svgLabel.textContent = st.svgLabel;
        svgLabel.setAttribute("fill", st.labelFill);
      }
      if (svgCone) svgCone.setAttribute("stroke", st.coneStroke);
      if (svgRing) svgRing.setAttribute("stroke", st.ringStroke);
      if (svgDot) svgDot.setAttribute("fill", st.ringStroke);
      if (svgLeader) svgLeader.setAttribute("stroke", st.ringStroke);
      if (svgPill) svgPill.setAttribute("stroke", st.ringStroke);
    });
  });

  // --- 4 Biomes Configuration (Visuals + Tactical Terrain Identity) ---
  const THEME_KEY = "mottle_theme_v1";
  const BIOMES = {
    daylight: {
      label: "Daylight Canopy",
      perkText: "Fern Sanctuaries: 1.6x Camo • Dry Twigs: Sound Ripple",
      coverName: "Fern Sanctuary",
      hazardName: "Dry Twig Patch",
      hazardKind: "ripple",
      base: "#1f3526",
      patches: ["#284431", "#33563c", "#3f6544", "#2a4438", "#4b6b41", "#345142", "#223a2c"],
      vein: "rgba(187, 247, 208, 0.09)",
      speckle: "rgba(251, 191, 36, 0.16)",
      accent: "#fbbf24",
      coverFill: "#2f6b47",
      coverLeaf: "#52b788",
      hazardColor: "#d97706",
      ambientColor: "rgba(253, 230, 138, 0.22)",
      stroke: "rgba(110, 231, 183, 0.72)"
    },
    forest: {
      label: "Midnight Moss",
      perkText: "Spore Rings: 1.7x Camo Mist • Twig Litter: Sound Ripple",
      coverName: "Spore Grove",
      hazardName: "Mossy Twigs",
      hazardKind: "ripple",
      base: "#0b1812",
      patches: ["#10241b", "#173426", "#1f4332", "#14272e", "#223726", "#2a3b23", "#111e17"],
      vein: "rgba(52, 211, 153, 0.08)",
      speckle: "rgba(52, 211, 153, 0.13)",
      accent: "#f5c451",
      coverFill: "#144534",
      coverLeaf: "#34d399",
      hazardColor: "#eab308",
      ambientColor: "rgba(110, 231, 183, 0.2)",
      stroke: "rgba(52, 211, 153, 0.68)"
    },
    tidepool: {
      label: "Abyssal Tidepool",
      perkText: "Kelp Canopies: 1.6x Camo • Shallow Pools: Splash Ripple",
      coverName: "Kelp Canopy",
      hazardName: "Ripple Shallows",
      hazardKind: "splash",
      base: "#071420",
      patches: ["#0b1e30", "#102c43", "#143a52", "#0d303c", "#174351", "#193149", "#0a1a29"],
      vein: "rgba(125, 211, 252, 0.09)",
      speckle: "rgba(56, 189, 248, 0.15)",
      accent: "#38bdf8",
      coverFill: "#0f4c5c",
      coverLeaf: "#2dd4bf",
      hazardColor: "#7dd3fc",
      ambientColor: "rgba(125, 211, 252, 0.22)",
      stroke: "rgba(45, 212, 191, 0.7)"
    },
    ember: {
      label: "Ember Terrarium",
      perkText: "Basalt Shelters: 1.6x Camo • Thermal Vents: +28% Speed Surge",
      coverName: "Basalt Shelter",
      hazardName: "Thermal Fissure",
      hazardKind: "thermal",
      base: "#150b09",
      patches: ["#23110d", "#321811", "#421f15", "#29171b", "#391f15", "#492818", "#1c0d0a"],
      vein: "rgba(251, 146, 60, 0.1)",
      speckle: "rgba(251, 146, 60, 0.16)",
      accent: "#fb923c",
      coverFill: "#3b231c",
      coverLeaf: "#f59e0b",
      hazardColor: "#fb7185",
      ambientColor: "rgba(251, 146, 60, 0.24)",
      stroke: "rgba(251, 191, 36, 0.7)"
    }
  };

  const params = new URLSearchParams(window.location.search);
  const queryBiome = params.get("biome");
  const queryMode = params.get("mode");
  const savedTheme = localStorage.getItem(THEME_KEY);

  const canvas = document.getElementById("mottle-canvas");
  const isDailyArena = Boolean(
    (canvas && canvas.dataset.dailySeed === "true") || params.get("daily") === "1"
  );
  let seededPrng = mulberry32(DAILY_INFO.seed);
  function reseedDaily(stepOffset = 0) {
    seededPrng = mulberry32((DAILY_INFO.seed + Math.imul(stepOffset, 2654435761)) >>> 0);
  }
  function arenaRand() {
    return isDailyArena ? seededPrng() : Math.random();
  }

  currentBiome =
    queryBiome && BIOMES[queryBiome]
      ? queryBiome
      : isDailyArena
        ? DAILY_INFO.biomeKey
        : savedTheme && BIOMES[savedTheme]
          ? savedTheme
          : "daylight";

  const biomeBtns = document.querySelectorAll("[data-biome-pick]");
  const arenaPerkPill = document.getElementById("arena-perk-pill");

  let syncLoopActivity = () => {};
  let regenerateArenaOnTheme = null;

  function applyTheme(name, regen = true, updateUrl = false) {
    if (!BIOMES[name]) return;
    currentBiome = name;
    document.body.dataset.biome = name;
    localStorage.setItem(THEME_KEY, name);
    biomeBtns.forEach((b) => {
      const active = b.dataset.biomePick === name;
      b.classList.toggle("is-active", active);
      b.setAttribute("aria-pressed", String(active));
    });
    if (arenaPerkPill) {
      arenaPerkPill.textContent = BIOMES[name].perkText;
    }
    if (regen && typeof regenerateArenaOnTheme === "function") {
      regenerateArenaOnTheme(name);
    }
    if (updateUrl) syncUrlScope(true);
  }

  biomeBtns.forEach((btn) => {
    btn.addEventListener("click", () => applyTheme(btn.dataset.biomePick, true, true));
  });
  applyTheme(currentBiome, false, false);

  if (btnShareScope) {
    btnShareScope.addEventListener("click", async () => {
      syncUrlScope(true);
      const shareUrl = window.location.href;
      trackEvent("share_click", { share_type: "arena_link", biome: currentBiome });
      try {
        await navigator.clipboard.writeText(shareUrl);
        if (scopeToast) scopeToast.textContent = "Copied arena link!";
      } catch {
        if (scopeToast) scopeToast.textContent = "URL updated in address bar";
      }
      window.setTimeout(() => {
        if (scopeToast) scopeToast.textContent = "";
      }, 2400);
    });
  }

  // --- HiDPI Canvas & Dual Offscreen Terrain Buffers ---
  if (canvas) {
  const ctx = canvas.getContext("2d");
  const arenaFloats = document.querySelector(".arena-hud-floats");
  const overlay = document.getElementById("arena-overlay");
  const overlayGrade = document.getElementById("overlay-grade");
  const overlayTitle = document.getElementById("overlay-title");
  const overlayDesc = document.getElementById("overlay-desc");
  const btnStart = document.getElementById("btn-start");
  const btnShare = document.getElementById("btn-share");
  const shareFeedback = document.getElementById("share-feedback");
  const btnPause = document.getElementById("btn-pause");
  const btnRestart = document.getElementById("btn-restart");
  const btnSound = document.getElementById("btn-sound");
  const btnDash = document.getElementById("btn-dash");
  const dashLabel = document.getElementById("dash-label");

  const hudRound = document.getElementById("hud-round");
  const hudLives = document.getElementById("hud-lives");
  const hudScore = document.getElementById("hud-score");
  const hudCombo = document.getElementById("hud-combo");
  const hudBest = document.getElementById("hud-best");
  const hudCamoText = document.getElementById("hud-camo-text");
  const hudCamoBar = document.getElementById("hud-camo-bar");
  const hudAlertText = document.getElementById("hud-alert-text");
  const hudAlertBar = document.getElementById("hud-alert-bar");
  const mobileStickyBest = document.getElementById("mobile-sticky-best");

  let W = 960;
  let H = 540;
  const DPR = Math.min(window.devicePixelRatio || 1, 2);
  const BEST_KEY = "mottle_hide_seek_best_v2";

  // High-resolution render canvas + 1x pixel sampling canvas
  const terrainRenderCanvas = document.createElement("canvas");
  const trCtx = terrainRenderCanvas.getContext("2d");

  const terrainSampleCanvas = document.createElement("canvas");
  const tsCtx = terrainSampleCanvas.getContext("2d", { willReadFrequently: true });
  let terrainPixels = null;

  function syncArenaDimensions(regen = false) {
    const isMobileArena = window.matchMedia("(max-width: 760px)").matches;
    const nextW = isMobileArena ? 680 : 960;
    const nextH = isMobileArena ? 640 : 540;
    const changed =
      nextW !== W ||
      nextH !== H ||
      canvas.width !== nextW * DPR ||
      terrainSampleCanvas.width !== nextW;
    if (!changed) return;

    W = nextW;
    H = nextH;
    canvas.width = W * DPR;
    canvas.height = H * DPR;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

    terrainRenderCanvas.width = W * DPR;
    terrainRenderCanvas.height = H * DPR;
    terrainSampleCanvas.width = W;
    terrainSampleCanvas.height = H;

    player.x = Math.max(30, Math.min(W - 30, state === "ready" ? W / 2 : player.x));
    player.y = Math.max(30, Math.min(H - 30, state === "ready" ? H / 2 : player.y));

    if (regen) {
      initAmbientMotes();
      generateTerrain();
      buildTacticalZones(round);
      render();
    }
  }

  function drawOrganicLichenPatch(c, cx, cy, rx, ry, rot, fill) {
    c.save();
    c.translate(cx, cy);
    c.rotate(rot);
    c.beginPath();
    const lobes = 10;
    for (let k = 0; k <= lobes; k++) {
      const a = (k / lobes) * Math.PI * 2;
      const wobble = 0.76 + 0.3 * Math.sin(k * 2.9 + cx * 0.04) + 0.1 * Math.cos(k * 4.1 + cy * 0.03);
      const px = Math.cos(a) * rx * wobble;
      const py = Math.sin(a) * ry * wobble;
      if (k === 0) c.moveTo(px, py);
      else c.lineTo(px, py);
    }
    c.closePath();
    c.fillStyle = fill;
    c.fill();
    c.restore();
  }

  function generateTerrain() {
    const b = BIOMES[currentBiome];
    trCtx.setTransform(DPR, 0, 0, DPR, 0, 0);
    trCtx.fillStyle = b.base;
    trCtx.fillRect(0, 0, W, H);

    // Layered organic mottled patches
    for (let i = 0; i < 175; i++) {
      const x = arenaRand() * W;
      const y = arenaRand() * H;
      const rx = 24 + arenaRand() * 84;
      const ry = 18 + arenaRand() * 64;
      trCtx.globalAlpha = 0.42 + arenaRand() * 0.36;
      drawOrganicLichenPatch(
        trCtx,
        x,
        y,
        rx,
        ry,
        arenaRand() * Math.PI,
        b.patches[i % b.patches.length]
      );
    }
    trCtx.globalAlpha = 1;

    // Botanical / tidal / basalt contour veins
    trCtx.strokeStyle = b.vein;
    trCtx.lineWidth = 1.2;
    for (let v = 0; v < 48; v++) {
      const sx = arenaRand() * W;
      const sy = arenaRand() * H;
      const ang = arenaRand() * Math.PI * 2;
      const len = 24 + arenaRand() * 58;
      trCtx.beginPath();
      trCtx.moveTo(sx, sy);
      trCtx.quadraticCurveTo(
        sx + Math.cos(ang + 0.45) * (len * 0.55),
        sy + Math.sin(ang + 0.45) * (len * 0.55),
        sx + Math.cos(ang) * len,
        sy + Math.sin(ang) * len
      );
      trCtx.stroke();
    }

    // Fine mineral & bioluminescent spore grain
    for (let i = 0; i < 340; i++) {
      trCtx.beginPath();
      trCtx.arc(arenaRand() * W, arenaRand() * H, 0.9 + arenaRand() * 2.4, 0, Math.PI * 2);
      trCtx.fillStyle = i % 2 === 0 ? b.speckle : "rgba(0, 0, 0, 0.22)";
      trCtx.fill();
    }

    // Soft natural canopy edge vignette
    const vig = trCtx.createRadialGradient(W / 2, H / 2, H * 0.34, W / 2, H / 2, W * 0.62);
    vig.addColorStop(0, "rgba(0, 0, 0, 0)");
    vig.addColorStop(1, "rgba(0, 0, 0, 0.32)");
    trCtx.fillStyle = vig;
    trCtx.fillRect(0, 0, W, H);

    // Sync 1x pixel buffer for O(1) RGB camouflage sampling
    tsCtx.clearRect(0, 0, W, H);
    tsCtx.drawImage(terrainRenderCanvas, 0, 0, W, H);
    terrainPixels = tsCtx.getImageData(0, 0, W, H).data;
  }

  function sampleTerrainRGB(x, y) {
    if (!terrainPixels) return [24, 52, 38];
    const px = Math.max(0, Math.min(W - 1, Math.round(x)));
    const py = Math.max(0, Math.min(H - 1, Math.round(y)));
    const idx = (py * W + px) * 4;
    return [terrainPixels[idx], terrainPixels[idx + 1], terrainPixels[idx + 2]];
  }

  // --- Harmonic Pentatonic WebAudio Sound Synthesizer ---
  let soundEnabled = false;
  let audioCtx = null;
  const PENTATONIC_HZ = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];

  function ensureAudio() {
    if (!soundEnabled) return null;
    try {
      if (!audioCtx) {
        const AudioCtor = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtor) return null;
        audioCtx = new AudioCtor();
      }
      if (audioCtx.state === "suspended") audioCtx.resume();
      return audioCtx;
    } catch {
      return null;
    }
  }

  function playTone(freq, duration, type = "sine", gainVal = 0.075, slideTo = 0) {
    const ac = ensureAudio();
    if (!ac) return;
    try {
      const now = ac.currentTime;
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (slideTo > 0) {
        osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
      }
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(gainVal, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(now);
      osc.stop(now + duration + 0.01);
    } catch {
      // Ignore audio errors
    }
  }

  function playComboPluck(comboLevel) {
    const root = PENTATONIC_HZ[Math.min(comboLevel - 1, PENTATONIC_HZ.length - 1)];
    playTone(root, 0.16, "triangle", 0.08);
    playTone(root * 1.5, 0.1, "sine", 0.035);
  }

  function playChord(freqs, dur = 0.24) {
    freqs.forEach((f, idx) => {
      window.setTimeout(() => playTone(f, dur, "triangle", 0.06), idx * 45);
    });
  }

  // --- Core Game State & Entities ---
  let state = "ready";
  let round = 1;
  let lives = 3;
  let score = 0;
  let combo = 1;
  let comboTimer = 0;
  let ghostCount = 0;
  let roundGhostCount = 0;
  let roundTookDamage = false;
  let best = Number(localStorage.getItem(BEST_KEY) || 0);
  let lastTime = 0;
  let animClock = 0;
  let rafId = 0;
  let screenShake = 0;
  let waveBanner = { text: "", sub: "", life: 0 };

  const player = {
    x: W / 2,
    y: H / 2,
    r: 15,
    speed: 248,
    camo: 100,
    alert: 0,
    moving: false,
    inCover: false,
    angle: 0,
    moveRatio: 0,
    dashTimer: 0,
    dashCooldown: 0,
    dashVx: 0,
    dashVy: 0,
    invulnTimer: 0,
    thermalTimer: 0,
    rippleCooldown: 0
  };

  let coverZones = [];
  let hazardZones = [];
  let ambientMotes = [];
  let fireflies = [];
  let queen = null;
  let queenCooldown = 6;
  let seekers = [];
  let ripples = [];
  let afterimages = [];
  let particles = [];
  let popups = [];

  const pointer = { active: false, x: W / 2, y: H / 2, lastTapAt: 0 };
  const keys = new Set();

  function initAmbientMotes() {
    ambientMotes = [];
    for (let i = 0; i < 26; i++) {
      ambientMotes.push({
        x: Math.random() * W,
        y: Math.random() * H,
        vx: (Math.random() - 0.5) * 16,
        vy: -6 - Math.random() * 14,
        r: 1.2 + Math.random() * 2.2,
        phase: Math.random() * Math.PI * 2
      });
    }
  }

  function buildTacticalZones(waveNum) {
    coverZones = [];
    hazardZones = [];
    const coverCount = Math.min(3 + (waveNum >= 3 ? 1 : 0), 4);
    for (let i = 0; i < coverCount; i++) {
      const sectorX = ((i + 0.5) / coverCount) * (W - 220) + 110 + (arenaRand() - 0.5) * 70;
      const sectorY = (i % 2 === 0 ? 0.3 : 0.7) * (H - 150) + 75 + (arenaRand() - 0.5) * 70;
      coverZones.push({
        x: Math.max(85, Math.min(W - 85, sectorX)),
        y: Math.max(85, Math.min(H - 85, sectorY)),
        r: 44 + arenaRand() * 10,
        seed: arenaRand() * Math.PI * 2,
        rustle: 0
      });
    }

    const hazardCount = Math.min(2 + Math.floor(waveNum / 3), 3);
    for (let j = 0; j < hazardCount; j++) {
      let hx = 140 + arenaRand() * (W - 280);
      let hy = 100 + arenaRand() * (H - 200);
      for (const cz of coverZones) {
        if (Math.hypot(hx - cz.x, hy - cz.y) < cz.r + 56) {
          hx = W - hx;
          hy = H - hy;
        }
      }
      hazardZones.push({
        x: Math.max(90, Math.min(W - 90, hx)),
        y: Math.max(90, Math.min(H - 90, hy)),
        r: 34 + arenaRand() * 8,
        seed: arenaRand() * Math.PI * 2
      });
    }
  }

  function broadcastBestScore() {
    window.dispatchEvent(new CustomEvent("mottle:bestscore", { detail: { best } }));
  }

  window.addEventListener("mottle:bestscore", (e) => {
    if (mobileStickyBest && e.detail) {
      mobileStickyBest.textContent = `Best: ${Number(e.detail.best || 0).toLocaleString()} pts`;
    }
  });

  function addPopup(x, y, text, color, big = false) {
    popups.push({ x, y, text, color, life: 1.1, big });
  }

  function burstParticles(x, y, color, count = 12, speedScale = 1) {
    for (let p = 0; p < count; p++) {
      const ang = (Math.PI * 2 * p) / count + Math.random() * 0.35;
      const spd = (45 + Math.random() * 90) * speedScale;
      particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        r: 2 + Math.random() * 2.2,
        life: 0.48 + Math.random() * 0.18,
        color
      });
    }
  }

  function emitRipple(x, y, color, attractSeekers = true) {
    ripples.push({ x, y, r: 10, maxR: 115, alpha: 0.85, color });
    if (attractSeekers) {
      for (const s of seekers) {
        const d = Math.hypot(s.x - x, s.y - y);
        if (d < 320) {
          s.investigateX = x;
          s.investigateY = y;
          s.investigateTimer = 2.4;
        }
      }
    }
  }

  function toArenaCoords(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * W,
      y: ((clientY - rect.top) / rect.height) * H
    };
  }

  const WAVE_SUBTITLES = [
    "Snatch fireflies & freeze inside Sanctuary Cover",
    "Watch for golden Prism Sparks that magnetize nearby swarms",
    "Twin-Beam Lighthouse Sweepers join the patrol",
    "Acoustic Tracker Wardens now investigate twig & water ripples",
    "High-density bioluminescent swarm surge!"
  ];

  function spawnWave(waveNum) {
    if (isDailyArena) reseedDaily(waveNum * 97);
    buildTacticalZones(waveNum);
    roundGhostCount = 0;
    roundTookDamage = false;

    fireflies = [];
    const count = Math.min(6 + waveNum * 2, 18);
    for (let i = 0; i < count; i++) {
      let fx, fy;
      let tries = 0;
      do {
        fx = 52 + arenaRand() * (W - 104);
        fy = 52 + arenaRand() * (H - 104);
        tries++;
      } while (Math.hypot(fx - player.x, fy - player.y) < 115 && tries < 10);

      const isPrism = waveNum >= 2 && i === 0;
      fireflies.push({
        homeX: fx,
        homeY: fy,
        x: fx,
        y: fy,
        phase: arenaRand() * Math.PI * 2,
        orbitR: 6 + arenaRand() * 11,
        orbitSpd: (0.9 + arenaRand() * 0.8) * (i % 2 === 0 ? 1 : -1),
        r: isPrism ? 8.5 : 7,
        kind: isPrism ? "prism" : "normal"
      });
    }

    seekers = [];
    const seekerCount = Math.min(2 + Math.floor(waveNum / 2), 6);
    for (let i = 0; i < seekerCount; i++) {
      const angle = (Math.PI * 2 * i) / seekerCount;
      const sx = W * (0.18 + 0.64 * (i % 2 === 0 ? 0.22 : 0.78)) + (arenaRand() - 0.5) * 110;
      const sy = H * (0.22 + 0.56 * (i % 2)) + (arenaRand() - 0.5) * 90;

      let archetype = "lantern";
      if (waveNum >= 3 && i === 1) archetype = "twin";
      else if (waveNum >= 4 && i === seekerCount - 1) archetype = "tracker";

      const baseSpeed = archetype === "twin" ? 34 + waveNum * 6 : 48 + waveNum * 8.5;
      seekers.push({
        archetype,
        x: Math.max(64, Math.min(W - 64, sx)),
        y: Math.max(64, Math.min(H - 64, sy)),
        vx: Math.cos(angle) * baseSpeed,
        vy: Math.sin(angle) * baseSpeed,
        lookAngle: arenaRand() * Math.PI * 2,
        turnSpeed:
          (archetype === "twin" ? 0.85 : 0.65 + arenaRand() * 0.5 + waveNum * 0.06) *
          (i % 2 === 0 ? 1 : -1),
        coneRange: archetype === "twin" ? 168 + Math.min(waveNum * 6, 42) : 182 + Math.min(waveNum * 8, 56),
        coneHalf: archetype === "twin" ? 0.31 : 0.41,
        spotting: false,
        ghostCooldown: 0,
        investigateX: 0,
        investigateY: 0,
        investigateTimer: 0,
        dustSeed: arenaRand() * 100
      });
    }

    waveBanner = {
      text: `ROUND ${waveNum} • ${BIOMES[currentBiome].label.toUpperCase()}`,
      sub: WAVE_SUBTITLES[Math.min(waveNum - 1, WAVE_SUBTITLES.length - 1)],
      life: 2.5
    };
  }

  function triggerShadowHop() {
    if (state !== "playing" || player.dashCooldown > 0) return;

    let hx = Math.cos(player.angle);
    let hy = Math.sin(player.angle);
    if (pointer.active) {
      const pdx = pointer.x - player.x;
      const pdy = pointer.y - player.y;
      const d = Math.hypot(pdx, pdy);
      if (d > 4) {
        hx = pdx / d;
        hy = pdy / d;
      }
    }

    const wasSpottedDanger = seekers.some((s) => s.spotting) && player.alert >= 35;

    player.angle = Math.atan2(hy, hx);
    player.dashVx = hx * 650;
    player.dashVy = hy * 650;
    player.dashTimer = 0.17;
    player.dashCooldown = 3.0;
    player.camo = Math.max(12, player.camo - 28);

    burstParticles(player.x, player.y, BIOMES[currentBiome].coverLeaf, 14, 1.15);
    playTone(320, 0.14, "sine", 0.07, 620);

    if (wasSpottedDanger) {
      score += 120;
      player.alert = Math.max(0, player.alert - 20);
      addPopup(player.x, player.y - 22, "CLUTCH HOP +120!", "#6ee7b7", true);
      if (score > best) {
        best = score;
        localStorage.setItem(BEST_KEY, String(best));
        broadcastBestScore();
      }
    }
  }

  function startNewGame() {
    if (isDailyArena) reseedDaily(0);
    generateTerrain();
    round = 1;
    lives = 3;
    score = 0;
    combo = 1;
    comboTimer = 0;
    ghostCount = 0;
    queen = null;
    queenCooldown = 5.5;
    player.x = W / 2;
    player.y = H / 2;
    player.camo = 100;
    player.alert = 0;
    player.moving = false;
    player.inCover = false;
    player.dashTimer = 0;
    player.dashCooldown = 0;
    player.invulnTimer = 0;
    player.thermalTimer = 0;
    particles = [];
    popups = [];
    ripples = [];
    afterimages = [];
    pointer.active = false;
    keys.clear();
    spawnWave(round);
    state = "playing";
    overlay.hidden = true;
    if (arenaFloats) arenaFloats.hidden = false;
    if (overlayGrade) overlayGrade.hidden = true;
    btnShare.hidden = true;
    shareFeedback.textContent = "";
    btnPause.textContent = "Pause";
    trackEvent("game_start", {
      mode: isDailyArena ? "daily_arcade" : "arcade",
      biome: currentBiome,
      daily_seed: isDailyArena ? DAILY_INFO.dateStr : "none"
    });
    updateHUD();
    syncLoopActivity();
  }

  function togglePause() {
    if (state === "playing") {
      state = "paused";
      if (overlayGrade) overlayGrade.hidden = true;
      overlayTitle.textContent = "Paused";
      overlayDesc.textContent = "Resting inside the mottled undergrowth. Resume whenever you are ready.";
      btnStart.textContent = "Resume";
      btnShare.hidden = true;
      overlay.hidden = false;
      btnPause.textContent = "Resume";
    } else if (state === "paused") {
      state = "playing";
      overlay.hidden = true;
      btnPause.textContent = "Pause";
      lastTime = 0;
      syncLoopActivity();
    }
  }

  function computeRunGrade() {
    if (score >= 4500 || (round >= 4 && ghostCount >= 4)) return "GRADE S • MASTER CRYPTID";
    if (score >= 2200 || round >= 3) return "GRADE A • SHADOW NATURALIST";
    if (score >= 900) return "GRADE B • DAPPLED SCOUT";
    return "GRADE C • FLEDGLING FIREFLY";
  }

  function recordDailyArcadeResult(finalScore, finalGrade) {
    if (!isDailyArena) return;
    const dBestKey = `mottle_daily_best_${DAILY_INFO.dateStr}`;
    const prevDailyBest = Number(localStorage.getItem(dBestKey) || 0);
    if (finalScore > prevDailyBest) {
      localStorage.setItem(dBestKey, String(finalScore));
      localStorage.setItem(`mottle_daily_grade_${DAILY_INFO.dateStr}`, finalGrade);
    }
    const lastPlayedDate = localStorage.getItem("mottle_daily_last_date");
    let streak = Number(localStorage.getItem("mottle_daily_streak") || 0);
    if (lastPlayedDate !== DAILY_INFO.dateStr) {
      const yest = new Date(Date.now() - 86400000);
      const yStr = `${yest.getUTCFullYear()}-${String(yest.getUTCMonth() + 1).padStart(2, "0")}-${String(yest.getUTCDate()).padStart(2, "0")}`;
      streak = lastPlayedDate === yStr ? streak + 1 : 1;
      localStorage.setItem("mottle_daily_last_date", DAILY_INFO.dateStr);
      localStorage.setItem("mottle_daily_streak", String(streak));
    }
    window.dispatchEvent(new CustomEvent("mottle:dailyupdate"));
  }

  function triggerGameOver() {
    state = "gameover";
    if (score > best) {
      best = score;
      localStorage.setItem(BEST_KEY, String(best));
      broadcastBestScore();
    }
    const gradeStr = computeRunGrade();
    recordDailyArcadeResult(score, gradeStr);
    trackEvent("game_over", {
      mode: isDailyArena ? "daily_arcade" : "arcade",
      round,
      score,
      grade: gradeStr,
      ghost_steals: ghostCount,
      daily_seed: isDailyArena ? DAILY_INFO.dateStr : "none"
    });
    screenShake = 11;
    playTone(190, 0.36, "sawtooth", 0.08, 95);
    if (overlayGrade) {
      overlayGrade.textContent = gradeStr;
      overlayGrade.hidden = false;
    }
    overlayTitle.textContent = isDailyArena
      ? `Daily #${DAILY_INFO.dayNum} Run Complete!`
      : "Out of Dew Shields!";
    overlayDesc.textContent = `Reached Round ${round} in ${BIOMES[currentBiome].label}. Score: ${score.toLocaleString()} (Best: ${best.toLocaleString()}) • Ghost Steals: ${ghostCount}`;
    btnStart.textContent = isDailyArena ? "Retry Today's Seed" : "Play Again";
    btnShare.hidden = false;
    shareFeedback.textContent = "";
    overlay.hidden = false;
    updateHUD();
  }

  btnShare.addEventListener("click", async () => {
    const prefix = isDailyArena
      ? `Mottle Daily #${DAILY_INFO.dayNum} (${DAILY_INFO.dateStr} • ${BIOMES[currentBiome].label})`
      : `Mottle: Hide & Seek (${BIOMES[currentBiome].label})`;
    const shareTargetUrl = isDailyArena ? "https://ismottleagame.net/daily/" : "https://ismottleagame.net/";
    const text = `${prefix} — Round ${round} | Score: ${score.toLocaleString()} | Ghost Steals: ${ghostCount} | ${computeRunGrade()} — Play at ${shareTargetUrl}`;
    trackEvent("share_click", {
      share_type: isDailyArena ? "daily_arcade_score" : "arcade_score",
      score
    });
    try {
      await navigator.clipboard.writeText(text);
      shareFeedback.textContent = "Copied score card to clipboard!";
    } catch {
      shareFeedback.textContent = text;
    }
  });

  function updateHUD() {
    hudRound.textContent = String(round);
    if (hudLives) {
      let heartsHtml = "";
      for (let h = 0; h < 3; h++) {
        heartsHtml += h < lives ? "&#9829;" : '<span class="heart-lost">&#9829;</span>';
      }
      hudLives.innerHTML = heartsHtml;
      hudLives.setAttribute("aria-label", `${lives} of 3 Dew Shields remaining`);
    }
    hudScore.textContent = score.toLocaleString();
    hudCombo.textContent = `x${combo}`;
    hudBest.textContent = best.toLocaleString();

    const camoPct = Math.round(player.camo);
    const alertPct = Math.round(player.alert);
    const camoState = player.inCover && camoPct >= 75
      ? "Sanctuary"
      : camoPct >= 75
        ? "Ghost"
        : camoPct >= 35
          ? "Blending"
          : "Exposed";
    const alertState = player.invulnTimer > 0
      ? "Cloaked"
      : alertPct >= 65
        ? "Danger!"
        : alertPct >= 20
          ? "Caution"
          : "Safe";

    hudCamoText.textContent = `${camoPct}% (${camoState})`;
    hudCamoBar.style.setProperty("--pct", `${camoPct}%`);
    hudAlertText.textContent = `${alertPct}% (${alertState})`;
    hudAlertBar.style.setProperty("--pct", `${alertPct}%`);

    if (btnDash && dashLabel) {
      if (player.dashCooldown > 0) {
        btnDash.classList.add("is-cooling");
        dashLabel.textContent = `${player.dashCooldown.toFixed(1)}s`;
      } else {
        btnDash.classList.remove("is-cooling");
        dashLabel.textContent = "Hop Ready";
      }
    }
  }

  function angleDiff(a, b) {
    let d = a - b;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return d;
  }

  function isPointInSeekerBeams(px, py, seeker) {
    const dx = px - seeker.x;
    const dy = py - seeker.y;
    const dist = Math.hypot(dx, dy);
    if (dist > seeker.coneRange) return false;
    const angToPt = Math.atan2(dy, dx);
    if (Math.abs(angleDiff(angToPt, seeker.lookAngle)) <= seeker.coneHalf) return true;
    if (seeker.archetype === "twin") {
      if (Math.abs(angleDiff(angToPt, seeker.lookAngle + Math.PI)) <= seeker.coneHalf) return true;
    }
    return false;
  }

  function update(dt) {
    animClock += dt;
    if (screenShake > 0) screenShake = Math.max(0, screenShake - 28 * dt);

    // Ambient drifting motes run gently even on ready overlay
    for (const m of ambientMotes) {
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      m.phase += dt * 2.2;
      if (m.y < -10) m.y = H + 10;
      if (m.x < -10) m.x = W + 10;
      if (m.x > W + 10) m.x = -10;
    }

    if (state !== "playing") return;

    if (waveBanner.life > 0) waveBanner.life = Math.max(0, waveBanner.life - dt);
    if (player.dashCooldown > 0) player.dashCooldown = Math.max(0, player.dashCooldown - dt);
    if (player.invulnTimer > 0) player.invulnTimer = Math.max(0, player.invulnTimer - dt);
    if (player.thermalTimer > 0) player.thermalTimer = Math.max(0, player.thermalTimer - dt);
    if (player.rippleCooldown > 0) player.rippleCooldown = Math.max(0, player.rippleCooldown - dt);

    if (comboTimer > 0) {
      comboTimer -= dt;
      if (comboTimer <= 0) combo = 1;
    }

    let vx = 0;
    let vy = 0;

    if (player.dashTimer > 0) {
      player.dashTimer -= dt;
      vx = player.dashVx;
      vy = player.dashVy;
      afterimages.push({ x: player.x, y: player.y, angle: player.angle, life: 0.22 });
    } else {
      let dx = 0;
      let dy = 0;
      if (pointer.active) {
        const pdx = pointer.x - player.x;
        const pdy = pointer.y - player.y;
        const dist = Math.hypot(pdx, pdy);
        if (dist > 6) {
          const throttle = Math.min(1, dist / 28);
          dx = (pdx / dist) * throttle;
          dy = (pdy / dist) * throttle;
        }
      } else {
        if (keys.has("ArrowUp") || keys.has("KeyW")) dy -= 1;
        if (keys.has("ArrowDown") || keys.has("KeyS")) dy += 1;
        if (keys.has("ArrowLeft") || keys.has("KeyA")) dx -= 1;
        if (keys.has("ArrowRight") || keys.has("KeyD")) dx += 1;
        const len = Math.hypot(dx, dy);
        if (len > 0) {
          dx /= len;
          dy /= len;
        }
      }

      const speedMult = player.thermalTimer > 0 ? 1.28 : 1.0;
      vx = dx * player.speed * speedMult;
      vy = dy * player.speed * speedMult;
    }

    const curSpd = Math.hypot(vx, vy);
    player.moving = curSpd > 8;
    player.moveRatio = Math.min(1.4, curSpd / player.speed);

    if (player.moving) {
      const targetAngle = Math.atan2(vy, vx);
      player.angle += angleDiff(targetAngle, player.angle) * Math.min(1, dt * 16);
      player.x = Math.max(player.r + 8, Math.min(W - player.r - 8, player.x + vx * dt));
      player.y = Math.max(player.r + 8, Math.min(H - player.r - 8, player.y + vy * dt));
    }

    // Check Cover & Hazard Zones
    player.inCover = false;
    for (const cz of coverZones) {
      if (cz.rustle > 0) cz.rustle = Math.max(0, cz.rustle - dt * 2.4);
      if (Math.hypot(player.x - cz.x, player.y - cz.y) < cz.r) {
        player.inCover = true;
        if (player.moving) cz.rustle = Math.min(1, cz.rustle + dt * 5);
      }
    }

    for (const hz of hazardZones) {
      if (Math.hypot(player.x - hz.x, player.y - hz.y) < hz.r) {
        const b = BIOMES[currentBiome];
        if (b.hazardKind === "thermal") {
          if (player.thermalTimer <= 0.1) {
            addPopup(player.x, player.y - 18, "THERMAL SURGE!", "#fb923c");
            playTone(460, 0.12, "triangle", 0.05, 660);
          }
          player.thermalTimer = 1.8;
        }
        if (player.moving && player.dashTimer <= 0 && player.rippleCooldown <= 0) {
          player.rippleCooldown = 0.95;
          emitRipple(player.x, player.y, b.hazardColor, true);
          playTone(240, 0.09, "sine", 0.045, 160);
        }
      }
    }

    // Camo drain & Sanctuary accelerated recovery
    if (player.invulnTimer > 0) {
      player.camo = 100;
    } else if (player.moving && player.dashTimer <= 0) {
      const drainRate = player.inCover ? 85 : 132;
      player.camo = Math.max(0, player.camo - drainRate * dt);
    } else if (!player.moving) {
      const regenRate = player.inCover ? 168 : 104;
      player.camo = Math.min(100, player.camo + regenRate * dt);
    }

    // Update & Collect Fireflies (orbital drift + subtle proximity magnetism)
    for (let i = fireflies.length - 1; i >= 0; i--) {
      const f = fireflies[i];
      f.phase += dt * 3.8;
      if (f.pullTimer && f.pullTimer > 0) {
        f.pullTimer -= dt;
        f.homeX += (player.x - f.homeX) * Math.min(1, dt * 7.5);
        f.homeY += (player.y - f.homeY) * Math.min(1, dt * 7.5);
      }
      f.x = f.homeX + Math.cos(f.phase * 0.45 * f.orbitSpd) * f.orbitR;
      f.y = f.homeY + Math.sin(f.phase * 0.6 * f.orbitSpd) * (f.orbitR * 0.72);

      const dToPlayer = Math.hypot(player.x - f.x, player.y - f.y);
      if (dToPlayer < 42) {
        f.homeX += (player.x - f.x) * dt * 5.5;
        f.homeY += (player.y - f.y) * dt * 5.5;
      }

      if (dToPlayer < player.r + f.r + 7) {
        const caught = fireflies.splice(i, 1)[0];
        const pts = (caught.kind === "prism" ? 180 : 100) * round * combo;
        score += pts;
        if (score > best) {
          best = score;
          localStorage.setItem(BEST_KEY, String(best));
          broadcastBestScore();
        }

        if (caught.kind === "prism") {
          // Magnetize nearby fireflies within 160px!
          let pulled = 0;
          for (const other of fireflies) {
            if (Math.hypot(other.x - caught.x, other.y - caught.y) < 165) {
              other.pullTimer = 1.1;
              pulled++;
            }
          }
          emitRipple(caught.x, caught.y, "#c084fc", false);
          addPopup(
            caught.x,
            caught.y - 14,
            pulled > 0 ? `PRISM MAGNET +${pts}!` : `PRISM +${pts}!`,
            "#e9d5ff",
            true
          );
          burstParticles(caught.x, caught.y, "#e879f9", 18, 1.2);
          playChord([659.25, 880, 1174.66], 0.2);
        } else {
          addPopup(
            caught.x,
            caught.y - 10,
            combo > 1 ? `+${pts} x${combo}!` : `+${pts}`,
            BIOMES[currentBiome].accent
          );
          burstParticles(caught.x, caught.y, BIOMES[currentBiome].accent, 12);
          playComboPluck(combo);
        }

        combo = Math.min(6, combo + 1);
        comboTimer = 2.85;
      }
    }

    // Rare Cyan Queen Firefly (+350*round, -40% Alert, and +1 Dew Heart if hurt!)
    if (!queen) {
      queenCooldown -= dt;
      if (queenCooldown <= 0) {
        const fromLeft = Math.random() < 0.5;
        queen = {
          x: fromLeft ? 20 : W - 20,
          y: 65 + Math.random() * (H - 130),
          vx: (fromLeft ? 1 : -1) * (122 + round * 11),
          vy: (Math.random() - 0.5) * 92,
          phase: 0,
          r: 9.5,
          trail: []
        };
        queenCooldown = 9 + Math.random() * 4.5;
      }
    } else {
      queen.x += queen.vx * dt;
      queen.y += queen.vy * dt;
      queen.phase += dt * 7.5;
      queen.trail.push({ x: queen.x, y: queen.y, life: 0.32 });
      if (queen.trail.length > 14) queen.trail.shift();
      if (queen.y < 34 || queen.y > H - 34) queen.vy *= -1;

      if (Math.hypot(player.x - queen.x, player.y - queen.y) < player.r + queen.r + 9) {
        const qPts = 350 * round;
        score += qPts;
        player.alert = Math.max(0, player.alert - 40);
        let msg = `QUEEN +${qPts}!`;
        if (lives < 3) {
          lives += 1;
          msg = `QUEEN +${qPts} & +1♥!`;
        }
        if (score > best) {
          best = score;
          localStorage.setItem(BEST_KEY, String(best));
          broadcastBestScore();
        }
        addPopup(queen.x, queen.y - 14, msg, "#7dd3fc", true);
        burstParticles(queen.x, queen.y, "#38bdf8", 22, 1.25);
        playChord([587.33, 783.99, 1046.5, 1318.5], 0.26);
        queen = null;
      } else if (queen.x < -28 || queen.x > W + 28) {
        queen = null;
      }
    }

    // Round Clear & Perfect Unspotted Stealth Bonus
    if (fireflies.length === 0) {
      const clearBonus = 250 + (roundTookDamage ? 0 : 200);
      const clearedRound = round;
      const wasPerfect = !roundTookDamage;
      round += 1;
      score += clearBonus;
      if (score > best) {
        best = score;
        localStorage.setItem(BEST_KEY, String(best));
        broadcastBestScore();
      }
      trackEvent("round_clear", {
        round: clearedRound,
        score,
        perfect_stealth: wasPerfect,
        daily_seed: isDailyArena ? DAILY_INFO.dateStr : "none"
      });
      addPopup(
        player.x,
        player.y - 22,
        wasPerfect ? `PERFECT STEALTH! +${clearBonus}` : `ROUND ${round}! +250`,
        "#34d399",
        true
      );
      playChord([523.25, 659.25, 783.99, 1046.5], 0.28);
      spawnWave(round);
    }

    // Update 3-Archetype Seeker Wardens
    let anySpotting = false;
    for (const s of seekers) {
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      if (s.x < 46 || s.x > W - 46) s.vx *= -1;
      if (s.y < 46 || s.y > H - 46) s.vy *= -1;
      if (s.ghostCooldown > 0) s.ghostCooldown -= dt;

      if (s.investigateTimer > 0) {
        s.investigateTimer -= dt;
        const desired = Math.atan2(s.investigateY - s.y, s.investigateX - s.x);
        s.lookAngle += angleDiff(desired, s.lookAngle) * Math.min(1, dt * 3.8);
      } else if (s.archetype === "tracker" && player.moving && !player.inCover && Math.hypot(player.x - s.x, player.y - s.y) < 235) {
        // Tracker senses nearby unmuffled motion slowly
        const desired = Math.atan2(player.y - s.y, player.x - s.x);
        s.lookAngle += angleDiff(desired, s.lookAngle) * Math.min(1, dt * 1.65);
        s.investigateX = player.x;
        s.investigateY = player.y;
        s.investigateTimer = 0.6;
      } else {
        s.lookAngle += s.turnSpeed * dt;
      }

      const inLight = isPointInSeekerBeams(player.x, player.y, s);
      const exposed = player.invulnTimer <= 0 && (player.moving || player.camo < 75);
      s.spotting = inLight && exposed;

      if (s.spotting) {
        anySpotting = true;
        const lockAngle = Math.atan2(player.y - s.y, player.x - s.x);
        if (s.archetype !== "twin") {
          s.lookAngle += angleDiff(lockAngle, s.lookAngle) * Math.min(1, dt * 2.8);
        }
      } else if (inLight && !exposed && player.invulnTimer <= 0 && s.ghostCooldown <= 0) {
        s.ghostCooldown = 2.2;
        ghostCount += 1;
        roundGhostCount += 1;
        const ghostPts = Math.min(50 + roundGhostCount * 25, 175);
        score += ghostPts;
        if (score > best) {
          best = score;
          localStorage.setItem(BEST_KEY, String(best));
          broadcastBestScore();
        }
        addPopup(player.x, player.y - 18, `+${ghostPts} GHOST STEALTH!`, "#6ee7b7", true);
        burstParticles(player.x, player.y, "#34d399", 10, 0.75);
        playTone(698.46, 0.14, "sine", 0.06, 1046.5);
      }
    }

    // Alert Meter & 3 Dew Shield Forgiveness System
    if (anySpotting) {
      const exposureFactor = player.moving ? 1.12 : 0.72;
      player.alert = Math.min(100, player.alert + 80 * exposureFactor * dt);
      if (player.alert >= 100) {
        roundTookDamage = true;
        lives -= 1;
        if (lives <= 0) {
          lives = 0;
          triggerGameOver();
          return;
        }
        // Trigger Emergency Spore Cloak!
        player.alert = 0;
        player.invulnTimer = 1.65;
        combo = 1;
        screenShake = 9;
        burstParticles(player.x, player.y, "#a7f3d0", 24, 1.3);
        emitRipple(player.x, player.y, "#34d399", false);
        addPopup(player.x, player.y - 24, `SPORE CLOAK! (${lives}♥ LEFT)`, "#fda4af", true);
        playTone(260, 0.25, "sawtooth", 0.075, 420);
      }
    } else {
      const coolRate = player.inCover ? 52 : 38;
      player.alert = Math.max(0, player.alert - coolRate * dt);
    }

    // Update FX Arrays
    for (let i = ripples.length - 1; i >= 0; i--) {
      const rp = ripples[i];
      rp.r += 155 * dt;
      rp.alpha -= 1.25 * dt;
      if (rp.alpha <= 0 || rp.r >= rp.maxR) ripples.splice(i, 1);
    }

    for (let i = afterimages.length - 1; i >= 0; i--) {
      afterimages[i].life -= dt;
      if (afterimages[i].life <= 0) afterimages.splice(i, 1);
    }

    if (queen) {
      for (let i = queen.trail.length - 1; i >= 0; i--) {
        queen.trail[i].life -= dt;
        if (queen.trail[i].life <= 0) queen.trail.splice(i, 1);
      }
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }

    for (let i = popups.length - 1; i >= 0; i--) {
      const pop = popups[i];
      pop.y -= 30 * dt;
      pop.life -= dt * 0.98;
      if (pop.life <= 0) popups.splice(i, 1);
    }

    updateHUD();
  }

  // --- Rich Naturalist Canvas Renderers ---
  function drawTacticalZones(b) {
    // 1. Hazard / Thermal Zones
    for (const hz of hazardZones) {
      ctx.save();
      ctx.translate(hz.x, hz.y);
      ctx.beginPath();
      ctx.arc(0, 0, hz.r, 0, Math.PI * 2);
      ctx.fillStyle =
        b.hazardKind === "thermal"
          ? "rgba(251, 113, 133, 0.11)"
          : b.hazardKind === "splash"
            ? "rgba(56, 189, 248, 0.11)"
            : "rgba(217, 119, 6, 0.1)";
      ctx.fill();
      ctx.setLineDash([3, 5]);
      ctx.lineWidth = 1.2;
      ctx.strokeStyle =
        b.hazardKind === "thermal"
          ? "rgba(251, 146, 60, 0.42)"
          : b.hazardKind === "splash"
            ? "rgba(125, 211, 252, 0.36)"
            : "rgba(245, 158, 11, 0.34)";
      ctx.stroke();
      ctx.setLineDash([]);

      if (b.hazardKind === "ripple") {
        // Crossed dry twigs
        ctx.strokeStyle = "rgba(217, 158, 82, 0.55)";
        ctx.lineWidth = 2.2;
        ctx.lineCap = "round";
        for (let t = 0; t < 4; t++) {
          const a = hz.seed + t * 0.85;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * -14, Math.sin(a) * -14);
          ctx.lineTo(Math.cos(a) * 15, Math.sin(a) * 15);
          ctx.stroke();
        }
      } else if (b.hazardKind === "splash") {
        // Concentric shallow pool rings
        const pulse = (animClock * 0.7 + hz.seed) % 1;
        ctx.strokeStyle = `rgba(125, 211, 252, ${0.42 * (1 - pulse)})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(0, 0, hz.r * (0.35 + 0.55 * pulse), 0, Math.PI * 2);
        ctx.stroke();
      } else {
        // Glowing ember thermal fissure cracks
        const glow = 0.55 + 0.35 * Math.sin(animClock * 3.5 + hz.seed);
        ctx.strokeStyle = `rgba(251, 146, 60, ${glow})`;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(-16, -6);
        ctx.lineTo(-3, 2);
        ctx.lineTo(8, -5);
        ctx.lineTo(18, 7);
        ctx.moveTo(-3, 2);
        ctx.lineTo(-7, 15);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 2. Sanctuary Cover Zones (Fern Rosettes / Spore Rings / Kelp / Basalt)
    for (const cz of coverZones) {
      const sway = Math.sin(animClock * 1.9 + cz.seed) * 0.07 + cz.rustle * 0.16 * Math.sin(animClock * 18);
      ctx.save();
      ctx.translate(cz.x, cz.y);

      // Soft sanctuary ground aura
      const aura = ctx.createRadialGradient(0, 0, 8, 0, 0, cz.r);
      aura.addColorStop(0, "rgba(16, 185, 129, 0.2)");
      aura.addColorStop(1, "rgba(16, 185, 129, 0.02)");
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 0, cz.r, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = b.stroke;
      ctx.globalAlpha = 0.32;
      ctx.setLineDash([4, 5]);
      ctx.lineWidth = 1.25;
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;

      // 7 radial organic fronds / kelp blades / basalt plates
      const fronds = 7;
      for (let k = 0; k < fronds; k++) {
        const ang = cz.seed + (Math.PI * 2 * k) / fronds + sway;
        const len = cz.r * (0.68 + (k % 2) * 0.16);
        ctx.save();
        ctx.rotate(ang);
        ctx.beginPath();
        ctx.moveTo(4, 0);
        ctx.quadraticCurveTo(len * 0.5, -10, len, 0);
        ctx.quadraticCurveTo(len * 0.5, 10, 4, 0);
        ctx.fillStyle = k % 2 === 0 ? b.coverFill : b.coverLeaf;
        ctx.globalAlpha = k % 2 === 0 ? 0.62 : 0.44;
        ctx.fill();

        // Central frond midrib
        ctx.beginPath();
        ctx.moveTo(5, 0);
        ctx.lineTo(len * 0.88, 0);
        ctx.strokeStyle = b.coverLeaf;
        ctx.globalAlpha = 0.55;
        ctx.lineWidth = 1.1;
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    }
  }

  function drawSeekerCone(s, beamAngle) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(s.x, s.y);
    ctx.arc(s.x, s.y, s.coneRange, beamAngle - s.coneHalf, beamAngle + s.coneHalf);
    ctx.closePath();

    const grad = ctx.createRadialGradient(s.x, s.y, 8, s.x, s.y, s.coneRange);
    if (s.spotting) {
      grad.addColorStop(0, "rgba(248, 113, 113, 0.62)");
      grad.addColorStop(0.65, "rgba(239, 68, 68, 0.24)");
      grad.addColorStop(1, "rgba(248, 113, 113, 0.03)");
    } else if (s.investigateTimer > 0) {
      grad.addColorStop(0, "rgba(251, 191, 36, 0.44)");
      grad.addColorStop(0.7, "rgba(245, 158, 11, 0.16)");
      grad.addColorStop(1, "rgba(251, 191, 36, 0.02)");
    } else {
      grad.addColorStop(0, "rgba(245, 196, 81, 0.31)");
      grad.addColorStop(0.7, "rgba(245, 196, 81, 0.11)");
      grad.addColorStop(1, "rgba(245, 196, 81, 0.015)");
    }
    ctx.fillStyle = grad;
    ctx.fill();

    // Crisp outer range finder arc
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.coneRange, beamAngle - s.coneHalf, beamAngle + s.coneHalf);
    ctx.strokeStyle = s.spotting
      ? "rgba(248, 113, 113, 0.75)"
      : s.investigateTimer > 0
        ? "rgba(251, 191, 36, 0.55)"
        : "rgba(245, 196, 81, 0.28)";
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Volumetric dust motes floating inside the searchlight cone
    for (let m = 0; m < 5; m++) {
      const distFrac = ((animClock * 0.18 + s.dustSeed + m * 0.21) % 0.82) + 0.14;
      const spread = Math.sin(animClock * 1.1 + s.dustSeed + m * 1.9) * (s.coneHalf * 0.72);
      const mx = s.x + Math.cos(beamAngle + spread) * (s.coneRange * distFrac);
      const my = s.y + Math.sin(beamAngle + spread) * (s.coneRange * distFrac);
      ctx.beginPath();
      ctx.arc(mx, my, 1.5, 0, Math.PI * 2);
      ctx.fillStyle = s.spotting ? "rgba(254, 202, 202, 0.6)" : "rgba(254, 243, 199, 0.45)";
      ctx.fill();
    }
    ctx.restore();
  }

  function drawSeekerWarden(s) {
    drawSeekerCone(s, s.lookAngle);
    if (s.archetype === "twin") {
      drawSeekerCone(s, s.lookAngle + Math.PI);
    }

    // Armored Lantern Warden Chassis
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(s.lookAngle);

    // Outer brass/obsidian casing
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.fillStyle = s.archetype === "tracker" ? "#1e1b4b" : "#182220";
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = s.spotting
      ? "#f87171"
      : s.archetype === "tracker"
        ? "#a78bfa"
        : s.archetype === "twin"
          ? "#38bdf8"
          : "#eab308";
    ctx.stroke();

    // Directional glowing searchlight lens(es)
    const lensColor = s.spotting ? "#fecaca" : "#fef08a";
    ctx.beginPath();
    ctx.arc(6.5, 0, 4.2, 0, Math.PI * 2);
    ctx.fillStyle = lensColor;
    ctx.fill();

    if (s.archetype === "twin") {
      ctx.beginPath();
      ctx.arc(-6.5, 0, 4.2, 0, Math.PI * 2);
      ctx.fillStyle = lensColor;
      ctx.fill();
    }
    ctx.restore();

    // Floating AI Status Indicator (! Spotted / ? Investigating)
    if (s.spotting || s.investigateTimer > 0) {
      ctx.save();
      ctx.font = '800 13px "JetBrains Mono Variable", monospace';
      ctx.textAlign = "center";
      ctx.fillStyle = s.spotting ? "#f87171" : "#fbbf24";
      ctx.fillText(s.spotting ? "!" : "?", s.x, s.y - 18);
      ctx.restore();
    }
  }

  function drawFireflyEntity(f, b) {
    const pulse = 0.72 + 0.28 * Math.sin(f.phase);
    const wingFlap = Math.sin(f.phase * 3.4) * 0.42;
    const isPrism = f.kind === "prism";
    const coreColor = isPrism ? "#f0abfc" : b.accent;
    const haloColor = isPrism ? "rgba(217, 70, 239, 0.28)" : "rgba(245, 196, 81, 0.24)";

    ctx.save();
    ctx.translate(f.x, f.y);

    // Bioluminescent outer glow
    ctx.beginPath();
    ctx.arc(0, 0, f.r * 2.5 * pulse, 0, Math.PI * 2);
    ctx.fillStyle = haloColor;
    ctx.fill();

    // Delicate translucent fluttering wings
    ctx.fillStyle = "rgba(255, 255, 255, 0.42)";
    ctx.save();
    ctx.rotate(-0.55 + wingFlap);
    ctx.beginPath();
    ctx.ellipse(-2, -4.5, 5.5, 2.3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.rotate(0.55 - wingFlap);
    ctx.beginPath();
    ctx.ellipse(2, -4.5, 5.5, 2.3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Glowing abdomen lantern
    ctx.beginPath();
    ctx.arc(0, 1, f.r * 0.78, 0, Math.PI * 2);
    ctx.fillStyle = coreColor;
    ctx.fill();

    if (isPrism) {
      ctx.strokeStyle = "#fef08a";
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawMottleCreature(b) {
    // Dash afterimages
    for (const ai of afterimages) {
      ctx.save();
      ctx.translate(ai.x, ai.y);
      ctx.rotate(ai.angle);
      ctx.globalAlpha = Math.max(0, ai.life * 1.8);
      ctx.beginPath();
      ctx.ellipse(0, 0, player.r * 1.15, player.r * 0.82, 0, 0, Math.PI * 2);
      ctx.fillStyle = b.coverLeaf;
      ctx.fill();
      ctx.restore();
    }

    // Multi-point substrate RGB sampling for authentic mottled dorsal blotches
    const [tr, tg, tb] = sampleTerrainRGB(player.x, player.y);
    const [s1r, s1g, s1b] = sampleTerrainRGB(player.x - 7, player.y - 6);
    const [s2r, s2g, s2b] = sampleTerrainRGB(player.x + 7, player.y + 5);
    const blend = player.camo / 100;

    // Cross-fade between bright bioluminescent amber body and sampled terrain tone
    const pr = Math.round(245 * (1 - blend) + tr * blend);
    const pg = Math.round(162 * (1 - blend) + tg * blend);
    const pb = Math.round(64 * (1 - blend) + tb * blend);

    const stretch = 1 + Math.min(0.2, player.moveRatio * 0.15);
    const squash = 1 / Math.sqrt(stretch);
    const breath = 1 + 0.025 * Math.sin(animClock * 4.2);

    ctx.save();
    ctx.translate(player.x, player.y);

    if (player.invulnTimer > 0 && Math.floor(animClock * 16) % 2 === 0) {
      ctx.globalAlpha = 0.55;
    }

    // External Ghost Stealth Crypsis Ring
    if (player.camo >= 75) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, player.r + 5.5, 0, Math.PI * 2);
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = player.inCover ? "#6ee7b7" : b.stroke;
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.restore();
    } else if (player.moving) {
      // Exposed bioluminescent aura while moving
      ctx.beginPath();
      ctx.arc(0, 0, player.r + 7, 0, Math.PI * 2);
      ctx.fillStyle = player.thermalTimer > 0 ? "rgba(251, 146, 60, 0.22)" : "rgba(245, 196, 81, 0.16)";
      ctx.fill();
    }

    ctx.rotate(player.angle);
    ctx.scale(stretch * breath, squash * breath);

    // Tapered organic salamander/spirit tail nub
    const tailWag = Math.sin(animClock * (player.moving ? 16 : 3.5)) * (player.moving ? 4.5 : 1.2);
    ctx.beginPath();
    ctx.moveTo(-player.r * 0.65, -4.5);
    ctx.quadraticCurveTo(-player.r * 1.45, tailWag, -player.r * 1.7, tailWag * 1.2);
    ctx.quadraticCurveTo(-player.r * 1.35, 4.5 + tailWag * 0.4, -player.r * 0.65, 4.5);
    ctx.fillStyle = `rgb(${pr}, ${pg}, ${pb})`;
    ctx.fill();

    // Main mottled body silhouette
    ctx.beginPath();
    ctx.ellipse(0, 0, player.r * 1.06, player.r * 0.94, 0, 0, Math.PI * 2);
    ctx.fillStyle = `rgb(${pr}, ${pg}, ${pb})`;
    ctx.fill();

    // 3 Dorsal Camouflage Mottle Blotches (adapt to neighboring substrate pixels!)
    const spotAlpha = 0.35 + 0.5 * blend;
    ctx.fillStyle = `rgba(${s1r}, ${s1g}, ${s1b}, ${spotAlpha})`;
    ctx.beginPath();
    ctx.ellipse(-4, -4.5, 5.2, 3.4, 0.4, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = `rgba(${s2r}, ${s2g}, ${s2b}, ${spotAlpha})`;
    ctx.beginPath();
    ctx.ellipse(-2, 5, 4.6, 3.1, -0.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.arc(-8.5, 0.5, 2.8, 0, Math.PI * 2);
    ctx.fill();

    // Tactile body outline (fades gently at 100% camouflage so creature truly blends!)
    ctx.lineWidth = 1.8;
    ctx.strokeStyle =
      player.camo >= 75
        ? `rgba(110, 231, 183, ${0.42 - blend * 0.18})`
        : b.accent;
    ctx.beginPath();
    ctx.ellipse(0, 0, player.r * 1.06, player.r * 0.94, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Expressive Nocturnal Eyes (wide glowing gold when moving; calm slits when hidden!)
    const eyeOpen = Math.max(0.22, 1 - blend * 0.82);
    const eyeColor = player.camo >= 75 ? "rgba(167, 243, 208, 0.65)" : "#fef08a";
    ctx.fillStyle = eyeColor;
    ctx.beginPath();
    ctx.ellipse(7.2, -4.6, 2.6, 2.6 * eyeOpen, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(7.2, 4.6, 2.6, 2.6 * eyeOpen, 0, 0, Math.PI * 2);
    ctx.fill();

    if (player.camo < 65) {
      ctx.fillStyle = "#141004";
      ctx.beginPath();
      ctx.arc(8.0, -4.6, 1.15, 0, Math.PI * 2);
      ctx.arc(8.0, 4.6, 1.15, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  function render() {
    const b = BIOMES[currentBiome];
    ctx.save();
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

    if (screenShake > 0.2) {
      const sx = (Math.random() - 0.5) * screenShake;
      const sy = (Math.random() - 0.5) * screenShake;
      ctx.translate(sx, sy);
    }

    // 1. HiDPI Mottled Naturalist Substrate
    ctx.drawImage(terrainRenderCanvas, 0, 0, W, H);

    // 2. Tactical Cover & Hazard Patches
    drawTacticalZones(b);

    // 3. Expanding Sound / Splash / Magnet Ripples
    for (const rp of ripples) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
      ctx.strokeStyle = rp.color;
      ctx.globalAlpha = Math.max(0, rp.alpha);
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }

    // 4. Volumetric Seeker Wardens & Cones
    for (const s of seekers) {
      drawSeekerWarden(s);
    }

    // 5. Living Fireflies & Cyan Queen Comet Trail
    for (const f of fireflies) {
      drawFireflyEntity(f, b);
    }

    if (queen) {
      for (const tr of queen.trail) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, tr.life * 1.8);
        ctx.beginPath();
        ctx.arc(tr.x, tr.y, 4.2 * (tr.life / 0.32), 0, Math.PI * 2);
        ctx.fillStyle = "#38bdf8";
        ctx.fill();
        ctx.restore();
      }
      const qPulse = 0.78 + 0.24 * Math.sin(queen.phase);
      const wingFlap = Math.sin(queen.phase * 3.2) * 0.45;
      ctx.save();
      ctx.translate(queen.x, queen.y);
      ctx.beginPath();
      ctx.arc(0, 0, queen.r * 2.9 * qPulse, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(56, 189, 248, 0.3)";
      ctx.fill();

      ctx.fillStyle = "rgba(224, 242, 254, 0.65)";
      ctx.save();
      ctx.rotate(-0.5 + wingFlap);
      ctx.beginPath();
      ctx.ellipse(-2.5, -6, 7.5, 3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.save();
      ctx.rotate(0.5 - wingFlap);
      ctx.beginPath();
      ctx.ellipse(2.5, -6, 7.5, 3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.beginPath();
      ctx.arc(0, 0, queen.r * 0.88, 0, Math.PI * 2);
      ctx.fillStyle = "#7dd3fc";
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = "#fef08a";
      ctx.stroke();
      ctx.restore();
    }

    // 6. Pointer Path Guide Line
    if (state === "playing" && pointer.active) {
      ctx.save();
      ctx.setLineDash([4, 6]);
      ctx.beginPath();
      ctx.moveTo(player.x, player.y);
      ctx.lineTo(pointer.x, pointer.y);
      ctx.strokeStyle = b.stroke;
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.restore();
    }

    // 7. Expressive Camouflaging Mottle Creature
    drawMottleCreature(b);

    // 8. Ambient Drifting Canopy Spores / Caustic Motes
    for (const m of ambientMotes) {
      ctx.save();
      ctx.globalAlpha = 0.25 + 0.2 * Math.sin(m.phase);
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fillStyle = b.ambientColor;
      ctx.fill();
      ctx.restore();
    }

    // 9. Burst Particles & Floating Score Popups
    for (const p of particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life * 1.9);
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = p.color;
      ctx.fill();
      ctx.restore();
    }

    for (const pop of popups) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, pop.life));
      ctx.font = pop.big
        ? '800 15px "JetBrains Mono Variable", monospace'
        : '700 13.5px "JetBrains Mono Variable", monospace';
      ctx.textAlign = "center";
      ctx.fillStyle = "rgba(0, 0, 0, 0.55)";
      ctx.fillText(pop.text, pop.x + 1, pop.y + 1.5);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
      ctx.restore();
    }

    // 10. Danger Periphery Heartbeat Vignette when Alert >= 55%
    if (state === "playing" && player.alert >= 55) {
      const dangerAlpha = ((player.alert - 55) / 45) * (0.28 + 0.12 * Math.sin(animClock * 12));
      const dGrad = ctx.createRadialGradient(W / 2, H / 2, H * 0.32, W / 2, H / 2, W * 0.58);
      dGrad.addColorStop(0, "rgba(239, 68, 68, 0)");
      dGrad.addColorStop(1, `rgba(239, 68, 68, ${dangerAlpha.toFixed(3)})`);
      ctx.fillStyle = dGrad;
      ctx.fillRect(0, 0, W, H);
    }

    // 11. Wave Tactical Announcement Banner
    if (state === "playing" && waveBanner.life > 0) {
      const a = Math.min(1, waveBanner.life * 1.6);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.fillStyle = "rgba(7, 15, 11, 0.82)";
      const bw = Math.min(430, W - 36);
      const bh = 52;
      const bx = (W - bw) / 2;
      const by = 16;
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, 12);
      ctx.fill();
      ctx.strokeStyle = "rgba(110, 231, 183, 0.4)";
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.textAlign = "center";
      ctx.font = '800 13px "JetBrains Mono Variable", monospace';
      ctx.fillStyle = "#6ee7b7";
      ctx.fillText(waveBanner.text, W / 2, by + 21);

      ctx.font = '600 12px "Plus Jakarta Sans Variable", system-ui, sans-serif';
      ctx.fillStyle = "#d5ebe0";
      ctx.fillText(waveBanner.sub, W / 2, by + 40);
      ctx.restore();
    }

    ctx.restore();
  }

  // --- Efficient Background Processing (Pause RAF when off-screen or in Word tab) ---
  function loop(ts) {
    rafId = 0;
    if (!shouldRunLoop()) return;
    if (!lastTime) lastTime = ts;
    const dt = Math.min(0.05, (ts - lastTime) / 1000);
    lastTime = ts;
    update(dt);
    render();
    rafId = requestAnimationFrame(loop);
  }

  function shouldRunLoop() {
    return currentMode === "arcade" && canvasInViewport && !document.hidden;
  }

  syncLoopActivity = function () {
    if (shouldRunLoop()) {
      if (!rafId) {
        lastTime = 0;
        rafId = requestAnimationFrame(loop);
      }
    } else if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  };

  regenerateArenaOnTheme = function (name) {
    if (waveBanner.life > 0) {
      waveBanner.text = `ROUND ${round} • ${BIOMES[name].label.toUpperCase()}`;
    }
    if (isDailyArena) reseedDaily(0);
    generateTerrain();
    buildTacticalZones(round);
    render();
  };

  document.addEventListener("visibilitychange", () => {
    if (document.hidden && state === "playing") {
      togglePause();
    }
    syncLoopActivity();
  });

  if ("IntersectionObserver" in window) {
    new IntersectionObserver(
      (entries) => {
        canvasInViewport = entries[0]?.isIntersecting ?? true;
        syncLoopActivity();
      },
      { rootMargin: "200px" }
    ).observe(canvas);
  }

  // --- Input Listeners ---
  btnStart.addEventListener("click", () => {
    if (state === "paused") togglePause();
    else startNewGame();
  });
  btnRestart.addEventListener("click", startNewGame);
  btnPause.addEventListener("click", togglePause);
  if (btnDash) {
    btnDash.addEventListener("click", (e) => {
      e.stopPropagation();
      triggerShadowHop();
    });
  }

  btnSound.addEventListener("click", () => {
    soundEnabled = !soundEnabled;
    btnSound.setAttribute("aria-pressed", String(soundEnabled));
    btnSound.textContent = soundEnabled ? "Sound: On" : "Sound: Off";
    if (soundEnabled) playComboPluck(3);
  });

  canvas.addEventListener("pointerdown", (e) => {
    if (state !== "playing") return;
    if (e.button === 2) {
      e.preventDefault();
      triggerShadowHop();
      return;
    }
    canvas.setPointerCapture(e.pointerId);
    const pt = toArenaCoords(e.clientX, e.clientY);
    const now = performance.now();
    const isDoubleTap = now - pointer.lastTapAt < 260;
    pointer.lastTapAt = now;
    pointer.active = true;
    pointer.x = pt.x;
    pointer.y = pt.y;
    if (isDoubleTap) {
      triggerShadowHop();
    }
  });

  canvas.addEventListener("contextmenu", (e) => {
    if (state === "playing") e.preventDefault();
  });

  canvas.addEventListener("pointermove", (e) => {
    if (!pointer.active || state !== "playing") return;
    const pt = toArenaCoords(e.clientX, e.clientY);
    pointer.x = pt.x;
    pointer.y = pt.y;
  });

  const endPointer = () => {
    pointer.active = false;
  };
  canvas.addEventListener("pointerup", endPointer);
  canvas.addEventListener("pointercancel", endPointer);

  window.addEventListener("keydown", (e) => {
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) {
      if (document.activeElement === canvas || state === "playing") e.preventDefault();
    }
    if (e.code === "KeyP" || e.code === "Escape") {
      if (state === "playing" || state === "paused") togglePause();
      return;
    }
    if ((e.code === "Space" || e.code === "ShiftLeft" || e.code === "ShiftRight") && state === "playing") {
      triggerShadowHop();
      return;
    }
    keys.add(e.code);
  });

  window.addEventListener("keyup", (e) => {
    keys.delete(e.code);
  });

  window.addEventListener("resize", () => {
    syncArenaDimensions(true);
  });

  if (isDailyArena) reseedDaily(0);
  syncArenaDimensions(false);
  initAmbientMotes();
  generateTerrain();
  spawnWave(1);
  if (arenaFloats) arenaFloats.hidden = true;
  updateHUD();
  broadcastBestScore();
  render();
  if (queryMode === "word" && tabWord) {
    selectTab(tabWord, false, false);
  } else {
    syncLoopActivity();
  }
  } // end if (canvas)

  // =========================================================================
  // PANEL 2: MOTTLE WORD CHALLENGE 2.0 (24-Word Shuffled Deck + NYT Morph)
  // =========================================================================
  const LETTER_PTS = {
    A: 1, B: 3, C: 3, D: 2, E: 1, F: 4, G: 2, H: 4, I: 1, J: 8, K: 5, L: 1, M: 3,
    N: 1, O: 1, P: 3, Q: 10, R: 1, S: 1, T: 1, U: 1, V: 4, W: 4, X: 8, Y: 4, Z: 10
  };
  const WWF_PTS = {
    A: 1, B: 4, C: 4, D: 2, E: 1, F: 4, G: 3, H: 3, I: 1, J: 10, K: 5, L: 2, M: 4,
    N: 2, O: 1, P: 4, Q: 10, R: 1, S: 1, T: 1, U: 2, V: 5, W: 4, X: 8, Y: 3, Z: 10
  };

  const WORD_POOL_24 = [
    { word: "MOTTLE", valid: true, clue: "Featured in NYT Connections (bottle -> mottle). Accepted in TWL & Collins!" },
    { word: "DAPPLE", valid: true, clue: "Direct synonym of mottle: rounded patches of light and shadow." },
    { word: "BLOTCH", valid: true, clue: "An irregular patch or stain of contrasting pigment." },
    { word: "MOTTLY", valid: false, clue: "Bluff! The real words are MOTTLED or MOTLEY (single T, E before Y)." },
    { word: "FLECKS", valid: true, clue: "Small spots, specks, or streaks of color on bark or stone." },
    { word: "CAMOED", valid: false, clue: "Bluff! Informal gamer slang — CAMOED is not in official Scrabble lexicons." },
    { word: "BRINDL", valid: false, clue: "Bluff! Missing the final E — the valid 7-letter coat pattern is BRINDLE." },
    { word: "BOTTLE", valid: true, clue: "NYT Connections baby-gear wordplay pair with MOTTLE." },
    { word: "MOTLEY", valid: true, clue: "Incongruously varied in color or character (11 Scrabble pts)." },
    { word: "PATCHY", valid: true, clue: "Unevenly spotted or distributed across mottled terrain (16 Scrabble pts)." },
    { word: "COVERT", valid: true, clue: "A thicket giving stealth shelter to wildlife (11 Scrabble pts)." },
    { word: "STREAK", valid: true, clue: "A narrow irregular band of contrasting color (10 Scrabble pts)." },
    { word: "BLOTTY", valid: false, clue: "Bluff! Standard dictionaries list BLOTCHY or BLOTTED, not BLOTTY." },
    { word: "DAPPEL", valid: false, clue: "Bluff! Misspelled ending — the valid English spelling is DAPPLE (-LE)." },
    { word: "SHADED", valid: true, clue: "Screened from direct light under forest canopy (11 Scrabble pts)." },
    { word: "CRYPTA", valid: false, clue: "Bluff! Latin anatomical plural; standard 6-letter Scrabble accepts CRYPTS." },
    { word: "LICHEN", valid: true, clue: "Symbiotic moss-like organism creating mottled rock patterns (11 Scrabble pts)." },
    { word: "CANOPY", valid: true, clue: "Upper forest layer filtering dappled sunlight (13 Scrabble pts)." },
    { word: "HIDDED", valid: false, clue: "Bluff! The valid past participle of hide is HIDDEN, never HIDDED." },
    { word: "MOSSES", valid: true, clue: "Soft spore-bearing cushions covering forest undergrowth." },
    { word: "SPOREY", valid: false, clue: "Bluff! Not accepted in TWL/CSW; valid 6-letter forms are SPORES or SPORAL." },
    { word: "METTLE", valid: true, clue: "Resilience and spirit — 1 vowel away from MOTTLE!" },
    { word: "FERNED", valid: false, clue: "Bluff! FERNERY and FERNY are valid, but FERNED is rejected in Scrabble." },
    { word: "SPECKS", valid: true, clue: "Tiny spots or particles of pigment (14 Scrabble pts)." }
  ];

  const MORPH_PUZZLES = [
    {
      from: "BOTTLE",
      target: "MOTTLE",
      idx: 0,
      toChar: "M",
      prompt: "NYT Connections Classic: Change 1 letter in BOTTLE to mean 'spot with camouflage blotches':",
      choices: [
        { idx: 0, ch: "M", label: "Tile 1: B → M (MOTTLE)" },
        { idx: 2, ch: "R", label: "Tile 3: T → R (BORTLE)" },
        { idx: 5, ch: "Y", label: "Tile 6: E → Y (BOTTLY)" }
      ]
    },
    {
      from: "FLOCKS",
      target: "FLECKS",
      idx: 2,
      toChar: "E",
      prompt: "Change 1 letter in FLOCKS to mean 'tiny mottled spots or particles of color':",
      choices: [
        { idx: 0, ch: "B", label: "Tile 1: F → B (BLOCKS)" },
        { idx: 2, ch: "E", label: "Tile 3: O → E (FLECKS)" },
        { idx: 4, ch: "T", label: "Tile 5: K → T (FLOCST)" }
      ]
    },
    {
      from: "CATCHY",
      target: "PATCHY",
      idx: 0,
      toChar: "P",
      prompt: "Change 1 letter in CATCHY to describe 'unevenly mottled ground cover':",
      choices: [
        { idx: 0, ch: "P", label: "Tile 1: C → P (PATCHY)" },
        { idx: 1, ch: "O", label: "Tile 2: A → O (COTCHY)" },
        { idx: 3, ch: "S", label: "Tile 4: C → S (CATSHY)" }
      ]
    },
    {
      from: "STREAM",
      target: "STREAK",
      idx: 5,
      toChar: "K",
      prompt: "Change 1 letter in STREAM to mean 'a contrasting stripe or band of pigment':",
      choices: [
        { idx: 1, ch: "C", label: "Tile 2: T → C (SCREAM)" },
        { idx: 4, ch: "O", label: "Tile 5: A → O (STREOM)" },
        { idx: 5, ch: "K", label: "Tile 6: M → K (STREAK)" }
      ]
    },
    {
      from: "SHARED",
      target: "SHADED",
      idx: 3,
      toChar: "D",
      prompt: "Change 1 letter in SHARED to mean 'screened from bright Seeker spotlights':",
      choices: [
        { idx: 2, ch: "O", label: "Tile 3: A → O (SHORED)" },
        { idx: 3, ch: "D", label: "Tile 4: R → D (SHADED)" },
        { idx: 5, ch: "K", label: "Tile 6: D → K (SHAREK)" }
      ]
    },
    {
      from: "COVERS",
      target: "COVERT",
      idx: 5,
      toChar: "T",
      prompt: "Change 1 letter in COVERS to mean 'concealed stealth undergrowth or secret shelter':",
      choices: [
        { idx: 0, ch: "H", label: "Tile 1: C → H (HOVERS)" },
        { idx: 2, ch: "W", label: "Tile 3: V → W (COWERS)" },
        { idx: 5, ch: "T", label: "Tile 6: S → T (COVERT)" }
      ]
    },
    {
      from: "BOSSES",
      target: "MOSSES",
      idx: 0,
      toChar: "M",
      prompt: "Change 1 letter in BOSSES to form 'soft green forest-floor stealth cushions':",
      choices: [
        { idx: 0, ch: "M", label: "Tile 1: B → M (MOSSES)" },
        { idx: 0, ch: "T", label: "Tile 1: B → T (TOSSES)" },
        { idx: 1, ch: "U", label: "Tile 2: O → U (BUSSES)" }
      ]
    },
    {
      from: "METTLE",
      target: "MOTTLE",
      idx: 1,
      toChar: "O",
      prompt: "Change 1 vowel in METTLE ('courage') to return to our signature camouflage word:",
      choices: [
        { idx: 0, ch: "K", label: "Tile 1: M → K (KETTLE)" },
        { idx: 1, ch: "O", label: "Tile 2: E → O (MOTTLE)" },
        { idx: 4, ch: "S", label: "Tile 5: L → S (METTSE)" }
      ]
    }
  ];

  const wgTiles = document.getElementById("wg-tiles");
  const wgClue = document.getElementById("wg-clue");
  const wgFeedback = document.getElementById("wg-feedback");
  const wgStreak = document.getElementById("wg-streak");
  const wgScore = document.getElementById("wg-score");
  const wgProgressFill = document.getElementById("wg-progress-fill");
  const wgActionsBluff = document.getElementById("wg-actions-bluff");
  const wgActionsMorph = document.getElementById("wg-actions-morph");
  const wgBtnValid = document.getElementById("wg-btn-valid");
  const wgBtnBluff = document.getElementById("wg-btn-bluff");
  const wgBtnNext = document.getElementById("wg-btn-next");
  const wgBtnNewDeck = document.getElementById("wg-btn-newdeck");
  const wgBtnShare = document.getElementById("wg-btn-share");
  const wgModeBtns = document.querySelectorAll("[data-wg-mode]");

  const RUN_LEN = 8;
  let wgSubMode = "bluff";
  let wgActiveDeck = [];
  let wgIdx = 0;
  let wgStreakVal = 0;
  let wgScoreVal = 0;
  let wgCorrectCount = 0;
  let wgLocked = false;

  function shuffleSlice(arr, count) {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    // Always include MOTTLE in Bluff mode so first-time players see the title word!
    if (arr === WORD_POOL_24) {
      const mottleItem = WORD_POOL_24[0];
      const picked = copy.filter((x) => x.word !== "MOTTLE").slice(0, count - 1);
      picked.splice(Math.floor(Math.random() * 3), 0, mottleItem);
      return picked;
    }
    return copy.slice(0, count);
  }

  function wordPts(word, table) {
    return [...word].reduce((acc, ch) => acc + (table[ch] || 1), 0);
  }

  if (wgTiles && wgBtnValid && wgBtnBluff && wgBtnNext) {
  function startWordRun(subMode = wgSubMode, userInitiated = false) {
    wgSubMode = subMode;
    wgIdx = 0;
    wgStreakVal = 0;
    wgScoreVal = 0;
    wgCorrectCount = 0;
    wgStreak.textContent = "0";
    wgScore.textContent = "0";
    wgActiveDeck =
      wgSubMode === "bluff" ? shuffleSlice(WORD_POOL_24, RUN_LEN) : shuffleSlice(MORPH_PUZZLES, RUN_LEN);
    if (userInitiated) {
      trackEvent("game_start", { mode: `word_${wgSubMode}`, biome: currentBiome });
    }
    renderWordCard();
  }

  function renderTilesForWord(word, highlightIdx = -1, statusClass = "") {
    wgTiles.innerHTML = "";
    [...word].forEach((ch, idx) => {
      const div = document.createElement("div");
      let cls = "tile";
      if (idx === highlightIdx && statusClass) cls += ` ${statusClass}`;
      else if (highlightIdx === -2 && statusClass) cls += ` ${statusClass}`;
      div.className = cls;
      div.innerHTML = `${ch}<sub>${LETTER_PTS[ch] || 1}</sub>`;
      wgTiles.appendChild(div);
    });
  }

  function renderWordCard() {
    wgLocked = false;
    wgFeedback.textContent = "";
    wgBtnNext.hidden = true;
    if (wgBtnNewDeck) wgBtnNewDeck.hidden = true;
    if (wgBtnShare) wgBtnShare.hidden = true;
    if (wgProgressFill) {
      wgProgressFill.style.width = `${((wgIdx + 1) / RUN_LEN) * 100}%`;
    }

    const item = wgActiveDeck[wgIdx];
    if (wgSubMode === "bluff") {
      if (wgActionsBluff) wgActionsBluff.hidden = false;
      if (wgActionsMorph) wgActionsMorph.hidden = true;
      renderTilesForWord(item.word);
      wgClue.textContent = `Round ${wgIdx + 1} of ${RUN_LEN}: Is "${item.word}" valid in official Scrabble?`;
      wgBtnValid.disabled = false;
      wgBtnBluff.disabled = false;
    } else {
      if (wgActionsBluff) wgActionsBluff.hidden = true;
      if (wgActionsMorph) {
        wgActionsMorph.hidden = false;
        wgActionsMorph.innerHTML = "";
        item.choices.forEach((choice) => {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "btn btn-ghost";
          btn.textContent = choice.label;
          btn.addEventListener("click", () => answerMorph(choice));
          wgActionsMorph.appendChild(btn);
        });
      }
      renderTilesForWord(item.from);
      wgClue.textContent = `Morph ${wgIdx + 1} of ${RUN_LEN}: ${item.prompt}`;
    }
  }

  function finalizeWordStep(correct, detailText) {
    if (correct) {
      wgCorrectCount += 1;
      wgStreakVal += 1;
      wgScoreVal += 100 * Math.min(wgStreakVal, 5);
      wgFeedback.textContent = `Correct! ${detailText}`;
      playComboPluck(Math.min(wgStreakVal + 1, 6));
    } else {
      wgStreakVal = 0;
      wgFeedback.textContent = `Not quite! ${detailText}`;
      playTone(210, 0.2, "sawtooth", 0.06);
    }
    wgStreak.textContent = String(wgStreakVal);
    wgScore.textContent = String(wgScoreVal);

    if (wgIdx + 1 >= RUN_LEN) {
      wgFeedback.textContent += ` • Set Complete: ${wgCorrectCount}/${RUN_LEN} (${wgScoreVal} pts)!`;
      if (wgBtnNewDeck) wgBtnNewDeck.hidden = false;
      if (wgBtnShare) wgBtnShare.hidden = false;
      trackEvent("word_set_complete", {
        sub_mode: wgSubMode,
        correct: wgCorrectCount,
        total: RUN_LEN,
        score: wgScoreVal
      });
    } else {
      wgBtnNext.hidden = false;
    }
  }

  function answerBluff(guessValid) {
    if (wgLocked) return;
    wgLocked = true;
    const item = wgActiveDeck[wgIdx];
    const correct = guessValid === item.valid;
    wgBtnValid.disabled = true;
    wgBtnBluff.disabled = true;
    const ptsNote = item.valid
      ? ` (${wordPts(item.word, LETTER_PTS)} Scrabble / ${wordPts(item.word, WWF_PTS)} WWF pts)`
      : "";
    renderTilesForWord(item.word, -2, correct ? "is-correct" : "is-wrong");
    finalizeWordStep(correct, `${item.clue}${ptsNote}`);
  }

  function answerMorph(choice) {
    if (wgLocked) return;
    wgLocked = true;
    const item = wgActiveDeck[wgIdx];
    if (wgActionsMorph) {
      wgActionsMorph.querySelectorAll("button").forEach((b) => {
        b.disabled = true;
      });
    }
    const correct = choice.idx === item.idx && choice.ch === item.toChar;
    renderTilesForWord(item.target, item.idx, correct ? "is-correct" : "is-wrong");
    const sPts = wordPts(item.target, LETTER_PTS);
    const wPts = wordPts(item.target, WWF_PTS);
    finalizeWordStep(
      correct,
      `${item.from} → ${item.target} (${sPts} Scrabble / ${wPts} WWF pts).`
    );
  }

  wgBtnValid.addEventListener("click", () => answerBluff(true));
  wgBtnBluff.addEventListener("click", () => answerBluff(false));
  wgBtnNext.addEventListener("click", () => {
    wgIdx += 1;
    renderWordCard();
  });
  if (wgBtnNewDeck) {
    wgBtnNewDeck.addEventListener("click", () => startWordRun(wgSubMode, true));
  }
  if (wgBtnShare) {
    wgBtnShare.addEventListener("click", async () => {
      const modeName = wgSubMode === "morph" ? "NYT 1-Letter Morph" : "Valid or Bluff";
      const txt = `Mottle Word Challenge (${modeName}) — ${wgCorrectCount}/${RUN_LEN} | Score: ${wgScoreVal} — Play at https://ismottleagame.net/?mode=word`;
      trackEvent("share_click", { share_type: "word_score", sub_mode: wgSubMode, score: wgScoreVal });
      try {
        await navigator.clipboard.writeText(txt);
        wgFeedback.textContent = "Copied Word Challenge score to clipboard!";
      } catch {
        wgFeedback.textContent = txt;
      }
    });
  }

  wgModeBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const nextMode = btn.dataset.wgMode;
      wgModeBtns.forEach((b) => {
        const active = b === btn;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-pressed", String(active));
      });
      startWordRun(nextMode, true);
    });
  });

  startWordRun("bluff", false);
  } // end if (wgTiles)

  // =========================================================================
  // 1-TO-1 CONTENT MICRO-TOOLS (#word-meaning Rack & #comparison Matcher)
  // =========================================================================
  const lexRack = document.getElementById("lex-tile-rack");
  const lexTotalPts = document.getElementById("lex-total-pts");
  const lexWwfPts = document.getElementById("lex-wwf-pts");
  const lexNote = document.getElementById("lex-note");
  const lexWordBtns = document.querySelectorAll("[data-lex-word]");
  const lexMultBtns = document.querySelectorAll("[data-lex-mult]");

  const LEX_NOTES = {
    MOTTLE: "Valid 6-letter noun & verb (8 Scrabble / 10 WWF pts): accepted in NASPA TWL and Collins CSW.",
    MOTTLES: "7-letter plural/verb hook (+S = 9 Scrabble / 11 WWF pts; +50 bonus if played as a 7-tile Bingo!).",
    MOTTLED: "7-letter past/adjective inflection (+D = 10 Scrabble / 12 WWF pts): 'dappled & mottled moss.'",
    MOTTLING: "8-letter gerund/noun extension (11 Scrabble / 15 WWF pts; hooks onto an open board tile).",
    BOTTLE: "NYT Connections Wordplay Group: change 1st letter of baby gear (B → M) to transform BOTTLE into MOTTLE."
  };

  let lexWord = "MOTTLE";
  let lexMult = "1";

  function updateLexiconRack() {
    if (!lexRack || !lexTotalPts) return;
    lexRack.innerHTML = "";
    let total = 0;
    let totalWwf = 0;
    [...lexWord].forEach((ch, idx) => {
      const basePt = LETTER_PTS[ch] || 1;
      const wwfPt = WWF_PTS[ch] || 1;
      const effPt = lexMult === "tl1" && idx === 0 ? basePt * 3 : basePt;
      const effWwf = lexMult === "tl1" && idx === 0 ? wwfPt * 3 : wwfPt;
      total += effPt;
      totalWwf += effWwf;
      const tile = document.createElement("div");
      const highlight = (lexWord === "BOTTLE" && idx === 0) || (lexMult === "tl1" && idx === 0);
      tile.className = highlight ? "tile is-bonus" : "tile";
      tile.innerHTML = `${ch}<sub>${basePt}</sub>`;
      lexRack.appendChild(tile);
    });
    if (lexMult === "2") {
      total *= 2;
      totalWwf *= 2;
    }
    if (lexMult === "3") {
      total *= 3;
      totalWwf *= 3;
    }
    lexTotalPts.textContent = String(total);
    if (lexWwfPts) lexWwfPts.textContent = String(totalWwf);
    if (lexNote && LEX_NOTES[lexWord]) {
      lexNote.textContent = LEX_NOTES[lexWord];
    }
  }

  lexWordBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const nextWord = btn.dataset.lexWord;
      lexWord = nextWord === "BOTTLE" && lexWord === "BOTTLE" ? "MOTTLE" : nextWord;
      lexWordBtns.forEach((b) => {
        const active = b.dataset.lexWord === lexWord || (b.dataset.lexWord === "BOTTLE" && lexWord === "BOTTLE");
        b.classList.toggle("is-active", active && !(b.dataset.lexWord === "MOTTLE" && lexWord === "BOTTLE"));
        b.setAttribute("aria-pressed", String(b.classList.contains("is-active")));
      });
      updateLexiconRack();
      trackEvent("lexicon_interact", { word: lexWord, multiplier: lexMult });
    });
  });

  lexMultBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      lexMult = btn.dataset.lexMult;
      lexMultBtns.forEach((b) => {
        const active = b === btn;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-pressed", String(active));
      });
      updateLexiconRack();
      trackEvent("lexicon_interact", { word: lexWord, multiplier: lexMult });
    });
  });

  // Search Intent Quick-Resolver
  const intentBtns = document.querySelectorAll("[data-intent]");
  const intentResult = document.getElementById("intent-result");
  const INTENT_COPY = {
    stealth:
      '<strong>Match: Mottle &ndash; Hide &amp; Seek (Double T).</strong> Jump up to the live 4-biome arena above to snatch fireflies, freeze at &ge;75% Camo, and trigger +75 Ghost Stealth bonuses.',
    scrabble:
      '<strong>Match: MOTTLE (Valid Scrabble &amp; NYT Connections Word).</strong> Accepted as both a noun and verb in TWL &amp; Collins dictionaries (8 Scrabble / 10 WWF pts). Test yourself in the Word Challenge tab!',
    motel:
      '<strong>Spelling Check: Motel (Single T, E-L) vs. Mottle (Double T, L-E).</strong> Hospitality management sims use "Motel", whereas Mottle refers to spotted camouflage coloring and Star Lord\'s stealth browser game.'
  };

  intentBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const key = btn.dataset.intent;
      if (!INTENT_COPY[key] || !intentResult) return;
      intentBtns.forEach((b) => {
        const active = b === btn;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-pressed", String(active));
      });
      intentResult.innerHTML = INTENT_COPY[key];
    });
  });

  // Mobile-Only Sticky Quick-Play Bar
  const mobileBar = document.getElementById("mobile-sticky-bar");
  const playSection = document.getElementById("play");
  if (mobileBar && playSection) {
    let playInView = true;
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(
        (entries) => {
          playInView = entries[0]?.isIntersecting ?? false;
          mobileBar.classList.toggle("is-visible", window.scrollY > 520 && !playInView);
        },
        { threshold: 0.15 }
      ).observe(playSection);
    }
    window.addEventListener(
      "scroll",
      () => {
        mobileBar.classList.toggle("is-visible", window.scrollY > 520 && !playInView);
      },
      { passive: true }
    );
  }

  // =========================================================================
  // CLUSTER PAGE MICRO-TOOLS: Daily 3-Step Morph, Hook Explorer, Board Matcher
  // =========================================================================
  const dailyNumEl = document.getElementById("daily-edition-num");
  const dailyDateEl = document.getElementById("daily-utc-date");
  const dailyBiomeEl = document.getElementById("daily-biome-name");
  const dailyStreakEl = document.getElementById("daily-streak-count");
  const dailyBestEl = document.getElementById("daily-best-readout");
  const dailyShareCardBtn = document.getElementById("btn-daily-combined-share");
  const dailyShareMsg = document.getElementById("daily-combined-msg");

  function refreshDailyHeaderUI() {
    if (dailyNumEl) dailyNumEl.textContent = `#${DAILY_INFO.dayNum}`;
    if (dailyDateEl) dailyDateEl.textContent = DAILY_INFO.dateStr;
    if (dailyBiomeEl) dailyBiomeEl.textContent = BIOMES[DAILY_INFO.biomeKey].label;
    if (dailyStreakEl) {
      const s = Number(localStorage.getItem("mottle_daily_streak") || 0);
      dailyStreakEl.textContent = `${s} Day${s === 1 ? "" : "s"}`;
    }
    if (dailyBestEl) {
      const db = Number(localStorage.getItem(`mottle_daily_best_${DAILY_INFO.dateStr}`) || 0);
      dailyBestEl.textContent = db > 0 ? `${db.toLocaleString()} pts` : "Unplayed";
    }
  }
  refreshDailyHeaderUI();
  window.addEventListener("mottle:dailyupdate", refreshDailyHeaderUI);

  const dmStage = document.getElementById("daily-morph-stage");
  if (dmStage) {
    const dmRng = mulberry32((DAILY_INFO.seed ^ 0x9e3779b9) >>> 0);
    const pool = [...MORPH_PUZZLES];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(dmRng() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    const dailySet = pool.slice(0, 3);
    let dmIdx = 0;
    const dmResults = [];
    const dmTiles = document.getElementById("dm-tiles");
    const dmPrompt = document.getElementById("dm-prompt");
    const dmChoices = document.getElementById("dm-choices");
    const dmStatus = document.getElementById("dm-status");

    function renderDmStep() {
      if (!dmTiles || !dmPrompt || !dmChoices || !dmStatus) return;
      if (dmIdx >= dailySet.length) {
        const emojis = dmResults.map((ok) => (ok ? "🟩" : "🟨")).join("");
        const solved = dmResults.filter(Boolean).length;
        localStorage.setItem(`mottle_daily_morph_${DAILY_INFO.dateStr}`, emojis);
        dmPrompt.textContent = `Daily Word Morph #${DAILY_INFO.dayNum} Complete: ${solved}/3 (${emojis})`;
        dmChoices.innerHTML = "";
        dmStatus.textContent = "Now run Today's Camouflage Arena above or copy your combined Daily Scorecard!";
        trackEvent("daily_morph_complete", {
          daily_seed: DAILY_INFO.dateStr,
          solved
        });
        return;
      }
      const step = dailySet[dmIdx];
      dmTiles.innerHTML = "";
      [...step.from].forEach((ch) => {
        const d = document.createElement("div");
        d.className = "tile";
        d.innerHTML = `${ch}<sub>${LETTER_PTS[ch] || 1}</sub>`;
        dmTiles.appendChild(d);
      });
      dmPrompt.textContent = `Clue ${dmIdx + 1} of 3: ${step.prompt}`;
      dmChoices.innerHTML = "";
      step.choices.forEach((c) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "btn btn-ghost";
        b.textContent = c.label;
        b.addEventListener("click", () => {
          const ok = c.idx === step.idx && c.ch === step.toChar;
          dmResults.push(ok);
          dmStatus.textContent = ok
            ? `Spot on! ${step.from} → ${step.target} (${wordPts(step.target, LETTER_PTS)} Scrabble / ${wordPts(step.target, WWF_PTS)} WWF pts).`
            : `Close! The valid morph was ${step.from} → ${step.target}.`;
          dmIdx += 1;
          renderDmStep();
        });
        dmChoices.appendChild(b);
      });
    }
    renderDmStep();
  }

  if (dailyShareCardBtn) {
    dailyShareCardBtn.addEventListener("click", async () => {
      const db = Number(localStorage.getItem(`mottle_daily_best_${DAILY_INFO.dateStr}`) || 0);
      const dg = localStorage.getItem(`mottle_daily_grade_${DAILY_INFO.dateStr}`) || "Unplayed";
      const dm = localStorage.getItem(`mottle_daily_morph_${DAILY_INFO.dateStr}`) || "⬜⬜⬜";
      const card = `Mottle Daily #${DAILY_INFO.dayNum} (${DAILY_INFO.dateStr})\nBiome: ${BIOMES[DAILY_INFO.biomeKey].label}\nStealth Seed: ${db > 0 ? `${db.toLocaleString()} pts (${dg})` : "Pending"}\nWord Morph: ${dm}\nhttps://ismottleagame.net/daily/`;
      trackEvent("share_click", { share_type: "daily_combined_card", daily_seed: DAILY_INFO.dateStr });
      try {
        await navigator.clipboard.writeText(card);
        if (dailyShareMsg) dailyShareMsg.textContent = "Copied Daily Mottle scorecard!";
      } catch {
        if (dailyShareMsg) dailyShareMsg.textContent = card;
      }
    });
  }

  // Scrabble Hook & Blank-Tile Explorer (/mottle-scrabble-word/)
  const hookLettersWrap = document.getElementById("hook-letter-buttons");
  const hookOutput = document.getElementById("hook-explorer-output");
  if (hookLettersWrap && hookOutput) {
    const HOOK_DB = {
      B: { plays: ["BOTTLE (8 Scrabble / 10 WWF) — Front hook replacement (NYT Connections pair)"], hit: true },
      D: { plays: ["MOTTLED (10 Scrabble / 12 WWF) — Back hook +D (past tense / adjective)"], hit: true },
      E: { plays: ["METTLE (8 Scrabble / 10 WWF) — Vowel swap O→E ('resilience & spirit')"], hit: true },
      G: { plays: ["MOTTLING (11 Scrabble / 15 WWF) — +ING extension on open I-N-G lane"], hit: true },
      K: { plays: ["KETTLE (10 Scrabble / 11 WWF) — Parallel -TTLE rhyme hook"], hit: false },
      L: { plays: ["LITTLE (6 Scrabble / 8 WWF) — Common -TTLE board pattern"], hit: false },
      M: { plays: ["MOTTLE (8 Scrabble / 10 WWF) — Base 6-letter noun & verb (TWL / CSW)"], hit: true },
      N: { plays: ["NETTLE (6 Scrabble / 8 WWF) — Botanical stinging plant (-TTLE family)"], hit: false },
      R: { plays: ["MOTTLER (9 Scrabble / 11 WWF) — Back hook +R (agent noun: one who mottles!, valid TWL/CSW)"], hit: true },
      S: { plays: ["MOTTLES (9 Scrabble / 11 WWF) — Back hook +S (+50 pts if all 7 rack tiles played!)"], hit: true },
      T: { plays: ["TOTTLE (6 Scrabble / 7 WWF) — Valid Collins CSW / TWL verb ('to toddle')"], hit: true },
      W: { plays: ["WATTLE (9 Scrabble / 10 WWF) — Woven twigs / acacia (-TTLE cousin)"], hit: false },
      Y: { plays: ["MOTLEY (11 Scrabble / 12 WWF) — Drops one T + Y ('variegated coloring'); note MOTTLY is invalid!"], hit: true }
    };
    "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").forEach((letter) => {
      const btn = document.createElement("button");
      btn.type = "button";
      const entry = HOOK_DB[letter];
      btn.className = entry && entry.hit ? "hook-btn is-hit" : "hook-btn";
      if (letter === "S") btn.classList.add("is-active");
      btn.textContent = letter;
      btn.setAttribute("aria-label", `Test tile ${letter} with MOTTLE`);
      btn.addEventListener("click", () => {
        hookLettersWrap.querySelectorAll(".hook-btn").forEach((b) => b.classList.remove("is-active"));
        btn.classList.add("is-active");
        trackEvent("lexicon_interact", { word: `HOOK_${letter}`, multiplier: "hook_finder" });
        if (entry) {
          hookOutput.innerHTML = `<strong>Tile +${letter}:</strong> ${entry.plays.join(" &bull; ")}`;
        } else {
          hookOutput.innerHTML = `<strong>Tile +${letter}:</strong> No direct 7-letter hook (` +
            `<code>${letter}MOTTLE</code> and <code>MOTTLE${letter}</code> are both invalid in TWL &amp; Collins CSW). Save <code>MOTTLE</code> (8/10 pts) or play parallel hooks!`;
        }
      });
      hookLettersWrap.appendChild(btn);
    });
  }

  // Board Game Symptom Matcher (/is-mottle-a-board-game/)
  const bgBtns = document.querySelectorAll("[data-bg-clue]");
  const bgOut = document.getElementById("boardgame-matcher-result");
  if (bgBtns.length && bgOut) {
    const BG_RESULTS = {
      scrabble:
        '<strong>Likely Match: Scrabble / Words With Friends Dispute.</strong> There is no boxed board game named <em>Mottle</em> — players search "Mottle board game" during tabletop word games! Confirm it: <strong>MOTTLE is 100% legal</strong> (8 pts in Scrabble, 10 pts in WWF). <a href="/mottle-scrabble-word/">Open full tile &amp; hook chart &rarr;</a>',
      spotit:
        '<strong>Likely Match: Spot It! (Dobble) or Spotle.</strong> If you remember circular cards covered in spotted symbols where everyone races to spot matching icons, that tabletop hit is <em>Spot It!</em> (published as <em>Dobble</em> in Europe).',
      chameleon:
        '<strong>Likely Match: The Chameleon (Social Deduction Board Game).</strong> If one player had to "blend in" and camouflage their secret word guess around a 4&times;4 topic card grid without getting caught, you are thinking of <em>The Chameleon</em> by Big Potato Games.',
      azul:
        '<strong>Likely Match: Azul / Calico / Cascadia (Pattern Tile Drafting).</strong> If you drafted colorful speckled ceramic tiles or mottled wildlife tokens onto a personal board, check <em>Azul</em>, <em>Calico</em>, or <em>Cascadia</em> — or play our browser camouflage stealth edition on the <a href="/">homepage</a>!'
    };
    bgBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const k = btn.dataset.bgClue;
        if (!BG_RESULTS[k]) return;
        bgBtns.forEach((b) => {
          const active = b === btn;
          b.classList.toggle("is-active", active);
          b.setAttribute("aria-pressed", String(active));
        });
        bgOut.innerHTML = BG_RESULTS[k];
        trackEvent("lexicon_interact", { word: `BOARD_${k}`, multiplier: "board_matcher" });
      });
    });
  }
})();
