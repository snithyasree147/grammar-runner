(() => {
  "use strict";

  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  const hudProgress = document.getElementById("hud-progress");
  const hudSpeed = document.getElementById("hud-speed");
  const hudTopic = document.getElementById("hud-topic");
  const hudTime = document.getElementById("hud-time");
  const hudScore = document.getElementById("hud-score");
  const hudStreak = document.getElementById("hud-streak");
  const hudAction = document.getElementById("hud-action");

  const WIDTH = canvas.width;
  const HEIGHT = canvas.height;

  // Track geometry (three running lanes for multiple grammar gates)
  const TRACK_TOP = 246;
  const TRACK_HEIGHT = 252;
  const LANE_HEIGHT = TRACK_HEIGHT / 3;
  const LANES = [
    TRACK_TOP + LANE_HEIGHT * 0.5, // Lane 0 (Top)
    TRACK_TOP + LANE_HEIGHT * 1.5, // Lane 1 (Middle)
    TRACK_TOP + LANE_HEIGHT * 2.5, // Lane 2 (Bottom)
  ];

  // Category colors for Level 5 Final Grammar Examination (all topics)
  const CATEGORY_COLORS = {
    Noun: "#38bdf8",
    Verb: "#4ade80",
    Pronoun: "#c084fc",
    Adjective: "#fbbf24",
    Present: "#4ade80",
    Past: "#38bdf8",
    Future: "#f472b6",
    Agreement: "#38bdf8",
    Conjunction: "#4ade80",
    Preposition: "#c084fc",
    Correction: "#fbbf24",
  };

  // Level 5 Final Grammar Examination — mixed questions from Levels 1–4
  const GATE_PROMPTS = [
    {
      category: "Noun",
      title: "Choose the correct plural noun:",
      correct: "Three children are reading.",
      distractors: ["Three childs are reading.", "Three child are reading."],
    },
    {
      category: "Verb",
      title: "Choose the correct verb form:",
      correct: "She goes to school daily.",
      distractors: ["She go to school daily.", "She going to school daily."],
    },
    {
      category: "Pronoun",
      title: "Choose the correct pronoun:",
      correct: "She and I finished first.",
      distractors: ["Her and me finished first.", "She and me finished first."],
    },
    {
      category: "Adjective",
      title: "Choose the correct adjective:",
      correct: "That cake tastes better.",
      distractors: ["That cake tastes more good.", "That cake tastes bestest."],
    },
    {
      category: "Present",
      title: "Choose the correct present tense:",
      correct: "The sun rises in the east.",
      distractors: ["The sun rise in the east.", "The sun risen in the east."],
    },
    {
      category: "Past",
      title: "Choose the correct past tense:",
      correct: "They went to the museum.",
      distractors: ["They goed to the museum.", "They gone to the museum."],
    },
    {
      category: "Future",
      title: "Choose the correct future tense:",
      correct: "We will travel next Monday.",
      distractors: ["We will traveling next Monday.", "We will travels next Monday."],
    },
    {
      category: "Agreement",
      title: "Choose the correct subject-verb agreement:",
      correct: "Neither student was late.",
      distractors: ["Neither student were late.", "Neither students was late."],
    },
    {
      category: "Conjunction",
      title: "Choose the correct conjunction:",
      correct: "I stayed home because it rained.",
      distractors: ["I stayed home although it rained.", "I stayed home but it rained."],
    },
    {
      category: "Preposition",
      title: "Choose the correct preposition:",
      correct: "She is good at solving puzzles.",
      distractors: ["She is good in solving puzzles.", "She is good on solving puzzles."],
    },
    {
      category: "Correction",
      title: "Choose the corrected sentence:",
      correct: "Between you and me, it works.",
      distractors: ["Between you and I, it works.", "Between your and me, it works."],
    },
    {
      category: "Agreement",
      title: "Choose the correct subject-verb agreement:",
      correct: "The list of items is ready.",
      distractors: ["The list of items are ready.", "The list of item were ready."],
    },
  ];

  const ROUND_DURATION = 60; // seconds
  const QUESTION_TIME = 8; // tight final boss per-question countdown
  const BASE_SPEED = 290;
  const MAX_SPEED = 530;
  const LEVEL_2_GOAL = 12; // consecutive final boss questions
  const TARGET_SCORE = 120; // final boss high-score target

  // Game state
  const state = {
    mode: "tutorial", // "tutorial" | "playing" | "gameover"
    paused: false,
    speed: 220, // pixels per second
    worldTime: 0,
    trackOffset: 0,
    timeLeft: ROUND_DURATION,
    questionTimeLeft: QUESTION_TIME,
    questionTimeMax: QUESTION_TIME,
    score: 0,
    bestScore: Number(localStorage.getItem("grammarRunnerBest") || 0),
    streak: 0,
    correctCount: 0,
    incorrectCount: 0,
    gatesPassed: 0,
    promptIndex: 0,
    lastTimestamp: 0,
    flashAlpha: 0,
    flashColor: "#22c55e",
    hazardCooldown: 0,
    invulnTime: 0,
    feedback: null, // { text, color, x, y, life, maxLife }
  };

  // Moving track hazards (hurdles & rolling cones)
  const hazards = [];

  // Player sprite state (smooth horizontal movement, lane switching, jumping)
  const player = {
    x: 165,
    vx: 0,
    minX: 90,
    maxX: 620,
    accel: 2300,
    maxSpeed: 380,
    friction: 12,
    lane: 0,
    y: LANES[0],
    targetY: LANES[0],
    jumpY: 0,
    jumpVy: 0,
    gravity: 1750,
    jumpForce: 620,
    isGrounded: true,
    squash: 1,
    runCycle: 0,
    width: 44,
    height: 66,
  };

  // Input state for smooth held movement
  const keys = {
    left: false,
    right: false,
  };

  // Parallax background elements
  const clouds = [
    { x: 110, y: 68, scale: 1.0, speed: 18 },
    { x: 390, y: 48, scale: 0.78, speed: 12 },
    { x: 670, y: 82, scale: 1.15, speed: 22 },
    { x: 910, y: 55, scale: 0.85, speed: 15 },
  ];

  const trees = [
    { x: 90, scale: 1.0 },
    { x: 240, scale: 0.85 },
    { x: 430, scale: 1.1 },
    { x: 610, scale: 0.9 },
    { x: 780, scale: 1.05 },
    { x: 940, scale: 0.8 },
  ];

  // Three grammar gates with dynamic positioning patterns
  const gatePair = {
    x: WIDTH - 290,
    width: 280,
    triggered: false,
    chosenLane: -1,
    pattern: "standard", // "standard" | "staggered" | "shifting"
    shifted: false,
    prompt: GATE_PROMPTS[0],
    gates: [
      { lane: 0, xOffset: 0, y: LANES[0], label: "", isCorrect: false, color: "#0ea5e9", accent: "#38bdf8" },
      { lane: 1, xOffset: 0, y: LANES[1], label: "", isCorrect: false, color: "#8b5cf6", accent: "#a78bfa" },
      { lane: 2, xOffset: 0, y: LANES[2], label: "", isCorrect: false, color: "#d97706", accent: "#fbbf24" },
    ],
  };

  function populateGatePair(prompt) {
    const patternRoll = Math.random();
    gatePair.pattern = patternRoll < 0.35 ? "staggered" : patternRoll < 0.65 ? "shifting" : "standard";
    gatePair.shifted = false;

    const options = [
      { label: prompt.correct, isCorrect: true },
      { label: prompt.distractors[0], isCorrect: false },
      { label: prompt.distractors[1], isCorrect: false },
    ];
    // Fisher-Yates shuffle across the 3 lanes
    for (let i = options.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [options[i], options[j]] = [options[j], options[i]];
    }

    gatePair.prompt = prompt;
    gatePair.triggered = false;
    gatePair.chosenLane = -1;
    // Slightly tighten per-question countdown as round progresses
    const progress = 1 - state.timeLeft / ROUND_DURATION;
    state.questionTimeMax = Math.max(5.0, QUESTION_TIME - progress * 3.0);
    state.questionTimeLeft = state.questionTimeMax;

    for (let lane = 0; lane < 3; lane += 1) {
      gatePair.gates[lane].lane = lane;
      gatePair.gates[lane].y = LANES[lane];
      gatePair.gates[lane].xOffset =
        gatePair.pattern === "staggered" ? (lane === 1 ? -40 : lane === 2 ? 40 : 0) : 0;
      gatePair.gates[lane].label = options[lane].label;
      gatePair.gates[lane].isCorrect = options[lane].isCorrect;
    }
    hudTopic.textContent = prompt.category;
  }

  function resetGatePair() {
    state.promptIndex = (state.promptIndex + 1) % GATE_PROMPTS.length;
    const progress = 1 - state.timeLeft / ROUND_DURATION;
    // Shrink spawn gap as speed increases so player has less decision time
    gatePair.x = WIDTH + Math.max(40, 120 - progress * 80);
    populateGatePair(GATE_PROMPTS[state.promptIndex]);
  }

  function showFeedback(text, color, x, y) {
    state.feedback = { text, color, x, y, life: 1.15, maxLife: 1.15 };
  }

  function setLane(laneIndex) {
    const clamped = Math.max(0, Math.min(LANES.length - 1, laneIndex));
    player.lane = clamped;
    player.targetY = LANES[clamped];
  }

  populateGatePair(GATE_PROMPTS[0]);

  function startGame() {
    state.mode = "playing";
    state.paused = false;
    state.speed = BASE_SPEED;
    state.timeLeft = ROUND_DURATION;
    state.score = 0;
    state.streak = 0;
    state.correctCount = 0;
    state.incorrectCount = 0;
    state.gatesPassed = 0;
    state.promptIndex = 0;
    state.feedback = null;
    state.flashAlpha = 0;
    state.hazardCooldown = 1.6;
    state.invulnTime = 0;
    hazards.length = 0;
    player.x = 165;
    player.vx = 0;
    player.jumpY = 0;
    player.jumpVy = 0;
    player.isGrounded = true;
    setLane(1);
    gatePair.x = WIDTH - 200;
    populateGatePair(GATE_PROMPTS[0]);
    hudTime.textContent = `${ROUND_DURATION}s`;
    hudProgress.textContent = `0/${LEVEL_2_GOAL}`;
    hudSpeed.textContent = "1.0x";
    hudScore.textContent = "0";
    hudStreak.textContent = "0";
    hudAction.textContent = "Running";
  }

  function triggerJump() {
    if (state.mode !== "playing" || !player.isGrounded || state.paused) return;
    player.isGrounded = false;
    player.jumpVy = -player.jumpForce;
    player.squash = 1.18;
    hudAction.textContent = "Jumping";
  }

  // Input handling
  window.addEventListener("keydown", (event) => {
    const key = event.key.toLowerCase();
    if (state.mode === "tutorial" || state.mode === "gameover" || state.mode === "complete") {
      if (key === "enter" || key === " ") {
        event.preventDefault();
        startGame();
      }
      return;
    }

    if (key === "arrowleft" || key === "a") {
      event.preventDefault();
      keys.left = true;
    } else if (key === "arrowright" || key === "d") {
      event.preventDefault();
      keys.right = true;
    } else if (key === "arrowup" || key === "w") {
      event.preventDefault();
      setLane(player.lane - 1);
    } else if (key === "arrowdown" || key === "s") {
      event.preventDefault();
      setLane(player.lane + 1);
    } else if (key === " ") {
      event.preventDefault();
      triggerJump();
    } else if (key === "p") {
      event.preventDefault();
      state.paused = !state.paused;
      hudAction.textContent = state.paused
        ? "Paused"
        : player.isGrounded
          ? "Running"
          : "Jumping";
    }
  });

  window.addEventListener("keyup", (event) => {
    const key = event.key.toLowerCase();
    if (key === "arrowleft" || key === "a") {
      keys.left = false;
    } else if (key === "arrowright" || key === "d") {
      keys.right = false;
    }
  });

  canvas.addEventListener("pointerdown", (event) => {
    if (state.mode === "tutorial" || state.mode === "gameover" || state.mode === "complete") {
      startGame();
      return;
    }
    const rect = canvas.getBoundingClientRect();
    const scaleY = HEIGHT / rect.height;
    const clickY = (event.clientY - rect.top) * scaleY;
    if (clickY >= TRACK_TOP && clickY <= TRACK_TOP + TRACK_HEIGHT) {
      const clickedLane = Math.floor((clickY - TRACK_TOP) / LANE_HEIGHT);
      setLane(clickedLane);
    } else {
      setLane((player.lane + 1) % LANES.length);
    }
  });

  // Update simulation
  function update(dt) {
    if (state.mode !== "playing" || state.paused) return;

    // Countdown timer
    state.timeLeft = Math.max(0, state.timeLeft - dt);
    hudTime.textContent = `${Math.ceil(state.timeLeft)}s`;

    // Per-question countdown timer (only while gate hasn't been answered yet)
    if (!gatePair.triggered) {
      state.questionTimeLeft = Math.max(0, state.questionTimeLeft - dt);
      if (state.questionTimeLeft <= 0) {
        gatePair.triggered = true;
        gatePair.chosenLane = -1;
        state.streak = 0;
        state.incorrectCount += 1;
        state.score = Math.max(0, state.score - 5);
        state.timeLeft = Math.max(0, state.timeLeft - 3);
        state.flashColor = "#ef4444";
        state.flashAlpha = 0.24;
        hudScore.textContent = String(state.score);
        hudStreak.textContent = String(state.streak);
        hudTime.textContent = `${Math.ceil(state.timeLeft)}s`;
        showFeedback("⏰ Time's Up! -5 pts · -3s", "#ef4444", player.x, player.y + player.jumpY - 58);
      }
    }

    // Gradually ramp running speed over the round + slight boost per gate passed
    const timeProgress = 1 - state.timeLeft / ROUND_DURATION;
    const targetSpeed = Math.min(
      MAX_SPEED,
      BASE_SPEED + timeProgress * 155 + state.gatesPassed * 6
    );
    state.speed += (targetSpeed - state.speed) * Math.min(1, dt * 3);
    hudSpeed.textContent = `${(state.speed / BASE_SPEED).toFixed(1)}x`;

    if (state.timeLeft <= 0) {
      state.mode = "gameover";
      state.bestScore = Math.max(state.bestScore, state.score);
      localStorage.setItem("grammarRunnerBest", String(state.bestScore));
      hudAction.textContent = "Finished";
      return;
    }

    state.worldTime += dt;
    state.trackOffset = (state.trackOffset + state.speed * dt) % 120;

    // Smooth horizontal movement (left-right positioning)
    let moveDir = 0;
    if (keys.left) moveDir -= 1;
    if (keys.right) moveDir += 1;

    if (moveDir !== 0) {
      player.vx += moveDir * player.accel * dt;
      player.vx = Math.max(-player.maxSpeed, Math.min(player.maxSpeed, player.vx));
    } else {
      player.vx -= player.vx * Math.min(1, player.friction * dt);
      if (Math.abs(player.vx) < 4) player.vx = 0;
    }

    player.x += player.vx * dt;
    player.x = Math.max(player.minX, Math.min(player.maxX, player.x));

    // Smooth lane transition
    player.y += (player.targetY - player.y) * Math.min(1, dt * 14);

    // Jump physics
    if (!player.isGrounded) {
      player.jumpVy += player.gravity * dt;
      player.jumpY += player.jumpVy * dt;
      if (player.jumpY >= 0) {
        player.jumpY = 0;
        player.jumpVy = 0;
        player.isGrounded = true;
        player.squash = 0.84;
        hudAction.textContent = "Running";
      }
    }

    // Smoothly relax squash/stretch back to 1
    player.squash += (1 - player.squash) * Math.min(1, dt * 12);

    // Adjust run animation speed slightly with horizontal velocity
    const runSpeed = 13 + (player.vx / player.maxSpeed) * 4;
    player.runCycle += dt * (player.isGrounded ? runSpeed : 4);

    // Move clouds
    for (const cloud of clouds) {
      cloud.x -= cloud.speed * dt;
      if (cloud.x < -140) cloud.x = WIDTH + 120;
    }

    // Move distant trees
    for (const tree of trees) {
      tree.x -= state.speed * 0.35 * dt;
      if (tree.x < -70) tree.x = WIDTH + 70;
    }

    // Move the three grammar gates toward the player
    gatePair.x -= state.speed * dt;

    // Shifting pattern: swap two lanes once mid-approach (plenty of time to react)
    if (gatePair.pattern === "shifting" && !gatePair.shifted && gatePair.x < WIDTH * 0.62) {
      gatePair.shifted = true;
      const a = Math.floor(Math.random() * LANES.length);
      const b = (a + 1 + Math.floor(Math.random() * (LANES.length - 1))) % LANES.length;
      const tempLane = gatePair.gates[a].lane;
      gatePair.gates[a].lane = gatePair.gates[b].lane;
      gatePair.gates[b].lane = tempLane;
    }

    // Smoothly slide gates toward their current lane Y
    for (const gate of gatePair.gates) {
      gate.y += (LANES[gate.lane] - gate.y) * Math.min(1, dt * 10);
    }

    if (!gatePair.triggered && gatePair.x <= player.x + 16 && gatePair.x + gatePair.width >= player.x - 16) {
      gatePair.triggered = true;
      gatePair.chosenLane = player.lane;
      state.gatesPassed += 1;

      const selectedGate = gatePair.gates.find((g) => g.lane === player.lane) || gatePair.gates[0];
      if (selectedGate.isCorrect) {
        const speedBonus = Math.ceil((state.questionTimeLeft / state.questionTimeMax) * 5);
        const streakBonus = state.streak >= 1 ? 2 : 0;
        const pointsEarned = 10 + speedBonus + streakBonus;
        state.score += pointsEarned;
        state.streak += 1;
        state.correctCount += 1;
        state.flashColor = "#22c55e";
        state.flashAlpha = 0.22;
        const bonusLabel = speedBonus > 0 ? ` (+${speedBonus} fast)` : "";
        showFeedback(`✓ Correct! +${pointsEarned}${bonusLabel}`, "#22c55e", player.x, player.y + player.jumpY - 58);
      } else {
        state.streak = 0;
        state.incorrectCount += 1;
        state.score = Math.max(0, state.score - 5);
        state.timeLeft = Math.max(0, state.timeLeft - 3);
        state.flashColor = "#ef4444";
        state.flashAlpha = 0.24;
        hudTime.textContent = `${Math.ceil(state.timeLeft)}s`;
        showFeedback("✗ Incorrect! -5 pts · -3s", "#ef4444", player.x, player.y + player.jumpY - 58);
      }

      hudScore.textContent = String(state.score);
      hudStreak.textContent = String(state.streak);
      hudProgress.textContent = `${state.gatesPassed}/${LEVEL_2_GOAL}`;

      if (state.gatesPassed >= LEVEL_2_GOAL) {
        const timeBonus = Math.ceil(state.timeLeft);
        state.score += timeBonus;
        state.bestScore = Math.max(state.bestScore, state.score);
        localStorage.setItem("grammarRunnerBest", String(state.bestScore));
        hudScore.textContent = String(state.score);
        hudAction.textContent = "Complete!";
        state.mode = "complete";
      }
    }

    if (state.flashAlpha > 0) {
      state.flashAlpha = Math.max(0, state.flashAlpha - dt * 0.85);
    }

    if (state.invulnTime > 0) {
      state.invulnTime = Math.max(0, state.invulnTime - dt);
    }

    // Spawn combined hazard patterns (hurdles, cones, lane-changing sweepers, staggered pairs)
    state.hazardCooldown -= dt;
    const gateFarEnough = gatePair.x > WIDTH - 140 || gatePair.x + gatePair.width < WIDTH - 260;
    if (state.hazardCooldown <= 0 && gateFarEnough) {
      const pattern = Math.random();
      if (pattern < 0.25) {
        // Moving barrier (wide striped bar — jump or switch lanes)
        const lane = Math.floor(Math.random() * LANES.length);
        hazards.push({
          x: WIDTH + 60,
          lane,
          y: LANES[lane],
          type: "barrier",
          width: 56,
          height: 26,
          speed: state.speed + 20,
          hit: false,
        });
      } else if (pattern < 0.55) {
        // Lane-changing sweeper hazard
        const startLane = Math.floor(Math.random() * LANES.length);
        const dir = startLane === 0 ? 1 : startLane === 2 ? -1 : Math.random() < 0.5 ? -1 : 1;
        hazards.push({
          x: WIDTH + 60,
          lane: startLane,
          y: LANES[startLane],
          targetLane: startLane + dir,
          laneTimer: 0.75 + Math.random() * 0.45,
          type: "sweeper",
          width: 30,
          height: 28,
          speed: state.speed + 40,
          hit: false,
        });
      } else if (pattern < 0.58) {
        // Unexpected double-lane staggered pattern (always leaves 1 safe lane)
        const safeLane = Math.floor(Math.random() * LANES.length);
        let stagger = 0;
        for (let lane = 0; lane < LANES.length; lane += 1) {
          if (lane === safeLane) continue;
          hazards.push({
            x: WIDTH + 60 + stagger * 70,
            lane,
            y: LANES[lane],
            type: stagger === 0 ? "hurdle" : "cone",
            width: 28,
            height: 28,
            speed: state.speed + 25,
            hit: false,
          });
          stagger += 1;
        }
      } else {
        // Single moving hurdle or rolling cone
        const lane = Math.floor(Math.random() * LANES.length);
        const type = Math.random() < 0.55 ? "hurdle" : "cone";
        hazards.push({
          x: WIDTH + 60,
          lane,
          y: LANES[lane],
          type,
          width: type === "hurdle" ? 28 : 26,
          height: type === "hurdle" ? 30 : 24,
          speed: state.speed + (type === "cone" ? 55 : 15),
          hit: false,
        });
      }
      state.hazardCooldown = Math.max(1.05, 1.85 - (1 - state.timeLeft / ROUND_DURATION) * 0.6) + Math.random() * 0.7;
    }

    // Update & check collision for moving hazards
    for (let i = hazards.length - 1; i >= 0; i -= 1) {
      const h = hazards[i];
      h.x -= h.speed * dt;

      if (h.type === "barrier") {
        // Wide moving track barrier
        ctx.fillStyle = "#b91c1c";
        roundRect(ctx, -28, -2, 56, 22, 4);
        ctx.fill();
        ctx.fillStyle = "#fde047";
        ctx.fillRect(-20, -2, 10, 22);
        ctx.fillRect(0, -2, 10, 22);
        ctx.fillRect(20, -2, 6, 22);
        ctx.fillStyle = "#1e293b";
        ctx.fillRect(-24, 20, 6, 10);
        ctx.fillRect(18, 20, 6, 10);
      } else if (h.type === "sweeper") {
        h.laneTimer -= dt;
        if (h.laneTimer <= 0 && h.x > player.x + 80) {
          h.lane = h.targetLane;
          const nextDir = h.lane === 0 ? 1 : h.lane === 2 ? -1 : Math.random() < 0.5 ? -1 : 1;
          h.targetLane = h.lane + nextDir;
          h.laneTimer = 1.1;
        }
        h.y += (LANES[h.lane] - h.y) * Math.min(1, dt * 8);
      } else {
        h.y = LANES[h.lane];
      }

      if (!h.hit && state.invulnTime <= 0) {
        const sameLane = Math.abs(player.y - h.y) < 28;
        const overlapX = Math.abs(player.x - h.x) < h.width * 0.5 + 16;
        const clearedByJump = player.jumpY < -28;
        if (sameLane && overlapX && !clearedByJump) {
          h.hit = true;
          state.invulnTime = 1.0;
          state.streak = 0;
          state.score = Math.max(0, state.score - 5);
          state.flashColor = "#f59e0b";
          state.flashAlpha = 0.24;
          hudScore.textContent = String(state.score);
          hudStreak.textContent = String(state.streak);
          showFeedback("Ouch! -5", "#f59e0b", player.x, player.y + player.jumpY - 58);
        }
      }

      if (h.x < -80) {
        hazards.splice(i, 1);
      }
    }

    if (state.feedback) {
      state.feedback.y -= 38 * dt;
      state.feedback.life -= dt;
      if (state.feedback.life <= 0) state.feedback = null;
    }

    if (gatePair.x + gatePair.width < -60) {
      resetGatePair();
    }
  }

  // Drawing helpers
  function drawBackground() {
    // Sky gradient
    const sky = ctx.createLinearGradient(0, 0, 0, TRACK_TOP);
    sky.addColorStop(0, "#38bdf8");
    sky.addColorStop(0.55, "#7dd3fc");
    sky.addColorStop(1, "#e0f2fe");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, WIDTH, TRACK_TOP);

    // Sun
    ctx.save();
    ctx.fillStyle = "rgba(253, 224, 71, 0.25)";
    ctx.beginPath();
    ctx.arc(825, 86, 56, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fde047";
    ctx.beginPath();
    ctx.arc(825, 86, 36, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Clouds
    for (const cloud of clouds) {
      drawCloud(cloud.x, cloud.y, cloud.scale);
    }

    // Distant hills
    ctx.fillStyle = "#86efac";
    ctx.beginPath();
    ctx.moveTo(0, TRACK_TOP);
    ctx.quadraticCurveTo(180, 175, 380, 240);
    ctx.quadraticCurveTo(600, 165, 820, 235);
    ctx.quadraticCurveTo(910, 210, WIDTH, 230);
    ctx.lineTo(WIDTH, TRACK_TOP);
    ctx.closePath();
    ctx.fill();

    // Foreground rolling hill
    ctx.fillStyle = "#4ade80";
    ctx.beginPath();
    ctx.moveTo(0, TRACK_TOP);
    ctx.quadraticCurveTo(260, 220, 520, 265);
    ctx.quadraticCurveTo(740, 225, WIDTH, 255);
    ctx.lineTo(WIDTH, TRACK_TOP);
    ctx.closePath();
    ctx.fill();

    // Trees
    for (const tree of trees) {
      drawTree(tree.x, TRACK_TOP - 8, tree.scale);
    }

    // Trackside grass strip
    ctx.fillStyle = "#16a34a";
    ctx.fillRect(0, TRACK_TOP - 14, WIDTH, 14);

    // Ground below track
    ctx.fillStyle = "#15803d";
    ctx.fillRect(0, TRACK_TOP + TRACK_HEIGHT, WIDTH, HEIGHT - (TRACK_TOP + TRACK_HEIGHT));
  }

  function drawCloud(x, y, scale) {
    ctx.save();
    ctx.translate(x, y);
    if (state.invulnTime > 0 && Math.floor(state.invulnTime * 12) % 2 === 0) {
      ctx.globalAlpha = 0.55;
    }
    ctx.scale(scale, scale);
    ctx.fillStyle = "rgba(255, 255, 255, 0.9)";
    ctx.beginPath();
    ctx.arc(0, 0, 24, 0, Math.PI * 2);
    ctx.arc(24, -10, 28, 0, Math.PI * 2);
    ctx.arc(54, -2, 22, 0, Math.PI * 2);
    ctx.arc(28, 8, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawTree(x, baseY, scale) {
    ctx.save();
    ctx.translate(x, baseY);
    ctx.scale(scale, scale);
    // Trunk
    ctx.fillStyle = "#78350f";
    ctx.fillRect(-5, -34, 10, 34);
    // Foliage
    ctx.fillStyle = "#15803d";
    ctx.beginPath();
    ctx.arc(0, -48, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#22c55e";
    ctx.beginPath();
    ctx.arc(-6, -54, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawRunningTrack() {
    // Track surface (terracotta athletic track)
    const trackGrad = ctx.createLinearGradient(0, TRACK_TOP, 0, TRACK_TOP + TRACK_HEIGHT);
    trackGrad.addColorStop(0, "#c2410c");
    trackGrad.addColorStop(0.5, "#ea580c");
    trackGrad.addColorStop(1, "#c2410c");
    ctx.fillStyle = trackGrad;
    ctx.fillRect(0, TRACK_TOP, WIDTH, TRACK_HEIGHT);

    // Subtle track border curbs
    ctx.fillStyle = "#f8fafc";
    ctx.fillRect(0, TRACK_TOP, WIDTH, 6);
    ctx.fillRect(0, TRACK_TOP + TRACK_HEIGHT - 6, WIDTH, 6);

    // Dashed lane dividers for all 3 lanes
    ctx.save();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
    ctx.lineWidth = 4;
    ctx.setLineDash([42, 34]);
    ctx.lineDashOffset = state.trackOffset;
    for (let i = 1; i < LANES.length; i += 1) {
      ctx.beginPath();
      ctx.moveTo(0, TRACK_TOP + LANE_HEIGHT * i);
      ctx.lineTo(WIDTH, TRACK_TOP + LANE_HEIGHT * i);
      ctx.stroke();
    }
    ctx.restore();

    // Moving lane hash marks for speed feel
    ctx.fillStyle = "rgba(255, 255, 255, 0.16)";
    for (let x = -state.trackOffset; x < WIDTH; x += 120) {
      ctx.fillRect(x, TRACK_TOP + 12, 16, 4);
      ctx.fillRect(x + 60, TRACK_TOP + TRACK_HEIGHT - 16, 16, 4);
    }
  }

  function drawPromptBanner() {
    const bannerW = 540;
    const bannerH = 48;
    const bx = (WIDTH - bannerW) / 2;
    const by = 20;
    const category = gatePair.prompt.category;
    const catColor = CATEGORY_COLORS[category] || "#38bdf8";

    ctx.save();
    ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
    roundRect(ctx, bx, by, bannerW, bannerH, 12);
    ctx.fill();

    ctx.strokeStyle = "rgba(248, 250, 252, 0.25)";
    ctx.lineWidth = 1.5;
    roundRect(ctx, bx, by, bannerW, bannerH, 12);
    ctx.stroke();

    // Category pill inside banner
    ctx.fillStyle = catColor;
    roundRect(ctx, bx + 12, by + 10, 96, 28, 14);
    ctx.fill();
    ctx.fillStyle = "#0f172a";
    ctx.font = "800 12px 'Segoe UI', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(category.toUpperCase(), bx + 60, by + 24);

    ctx.fillStyle = "#f8fafc";
    ctx.font = "600 18px 'Segoe UI', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(gatePair.prompt.title, bx + 108 + (bannerW - 120) / 2, by + bannerH / 2 - 2);

    // Per-question countdown bar along bottom of prompt banner
    const ratio = Math.max(0, Math.min(1, state.questionTimeLeft / state.questionTimeMax));
    const barX = bx + 14;
    const barY = by + bannerH - 8;
    const barW = bannerW - 28;
    ctx.fillStyle = "rgba(255, 255, 255, 0.16)";
    roundRect(ctx, barX, barY, barW, 4, 2);
    ctx.fill();
    ctx.fillStyle = ratio > 0.5 ? "#4ade80" : ratio > 0.25 ? "#fbbf24" : "#ef4444";
    if (ratio > 0) {
      roundRect(ctx, barX, barY, barW * ratio, 4, 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawGrammarGates() {
    for (const gate of gatePair.gates) {
      const centerY = gate.y;
      const topY = centerY - LANE_HEIGHT * 0.42;
      const gateH = LANE_HEIGHT * 0.84;
      const x = gatePair.x + gate.xOffset;
      const w = gatePair.width;

      // Determine gate colors based on selection feedback
      let topColor = gate.accent;
      let bottomColor = gate.color;
      if (gatePair.triggered) {
        if (gate.lane === gatePair.chosenLane) {
          topColor = gate.isCorrect ? "#4ade80" : "#f87171";
          bottomColor = gate.isCorrect ? "#16a34a" : "#dc2626";
        } else if (gate.isCorrect) {
          topColor = "#4ade80";
          bottomColor = "#16a34a";
        }
      }

      ctx.save();

      // Gate ground shadow
      ctx.fillStyle = "rgba(0, 0, 0, 0.22)";
      ctx.beginPath();
      ctx.ellipse(x + w / 2, centerY + 34, w * 0.46, 8, 0, 0, Math.PI * 2);
      ctx.fill();

      // Back post
      ctx.fillStyle = "#1e293b";
      ctx.fillRect(x + w - 10, topY, 10, gateH);

      // Gate archway panel
      const panelGrad = ctx.createLinearGradient(x, topY, x + w, topY + gateH);
      panelGrad.addColorStop(0, topColor);
      panelGrad.addColorStop(1, bottomColor);
      ctx.fillStyle = panelGrad;
      ctx.globalAlpha = gatePair.triggered && gate.lane !== gatePair.chosenLane ? 0.55 : 0.94;
      roundRect(ctx, x + 8, topY + 6, w - 18, gateH - 12, 10);
      ctx.fill();
      ctx.globalAlpha = 1;

      // White border on gate panel
      ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
      ctx.lineWidth = 2.5;
      roundRect(ctx, x + 8, topY + 6, w - 18, gateH - 12, 10);
      ctx.stroke();

      // Front post
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(x, topY - 4, 10, gateH + 8);

      // Gate option sentence text
      ctx.fillStyle = "#ffffff";
      ctx.font = "700 13.5px 'Segoe UI', system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(gate.label, x + w / 2, centerY);

      ctx.restore();
    }
  }

  function drawFeedback() {
    if (!state.feedback) return;
    const alpha = Math.max(0, state.feedback.life / state.feedback.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = "800 22px 'Segoe UI', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineWidth = 4;
    ctx.strokeStyle = "rgba(15, 23, 42, 0.85)";
    ctx.strokeText(state.feedback.text, state.feedback.x, state.feedback.y);
    ctx.fillStyle = state.feedback.color;
    ctx.fillText(state.feedback.text, state.feedback.x, state.feedback.y);
    ctx.restore();
  }

  function drawHazards() {
    for (const h of hazards) {
      const centerY = typeof h.y === "number" ? h.y : LANES[h.lane];
      ctx.save();
      ctx.translate(h.x, centerY);

      // Ground shadow
      ctx.fillStyle = "rgba(0, 0, 0, 0.25)";
      ctx.beginPath();
      ctx.ellipse(0, 30, 16, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      if (h.type === "barrier") {
        // Wide moving track barrier
        ctx.fillStyle = "#b91c1c";
        roundRect(ctx, -28, -2, 56, 22, 4);
        ctx.fill();
        ctx.fillStyle = "#fde047";
        ctx.fillRect(-20, -2, 10, 22);
        ctx.fillRect(0, -2, 10, 22);
        ctx.fillRect(20, -2, 6, 22);
        ctx.fillStyle = "#1e293b";
        ctx.fillRect(-24, 20, 6, 10);
        ctx.fillRect(18, 20, 6, 10);
      } else if (h.type === "sweeper") {
        // Lane-changing rolling hazard bot
        ctx.fillStyle = "#ec4899";
        roundRect(ctx, -16, -4, 32, 26, 8);
        ctx.fill();
        ctx.strokeStyle = "#fdf2f8";
        ctx.lineWidth = 2;
        roundRect(ctx, -16, -4, 32, 26, 8);
        ctx.stroke();
        // Warning eye / direction stripe
        ctx.fillStyle = "#0f172a";
        ctx.beginPath();
        ctx.arc(-6, 9, 4, 0, Math.PI * 2);
        ctx.arc(6, 9, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#fde047";
        ctx.fillRect(-10, -1, 20, 4);
      } else if (h.type === "hurdle") {
        // Track hurdle posts
        ctx.fillStyle = "#e2e8f0";
        ctx.fillRect(-14, 2, 5, 28);
        ctx.fillRect(9, 2, 5, 28);
        // Striped top bar
        ctx.fillStyle = "#ef4444";
        roundRect(ctx, -16, -2, 32, 10, 3);
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(-8, -2, 6, 10);
        ctx.fillRect(4, -2, 6, 10);
      } else {
        // Warning cone
        ctx.fillStyle = "#1e293b";
        roundRect(ctx, -14, 24, 28, 6, 2);
        ctx.fill();
        ctx.fillStyle = "#f97316";
        ctx.beginPath();
        ctx.moveTo(0, -2);
        ctx.lineTo(12, 24);
        ctx.lineTo(-12, 24);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.moveTo(-5, 11);
        ctx.lineTo(5, 11);
        ctx.lineTo(8, 17);
        ctx.lineTo(-8, 17);
        ctx.closePath();
        ctx.fill();
      }

      ctx.restore();
    }
  }

  function drawPlayer() {
    const x = player.x;
    const y = player.y;
    const swing = player.isGrounded ? Math.sin(player.runCycle) : 0.7;
    const bob = player.isGrounded ? Math.abs(Math.cos(player.runCycle)) * 4 : 0;
    const heightScale = Math.max(0.45, 1 + player.jumpY / 160);
    const scaleY = player.squash;
    const scaleX = 1 / Math.sqrt(scaleY);

    ctx.save();
    ctx.translate(x, y);
    if (state.invulnTime > 0 && Math.floor(state.invulnTime * 12) % 2 === 0) {
      ctx.globalAlpha = 0.55;
    }

    // Ground shadow stays on the track and shrinks while jumping
    ctx.fillStyle = `rgba(0, 0, 0, ${0.28 * heightScale})`;
    ctx.beginPath();
    ctx.ellipse(0, 30, (20 - bob * 0.6) * heightScale, 6 * heightScale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Character body moves up with jump and subtly tilts with horizontal speed
    ctx.translate(0, -bob + player.jumpY);
    ctx.rotate((player.vx / player.maxSpeed) * 0.14);
    ctx.scale(scaleX, scaleY);

    // Back arm
    ctx.strokeStyle = "#f59e0b";
    ctx.lineWidth = 7;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(-swing * 16, 8);
    ctx.stroke();

    // Back leg
    ctx.strokeStyle = "#1e3a8a";
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(-2, 12);
    ctx.lineTo(-swing * 18, 28);
    ctx.stroke();

    // Torso (jersey)
    ctx.fillStyle = "#2563eb";
    roundRect(ctx, -12, -16, 24, 30, 7);
    ctx.fill();

    // Jersey stripe
    ctx.fillStyle = "#60a5fa";
    ctx.fillRect(-12, -3, 24, 5);

    // Head
    ctx.fillStyle = "#fde68a";
    ctx.beginPath();
    ctx.arc(2, -29, 13, 0, Math.PI * 2);
    ctx.fill();

    // Hair / headband
    ctx.fillStyle = "#1e293b";
    ctx.beginPath();
    ctx.arc(0, -33, 12, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ef4444";
    ctx.fillRect(-11, -33, 24, 4);

    // Eye
    ctx.fillStyle = "#0f172a";
    ctx.beginPath();
    ctx.arc(8, -28, 2, 0, Math.PI * 2);
    ctx.fill();

    // Front leg
    ctx.strokeStyle = "#1d4ed8";
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(2, 12);
    ctx.lineTo(swing * 18, 28);
    ctx.stroke();

    // Sneakers
    ctx.fillStyle = "#f8fafc";
    ctx.beginPath();
    ctx.ellipse(swing * 18 + 3, 29, 6, 3.5, 0, 0, Math.PI * 2);
    ctx.ellipse(-swing * 18 + 3, 29, 6, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Front arm
    ctx.strokeStyle = "#fbbf24";
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(2, -8);
    ctx.lineTo(swing * 16, 8);
    ctx.stroke();

    ctx.restore();
  }

  function drawFlash() {
    if (state.flashAlpha <= 0) return;
    ctx.save();
    ctx.globalAlpha = state.flashAlpha;
    ctx.fillStyle = state.flashColor;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.restore();
  }

  function drawTutorialOverlay() {
    if (state.mode !== "tutorial") return;
    ctx.save();
    ctx.fillStyle = "rgba(15, 23, 42, 0.72)";
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    const cardW = 540;
    const cardH = 290;
    const cx = (WIDTH - cardW) / 2;
    const cy = (HEIGHT - cardH) / 2;

    ctx.fillStyle = "rgba(15, 23, 42, 0.94)";
    roundRect(ctx, cx, cy, cardW, cardH, 18);
    ctx.fill();
    ctx.strokeStyle = "rgba(56, 189, 248, 0.55)";
    ctx.lineWidth = 2;
    roundRect(ctx, cx, cy, cardW, cardH, 18);
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.fillStyle = "#38bdf8";
    ctx.font = "700 13px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText("LEVEL 5 · FINAL GRAMMAR MASTER", WIDTH / 2, cy + 36);

    ctx.fillStyle = "#f8fafc";
    ctx.font = "800 30px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText("Grammar Runner", WIDTH / 2, cy + 72);

    ctx.fillStyle = "#cbd5e1";
    ctx.font = "500 16px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText("Final Exam: Mixed questions from every previous level!", WIDTH / 2, cy + 114);
    ctx.fillText("↑ / ↓ or W / S  ·  Switch lanes (or click a lane)", WIDTH / 2, cy + 148);
    ctx.fillText("← / → or A / D  ·  Move left / right   |   Space  ·  Jump", WIDTH / 2, cy + 176);
    ctx.fillText("You have 60 seconds — +10 points for every correct gate!", WIDTH / 2, cy + 206);

    // Start button
    const btnW = 200;
    const btnH = 44;
    const bx = (WIDTH - btnW) / 2;
    const by = cy + 232;
    ctx.fillStyle = "#0ea5e9";
    roundRect(ctx, bx, by, btnW, btnH, 10);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.font = "700 16px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText("Start (Enter / Click)", WIDTH / 2, by + btnH / 2 + 1);

    ctx.restore();
  }

  function drawGameOverOverlay() {
    if (state.mode !== "gameover") return;
    const total = state.correctCount + state.incorrectCount;
    const accuracy = total > 0 ? Math.round((state.correctCount / total) * 100) : 0;
    const rank = accuracy >= 90 ? "S" : accuracy >= 75 ? "A" : accuracy >= 60 ? "B" : "C";
    const completionTime = Math.max(1, Math.round(ROUND_DURATION - state.timeLeft));

    ctx.save();
    ctx.fillStyle = "rgba(15, 23, 42, 0.76)";
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    const cardW = 460;
    const cardH = 290;
    const cx = (WIDTH - cardW) / 2;
    const cy = (HEIGHT - cardH) / 2;

    ctx.fillStyle = "rgba(15, 23, 42, 0.95)";
    roundRect(ctx, cx, cy, cardW, cardH, 18);
    ctx.fill();
    ctx.strokeStyle = "rgba(34, 197, 94, 0.55)";
    ctx.lineWidth = 2;
    roundRect(ctx, cx, cy, cardW, cardH, 18);
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.fillStyle = "#4ade80";
    ctx.font = "700 13px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText("TIME'S UP!", WIDTH / 2, cy + 36);

    ctx.fillStyle = "#f8fafc";
    ctx.font = "800 30px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText(`Final Score: ${state.score}`, WIDTH / 2, cy + 74);

    ctx.fillStyle = "#cbd5e1";
    ctx.font = "600 17px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText(`Correct: ${state.correctCount}   ·   Incorrect: ${state.incorrectCount}`, WIDTH / 2, cy + 124);
    ctx.fillText(`Accuracy: ${accuracy}%`, WIDTH / 2, cy + 156);
    ctx.fillStyle = "#fbbf24";
    ctx.fillText(`Best Score: ${state.bestScore}`, WIDTH / 2, cy + 190);

    // Play Again button
    const btnW = 210;
    const btnH = 44;
    const bx = (WIDTH - btnW) / 2;
    const by = cy + 224;
    ctx.fillStyle = "#16a34a";
    roundRect(ctx, bx, by, btnW, btnH, 10);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.font = "700 16px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText("Play Again (Enter)", WIDTH / 2, by + btnH / 2 + 1);

    ctx.restore();
  }

  function drawLevelCompleteOverlay() {
    if (state.mode !== "complete") return;
    const total = state.correctCount + state.incorrectCount;
    const accuracy = total > 0 ? Math.round((state.correctCount / total) * 100) : 0;
    const rank = accuracy >= 90 ? "S" : accuracy >= 75 ? "A" : accuracy >= 60 ? "B" : "C";
    const completionTime = Math.max(1, Math.round(ROUND_DURATION - state.timeLeft));

    ctx.save();
    ctx.fillStyle = "rgba(15, 23, 42, 0.78)";
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    const cardW = 480;
    const cardH = 305;
    const cx = (WIDTH - cardW) / 2;
    const cy = (HEIGHT - cardH) / 2;

    ctx.fillStyle = "rgba(15, 23, 42, 0.95)";
    roundRect(ctx, cx, cy, cardW, cardH, 18);
    ctx.fill();
    ctx.strokeStyle = "rgba(250, 204, 21, 0.7)";
    ctx.lineWidth = 2.5;
    roundRect(ctx, cx, cy, cardW, cardH, 18);
    ctx.stroke();

    ctx.textAlign = "center";
    const beatTarget = state.score >= TARGET_SCORE;
    ctx.fillStyle = beatTarget ? "#4ade80" : "#facc15";
    ctx.font = "800 13px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText(
      beatTarget ? "★ FINAL BOSS DEFEATED ★" : "★ GRAMMAR MASTER COMPLETE ★",
      WIDTH / 2,
      cy + 36
    );

    ctx.fillStyle = "#f8fafc";
    ctx.font = "800 30px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText(`Final Score: ${state.score}  (${rank}-Rank)`, WIDTH / 2, cy + 76);

    ctx.fillStyle = "#cbd5e1";
    ctx.font = "600 17px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText(`Completion Time: ${completionTime}s   ·   Cleared: ${state.gatesPassed}/${LEVEL_2_GOAL}`, WIDTH / 2, cy + 122);
    ctx.fillText(`Correct: ${state.correctCount}   ·   Incorrect: ${state.incorrectCount}`, WIDTH / 2, cy + 154);
    ctx.fillText(`Accuracy: ${accuracy}%   ·   Time Bonus: +${Math.ceil(state.timeLeft)}`, WIDTH / 2, cy + 184);
    ctx.fillStyle = "#fbbf24";
    ctx.fillText(`Best Score: ${state.bestScore}   ·   Target: ${TARGET_SCORE}`, WIDTH / 2, cy + 216);

    // Replay / Restart button
    const btnW = 220;
    const btnH = 44;
    const bx = (WIDTH - btnW) / 2;
    const by = cy + 240;
    ctx.fillStyle = "#0ea5e9";
    roundRect(ctx, bx, by, btnW, btnH, 10);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.font = "700 16px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText("Replay / Restart", WIDTH / 2, by + btnH / 2 + 1);

    ctx.restore();
  }

  function drawPauseOverlay() {
    if (!state.paused) return;
    ctx.save();
    ctx.fillStyle = "rgba(15, 23, 42, 0.55)";
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.fillStyle = "#f8fafc";
    ctx.font = "700 36px 'Segoe UI', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("PAUSED", WIDTH / 2, HEIGHT / 2 - 12);
    ctx.font = "500 16px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = "#cbd5e1";
    ctx.fillText("Press Space to resume", WIDTH / 2, HEIGHT / 2 + 24);
    ctx.restore();
  }

  function roundRect(context, x, y, width, height, radius) {
    context.beginPath();
    context.moveTo(x + radius, y);
    context.lineTo(x + width - radius, y);
    context.quadraticCurveTo(x + width, y, x + width, y + radius);
    context.lineTo(x + width, y + height - radius);
    context.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
    context.lineTo(x + radius, y + height);
    context.quadraticCurveTo(x, y + height, x, y + height - radius);
    context.lineTo(x, y + radius);
    context.quadraticCurveTo(x, y, x + radius, y);
    context.closePath();
  }

  function render() {
    ctx.clearRect(0, 0, WIDTH, HEIGHT);
    drawBackground();
    drawRunningTrack();
    drawPromptBanner();
    drawGrammarGates();
    drawHazards();
    drawPlayer();
    drawFlash();
    drawFeedback();
    drawTutorialOverlay();
    drawLevelCompleteOverlay();
    drawGameOverOverlay();
    drawPauseOverlay();
  }

  function loop(timestamp) {
    if (!state.lastTimestamp) state.lastTimestamp = timestamp;
    const dt = Math.min(0.05, (timestamp - state.lastTimestamp) / 1000);
    state.lastTimestamp = timestamp;

    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  requestAnimationFrame(loop);
})();
