import {
  getNowIST,
  isLeapYear,
  getDayOfYearIndex,
  calculateSessionDuration,
  MINUTES_IN_A_DAY,
} from "@/utils/datetime";
import { getPersonaByUsername } from "@/demo/config";
import { createRng } from "@/demo/prng";

const CODING_NOTES_BY_PERSONA = {
  "aarav.sys": [
    "### Lock-Free Ring Buffer Profiling\n\n- Eliminated false sharing between producer/consumer cursor cache lines (`alignas(64)`).\n- Throughput jumped from **4.1M -> 6.8M ops/sec** on 8-core load test.\n- Next: verify memory ordering under ARM64 weak model.",
    "### Telemetry Ingestion Pipeline\n\n- Switched batch writer from row-wise inserts to Postgres `COPY` binary stream.\n- Cut p95 write latency from `142ms` to `19ms`.\n- Added backpressure watermark at 25k queued frames.",
    "### Zero-Downtime Schema Migration\n\n- Dual-write backfill for composite index `(toDate, id)`.\n- Verified cursor pagination stability across identical dates.\n- Cleaned up legacy trigger hooks.",
    "### Auth Token Rotation Hardening\n\n- Enforced single-use refresh token rotation with reuse detection.\n- Added structured Pino redaction for `authorization` & `password` headers.",
    "### CLI Debugger Ergonomics\n\n- Built ANSI timeline visualizer for span traces.\n- Added `--tail` stream mode with automatic reconnect backoff.",
    "### Memory Leak Hunt in Worker Pool\n\n- Traced retained closures in WebSocket heartbeat timers.\n- Heap plateaued cleanly at 68 MB over 4-hour soak test.",
  ],
  "maya.run": [
    "### Design Token Contrast Audit\n\n- Audited all 6 light/dark theme palettes against WCAG AA (`>= 4.5:1`).\n- Tuned hairline border opacity so studio grids stay crisp on retina & non-retina displays.",
    "### Micro-Interaction Timing Curve\n\n- Replaced spring bounce with snappy `cubic-bezier(0.2, 0.8, 0.2, 1)` at `120ms`.\n- Zero layout shift on validation bars and modal transitions.",
    "### Heatmap Accessibility Pass\n\n- Added distinct luminance steps across all 5 intensity levels.\n- Verified keyboard focus states on month/year switches.",
    "### Personal Portfolio Typography\n\n- Paired tabular monospace telemetry figures with geometric sans headers.\n- Refined mobile bottom dock hit targets to 44px minimum.",
  ],
  "devon.build": [
    "### Launch Week — Stripe Webhook Idempotency\n\n- Guarded `checkout.session.completed` against duplicate deliveries using event ID table.\n- Shipped automated invoice PDF retry queue.\n- **Blocker cleared**: tax ID validation for EU customers.",
    "### Onboarding Funnel Drop-off Fix\n\n- Cut signup flow from 5 screens down to 2.\n- Added instant demo workspace preview before email verification.\n- Conversion lifted from 18% -> 34% in early cohort.",
    "### Landing Page Performance Sprint\n\n- Inlined critical CSS and preloaded hero display font.\n- Lighthouse Mobile score: `64 -> 97`.",
    "### Customer Support Triage & Hotfixes\n\n- Fixed CSV export timezone bug for UTC-8 users.\n- Patched optimistic rollback when offline during batch edit.",
    "### Pricing Tier Feature Flags\n\n- Wired workspace seat limits and soft-cap warning banners.\n- Wrote migration script for beta early-adopter accounts.",
  ],
  "sora.lab": [
    "### Sparse Attention Kernel Ablation\n\n- Compared block-sparse vs. sliding-window masks at 32k context length.\n- Validation perplexity stayed within `+0.04` while cutting KV-cache memory by **41%**.",
    "### Evaluation Harness Determinism\n\n- Pinned CUDA matmul determinism and dataset shard ordering.\n- Logged per-seed variance across 5 benchmark suites.",
    "### Synthetic Trajectory Filtering\n\n- Implemented reward-model consensus filter to drop noisy rollouts.\n- Dataset quality score rose 14% with 30% fewer tokens.",
    "### Paper Figures & Telemetry Export\n\n- Generated clean SVG scaling-law plots directly from experiment JSONL logs.\n- Updated appendix tables with confidence intervals.",
    "### Distributed Checkpoint Sharding\n\n- Async checkpoint upload to object storage cut training stall from 95s to 4s.",
  ],
  "riya.new": [
    "### First Deep-Work Session\n\n- Set up local workspace and sketched out weekly learning goals.\n- Planning to track 2 hours of focused coding every weekday morning.",
  ],
};

const IDEAS_BY_PERSONA = {
  "aarav.sys": [
    {
      title: "Local-First CRDT Sync Engine for Personal Telemetry",
      daysAgo: 1,
      idea: `# Local-First Telemetry Sync\n\n## Problem\nMobile sessions logged on flights or subways fail when the network drops mid-completion.\n\n## Proposed Architecture\n- Append-only **operation log** stored in IndexedDB.\n- Deterministic hybrid logical clocks (HLC) per device.\n- Conflict-free merge for daily aggregate tables:\n\n\`\`\`ts\ninterface TelemetryOp {\n  opId: string;\n  hlc: string;\n  domain: 'sleep' | 'coding' | 'go';\n  kind: 'create' | 'patch' | 'delete';\n  payload: Record<string, unknown>;\n}\n\`\`\`\n\n## Open Questions\n- [ ] How should active-session locks resolve if two devices start offline?\n- [x] Keep server authoritative for annual heatmap rollup.`,
    },
    {
      title: "Circadian Drift Detector (Sleep vs. Coding Velocity)",
      daysAgo: 4,
      idea: `# Circadian Drift Detector\n\nHypothesis: whenever bedtime drifts past **01:30 IST** for 3 consecutive nights, next-day deep-work coding blocks shrink by ~35%.\n\n### Metrics to Correlate\n1. Rolling 7-day sleep midpoint variance\n2. Average coding session uninterrupted length\n3. Subjective sleep quality index (\`horrible\` -> \`great\`)\n\n> Build a simple 21-day cross-domain correlation readout directly beneath the Rhythm Matrix.`,
    },
    {
      title: "Zero-Allocation JSON Parser in Rust",
      daysAgo: 9,
      idea: `# Zero-Allocation Tape Parser\n\nExplore SIMD-accelerated structural indexing (similar to \`simdjson\`) for high-throughput telemetry ingestion.\n\n- Target: **> 1.5 GB/s** on single core\n- Emit flat token tape without heap-allocating intermediate strings\n- Benchmark against \`serde_json\` on 50MB NDJSON archives`,
    },
    {
      title: "Keyboard-First Command Palette Actions",
      daysAgo: 15,
      idea: `# Command Palette Power Flows\n\nIdeas to make \`Ctrl+K\` feel like an instrument:\n\n- [x] Instant theme preview on arrow navigation\n- [x] Direct jump to annual heatmaps\n- [ ] Natural-language quick log: \`sleep 23:30-07:15 good\`\n- [ ] Export current month ledger as Markdown report`,
    },
    {
      title: "Hardware Desk Timer Integration (ESP32 + Rotary Dial)",
      daysAgo: 24,
      idea: `# Physical Kinesis Desk Controller\n\nA matte anodized aluminum knob on the desk:\n\n- **Rotate**: pick domain (\`Sleep\`, \`Coding\`, \`Movement\`)\n- **Press**: POST \`/start\` with tactile click + warm LED ring\n- **Long-press**: mark session ready for completion on desktop`,
    },
    {
      title: "PostgreSQL Partial Index Benchmarks",
      daysAgo: 35,
      idea: `# Active Session Partial Index\n\nSince at most one session is \`active\` at any time, a partial unique index enforces the invariant directly in Postgres:\n\n\`\`\`sql\nCREATE UNIQUE INDEX one_active_sleep\nON "SleepSession" (status)\nWHERE status = 'active';\n\`\`\`\n\nEliminates race conditions on double-clicked start buttons.`,
    },
  ],
  "maya.run": [
    {
      title: "Autumn Half-Marathon 12-Week Block",
      daysAgo: 1,
      idea: `# Half-Marathon Training Plan (Target: 1h 38m)\n\n## Weekly Structure\n- **Tue**: 8 km tempo @ \`4'35" /km\`\n- **Thu**: 10 km aerobic base @ \`5'10" /km\`\n- **Sat**: Progressive long run (12 -> 18 km)\n- **Sun**: 5 km recovery walk/jog + mobility\n\n## Recovery Non-Negotiables\n- Minimum **8h 00m** sleep before tempo and long-run mornings\n- Log perceived recovery quality immediately on wake`,
    },
    {
      title: "Editorial Paper Aesthetic for Data Tools",
      daysAgo: 3,
      idea: `# Quiet Interfaces for Personal Software\n\nMost dashboards shout with neon gradients and gamified confetti. **Kinesis** works because it treats personal data like a calm archival ledger:\n\n- Warm paper backgrounds (\`#EBE3DD\`, \`#E4E8E1\`) reduce eye strain during night journaling\n- Hairline \`0.8px\` architectural dividers instead of heavy drop shadows\n- Tabular monospace numbers align durations effortlessly down a column`,
    },
    {
      title: "Shoe Rotation & Mileage Tracker Concept",
      daysAgo: 11,
      idea: `# Footwear Mileage Log\n\nTrack cumulative km per running shoe pair automatically from Movement sessions:\n\n- Daily Trainer (Pegasus): \`312 / 600 km\`\n- Tempo Shoe (Vaporfly): \`148 / 350 km\`\n- Trail / Mixed: \`89 / 500 km\`\n\nAlert at 85% wear threshold to prevent shin splints.`,
    },
    {
      title: "Tactile Sound Design for Timers",
      daysAgo: 19,
      idea: `# Subtle Mechanical Audio Cues\n\nOptional Web Audio API micro-sounds (off by default):\n\n- Soft Braun-style relay click on timer start\n- Warm low-pass chime when completing a 90m+ coding block\n- Never jarring, always under 180ms`,
    },
    {
      title: "Kyoto Moss Palette Notes",
      daysAgo: 28,
      idea: `# Botanical Palette Exploration\n\nInspired by *washi* paper, cedar ink, and shaded temple moss:\n\n- Surface: \`#EFF2EC\`\n- Primary ink: \`#1B6346\`\n- Warm cedar accent: \`#8C5828\`\n\nWorks especially well for morning recovery and outdoor movement logs.`,
    },
  ],
  "devon.build": [
    {
      title: "v1.0 Public Launch Checklist & Distribution",
      daysAgo: 0,
      idea: `# Launch Playbook — T-Minus 4 Days\n\n## Ship List\n- [x] Interactive multi-persona demo mode (no signup wall)\n- [x] Mobile quick-log view tested on iOS Safari\n- [ ] 60-second Loom walkthrough showing live stopwatch + heatmaps\n- [ ] Write technical post on single-tenant vs. multi-tenant trade-offs\n\n## Channels\n1. Show HN (Tuesday 9 AM EST)\n2. IndieHackers build-in-public thread\n3. X / LinkedIn short demo clip`,
    },
    {
      title: "Pricing Hypothesis: Pay Once vs. Pro Sync",
      daysAgo: 3,
      idea: `# Monetization Model\n\n- **Core Self-Hosted**: Free & open-source forever\n- **Cloud Sync (\$6/mo)**: Managed Postgres, automated weekly telemetry digest, encrypted backup snapshots\n- **Lifetime Founder Pass (\$79)**: One-time payment for first 100 supporters\n\n> Keep the friction near zero — let people play with the full UI before ever seeing a pricing page.`,
    },
    {
      title: "Anti-Burnout Guardrail System",
      daysAgo: 7,
      idea: `# Crunch Week Guardrails\n\nPersonal rule learned the hard way:\n\n- If 3-day average sleep drops below **5h 30m**, block late-night architecture rewrites.\n- Force a 25-minute afternoon walk whenever coding crosses 6 hours in a single day.\n- Track day naps honestly — they rescue focus when launch week gets chaotic.`,
    },
    {
      title: "Weekly Automated Founder Retro",
      daysAgo: 14,
      idea: `# Sunday Evening Telemetry Digest\n\nAuto-generate a clean 1-page markdown summary every Sunday at 20:00:\n\n- Total deep-work hours vs. prior week\n- Sleep debt trend\n- Distance walked/run\n- New ideas captured vs. archived`,
    },
    {
      title: "Customer Interview Synthesis — Power Users",
      daysAgo: 22,
      idea: `# What Quantified-Self Users Actually Hate\n\n1. **Subscription fatigue** for basic timers\n2. **Bloated charts** that hide raw chronological logs\n3. **Slow mobile capture** — logging a walk should take under 5 seconds\n\nKinesis directly addresses all three with keyboard-first desktop + dedicated \`/mobile\` deck.`,
    },
  ],
  "sora.lab": [
    {
      title: "Sparse-KV Context Scaling — Experiment Plan",
      daysAgo: 1,
      idea: `# Experiment 14: Adaptive Eviction Policy\n\n## Hypothesis\nCombining recency windows with attention-sink token retention matches full-attention accuracy on multi-hop retrieval up to 64k tokens.\n\n## Benchmarks\n| Context | Full Attn PPL | Adaptive-KV PPL | VRAM Saved |\n| :--- | :---: | :---: | :---: |\n| 16k | 5.41 | 5.43 | 34% |\n| 32k | 5.29 | 5.33 | 43% |\n| 64k | OOM | 5.24 | 52% |\n\n- [x] Run 3 random seeds\n- [ ] Verify needle-in-a-haystack recall at 64k`,
    },
    {
      title: "Reading Queue — Systems & Representation Learning",
      daysAgo: 5,
      idea: `# Q4 Literature Notes\n\n- **FlashAttention-3**: asynchronous warp specialization & FP8 block scaling\n- **Ring Attention**: overlapping KV communication across sequence-parallel ranks\n- **Mamba-2**: structured state-space duality (SSD) as masked attention\n\n> Synthesize implementation notes in Coding sessions right after reproducing each ablation.`,
    },
    {
      title: "Reproducibility Protocol for Lab Repos",
      daysAgo: 12,
      idea: `# 5-Point Reproducibility Checklist\n\n1. Lock exact dependency hash & CUDA toolkit version\n2. Log git commit SHA + CLI flags into every run manifest\n3. Deterministic dataloader seed per epoch\n4. Export raw CSV/JSONL metrics alongside plots\n5. One-command smoke test (\`< 2 min\`) before full cluster submission`,
    },
    {
      title: "Long-Horizon Deep Work & Exercise Correlation",
      daysAgo: 26,
      idea: `# Two Years of Personal Telemetry Observations\n\nLooking across the 2-year annual heatmap archive:\n\n- Weeks with **4+ movement sessions** show 22% higher sustained coding consistency.\n- Sleep consistency (bedtime variance < 45m) matters more than total duration for morning research clarity.\n- Capturing raw ideas immediately prevents context switching during deep coding blocks.`,
    },
    {
      title: "Lightweight Tokenizer Benchmark Script",
      daysAgo: 44,
      idea: `# BPE Compression Ratio Across Code Languages\n\nCompare bytes-per-token across Rust, TypeScript, Python, and Japanese prose.\n\n\`\`\`python\ndef compression_ratio(text: str, tokens: list[int]) -> float:\n    return len(text.encode("utf-8")) / max(1, len(tokens))\n\`\`\``,
    },
  ],
  "riya.new": [
    {
      title: "Welcome to Your Kinesis Sandbox",
      daysAgo: 0,
      idea: `# Getting Started with Kinesis\n\nThis fresh operator account is designed so you can try creating entries from scratch:\n\n- **Start a live session** from the Dashboard or press \`Ctrl + K\`\n- Use the **+30m** demo button in the top/bottom demo bar to fast-forward an active timer and test the completion flow\n- Try **Log Entry** on Sleep, Coding, or Movement to watch the heatmaps update live\n- Switch personas anytime from the **Demo Bar** to explore dense 2-year archives!`,
    },
    {
      title: "Weekly Learning & Routine Goals",
      daysAgo: 2,
      idea: `# Habit Targets\n\n- [ ] 7h 30m consistent nocturnal sleep\n- [ ] 2 focused coding sessions per day\n- [ ] 30-minute evening walk or run\n- [ ] Capture rough project ideas here in Markdown`,
    },
  ],
};

function makeDateFromBaseUtc(baseUtcMs, dayOffset) {
  const d = new Date(baseUtcMs + dayOffset * 86400000);
  const year = d.getUTCFullYear();
  const month = d.getUTCMonth() + 1;
  const day = d.getUTCDate();
  const inputDate = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  const isoDate = `${inputDate}T00:00:00.000Z`;
  return {
    year,
    month,
    day,
    dow: d.getUTCDay(),
    doy: getDayOfYearIndex(inputDate),
    inputDate,
    isoDate,
  };
}

/**
 * Shifts (isoDate, minutesOfDay) backward or forward by deltaMinutes (can cross midnight/month/year).
 */
export function shiftDateTimeIST(isoDate, minutesOfDay, deltaMinutes) {
  const pure = String(isoDate).slice(0, 10);
  const [y, m, d] = pure.split("-").map(Number);
  const baseUtc = Date.UTC(y, m - 1, d);
  const totalMins = minutesOfDay + deltaMinutes;
  const dayShift = Math.floor(totalMins / MINUTES_IN_A_DAY);
  const normalizedMins =
    ((totalMins % MINUTES_IN_A_DAY) + MINUTES_IN_A_DAY) % MINUTES_IN_A_DAY;
  const shifted = makeDateFromBaseUtc(baseUtc, dayShift);
  return {
    isoDate: shifted.isoDate,
    inputDate: shifted.inputDate,
    minutes: normalizedMins,
  };
}

function ensureYearStats(map, year) {
  if (!map[year]) {
    const days = isLeapYear(year) ? 366 : 365;
    // 1-based indexing (indices 1..days) to match backend getDayOfYear() & UI matrices
    map[year] = new Array(days + 1).fill(0);
  }
  return map[year];
}

function ensureGoYearStats(map, year) {
  if (!map[year]) {
    const days = isLeapYear(year) ? 366 : 365;
    map[year] = {
      minutes: new Array(days + 1).fill(0),
      steps: new Array(days + 1).fill(0),
      distance: new Array(days + 1).fill(0),
    };
  }
  return map[year];
}

export function rebuildTablesFromSessions(state) {
  const sleepTables = {};
  const codingTables = {};
  const goTables = {};

  for (const s of state.sleepSessions) {
    if (s.status !== "completed" || !s.toDate) continue;
    const pure = s.toDate.slice(0, 10);
    const yr = parseInt(pure.slice(0, 4), 10);
    const doy = getDayOfYearIndex(pure);
    const mins = Math.max(
      0,
      calculateSessionDuration(s.fromDate, s.fromMinutes, s.toDate, s.toMinutes),
    );
    const arr = ensureYearStats(sleepTables, yr);
    arr[doy] = (arr[doy] || 0) + mins;
  }

  for (const s of state.codingSessions) {
    if (s.status !== "completed" || !s.toDate) continue;
    const pure = s.toDate.slice(0, 10);
    const yr = parseInt(pure.slice(0, 4), 10);
    const doy = getDayOfYearIndex(pure);
    const mins = Math.max(
      0,
      calculateSessionDuration(s.fromDate, s.fromMinutes, s.toDate, s.toMinutes),
    );
    const arr = ensureYearStats(codingTables, yr);
    arr[doy] = (arr[doy] || 0) + mins;
  }

  for (const s of state.goSessions) {
    if (s.status !== "completed" || !s.toDate) continue;
    const pure = s.toDate.slice(0, 10);
    const yr = parseInt(pure.slice(0, 4), 10);
    const doy = getDayOfYearIndex(pure);
    const mins = Math.max(
      0,
      calculateSessionDuration(s.fromDate, s.fromMinutes, s.toDate, s.toMinutes),
    );
    const tbl = ensureGoYearStats(goTables, yr);
    tbl.minutes[doy] = (tbl.minutes[doy] || 0) + mins;
    if (s.steps != null) tbl.steps[doy] = (tbl.steps[doy] || 0) + s.steps;
    if (s.distance != null)
      tbl.distance[doy] = (tbl.distance[doy] || 0) + s.distance;
  }

  state.sleepTables = sleepTables;
  state.codingTables = codingTables;
  state.goTables = goTables;
}

function generateStarterState(persona, now, baseUtc) {
  const sleepSessions = [];
  const codingSessions = [];
  const goSessions = [];

  const y1 = makeDateFromBaseUtc(baseUtc, -1);
  const y2 = makeDateFromBaseUtc(baseUtc, -2);
  const y3 = makeDateFromBaseUtc(baseUtc, -3);

  sleepSessions.push(
    {
      id: `demo-sleep-${persona.username}-1`,
      fromDate: y2.isoDate,
      toDate: y1.isoDate,
      fromMinutes: 23 * 60 + 20,
      toMinutes: 6 * 60 + 55,
      quality: "good",
      schedule: "night",
      status: "completed",
    },
    {
      id: `demo-sleep-${persona.username}-2`,
      fromDate: y3.isoDate,
      toDate: y2.isoDate,
      fromMinutes: 23 * 60 + 45,
      toMinutes: 7 * 60 + 10,
      quality: "great",
      schedule: "night",
      status: "completed",
    },
  );

  codingSessions.push({
    id: `demo-coding-${persona.username}-1`,
    fromDate: y1.isoDate,
    toDate: y1.isoDate,
    fromMinutes: 10 * 60 + 15,
    toMinutes: 12 * 60 + 5,
    status: "completed",
    type: "personal",
    notes: CODING_NOTES_BY_PERSONA["riya.new"][0],
  });

  goSessions.push({
    id: `demo-go-${persona.username}-1`,
    fromDate: y1.isoDate,
    toDate: y1.isoDate,
    fromMinutes: 18 * 60 + 10,
    toMinutes: 18 * 60 + 48,
    mode: "walk",
    steps: 4620,
    distance: 3450,
    status: "completed",
  });

  const ideas = (IDEAS_BY_PERSONA[persona.username] || []).map((item, idx) => {
    const dt = makeDateFromBaseUtc(baseUtc, -item.daysAgo);
    return {
      id: `demo-idea-${persona.username}-${idx + 1}`,
      title: item.title,
      idea: item.idea,
      createdAt: `${dt.inputDate}T${String(14 - idx).padStart(2, "0")}:15:00.000Z`,
    };
  });

  const state = {
    username: persona.username,
    generatedOn: now.inputDate,
    sleepSessions,
    codingSessions,
    goSessions,
    ideas,
    sleepTables: {},
    codingTables: {},
    goTables: {},
  };

  rebuildTablesFromSessions(state);
  ensureYearStats(state.sleepTables, now.year);
  ensureYearStats(state.codingTables, now.year);
  ensureGoYearStats(state.goTables, now.year);

  return state;
}

export function generatePersonaState(username) {
  const persona = getPersonaByUsername(username);
  if (!persona) return null;

  const now = getNowIST();
  const baseUtc = Date.UTC(now.year, now.month - 1, now.day);

  if (persona.profile?.isStarter) {
    return generateStarterState(persona, now, baseUtc);
  }

  const rng = createRng(`${persona.username}:v1`);
  const profile = persona.profile;
  const notePool = CODING_NOTES_BY_PERSONA[persona.username] || [];

  const sleepSessions = [];
  const codingSessions = [];
  const goSessions = [];

  let seq = 1;
  const nextId = (prefix) =>
    `demo-${prefix}-${persona.username}-${String(seq++).padStart(4, "0")}`;

  // Generate chronological days from `daysBack` ago up to today (offset = 0)
  for (let offset = profile.daysBack; offset >= 0; offset--) {
    const wakeDay = makeDateFromBaseUtc(baseUtc, -offset);
    const prevDay = makeDateFromBaseUtc(baseUtc, -(offset + 1));
    const isToday = offset === 0;
    const isWeekend = wakeDay.dow === 0 || wakeDay.dow === 6;

    // 1. NIGHT SLEEP (ends on `wakeDay`)
    const shouldSleep =
      offset <= 5 ? true : rng.chance(profile.sleepRate + (isWeekend ? 0.04 : 0));

    if (shouldSleep) {
      const rawStart = rng.int(
        profile.sleepStartRange[0],
        profile.sleepStartRange[1],
      );
      const duration = rng.int(
        profile.sleepDurationRange[0],
        profile.sleepDurationRange[1] + (isWeekend ? 35 : 0),
      );

      let fromDate;
      let fromMinutes;
      let toDate = wakeDay.isoDate;
      let toMinutes;

      if (rawStart < MINUTES_IN_A_DAY) {
        // Went to bed on previous night before midnight
        fromDate = prevDay.isoDate;
        fromMinutes = rawStart;
        const endTotal = rawStart + duration;
        toMinutes = endTotal % MINUTES_IN_A_DAY;
        if (endTotal < MINUTES_IN_A_DAY) {
          toDate = prevDay.isoDate;
        }
      } else {
        // Went to bed after midnight (early morning of wakeDay)
        fromDate = wakeDay.isoDate;
        fromMinutes = rawStart - MINUTES_IN_A_DAY;
        toMinutes = Math.min(MINUTES_IN_A_DAY - 15, fromMinutes + duration);
      }

      // On today, only include completed morning sleep if wake time is already in the past
      if (!isToday || toMinutes < now.minutes - 20) {
        sleepSessions.push({
          id: nextId("slp"),
          fromDate,
          toDate,
          fromMinutes,
          toMinutes,
          quality: rng.weightedPick(profile.sleepQualities),
          schedule: "night",
          status: "completed",
        });
      }
    }

    // Optional afternoon nap (day schedule)
    if (!isToday && rng.chance(profile.napChance)) {
      const napStart = rng.int(13 * 60 + 30, 16 * 60 + 15);
      const napDur = rng.int(25, 85);
      sleepSessions.push({
        id: nextId("slp"),
        fromDate: wakeDay.isoDate,
        toDate: wakeDay.isoDate,
        fromMinutes: napStart,
        toMinutes: napStart + napDur,
        quality: rng.pick(["fine", "good", "great"]),
        schedule: "day",
        status: "completed",
      });
    }

    // 2. CODING SESSIONS
    const forceCodingStreak =
      offset >= 1 && offset <= (profile.codingRecentStreakDays || 0);
    const shouldCode =
      forceCodingStreak ||
      rng.chance(profile.codingRate - (isWeekend ? 0.1 : 0));

    if (shouldCode && !isToday) {
      const count = rng.int(
        profile.codingSessionsPerDay[0],
        profile.codingSessionsPerDay[1],
      );
      let cursorMin = rng.int(9 * 60 + 15, 11 * 60 + 30);

      for (let c = 0; c < count; c++) {
        const dur = rng.int(
          profile.codingDurationRange[0],
          profile.codingDurationRange[1],
        );
        const endMin = cursorMin + dur;
        if (endMin >= MINUTES_IN_A_DAY - 30) break;

        const isWork = !isWeekend && rng.chance(profile.codingWorkRatio);
        const attachNote = offset <= 25 || rng.chance(0.45);

        codingSessions.push({
          id: nextId("cod"),
          fromDate: wakeDay.isoDate,
          toDate: wakeDay.isoDate,
          fromMinutes: cursorMin,
          toMinutes: endMin,
          status: "completed",
          type: isWork ? "work" : "personal",
          notes: attachNote ? rng.pick(notePool) : "",
        });

        cursorMin = endMin + rng.int(65, 190);
      }
    } else if (isToday && !profile.activeSession && now.minutes > 11 * 60) {
      // Optionally add one completed morning session today if early enough
      if (rng.chance(0.55)) {
        const startMin = 9 * 60 + 15;
        const endMin = Math.min(now.minutes - 25, startMin + rng.int(65, 120));
        if (endMin - startMin >= 25) {
          codingSessions.push({
            id: nextId("cod"),
            fromDate: wakeDay.isoDate,
            toDate: wakeDay.isoDate,
            fromMinutes: startMin,
            toMinutes: endMin,
            status: "completed",
            type: "work",
            notes: rng.pick(notePool),
          });
        }
      }
    }

    // 3. MOVEMENT (GO) SESSIONS
    const forceMoveStreak =
      offset >= 1 && offset <= (profile.movementRecentStreakDays || 0);
    const shouldMove =
      forceMoveStreak ||
      rng.chance(profile.movementRate + (isWeekend ? 0.12 : 0));

    if (shouldMove && !isToday) {
      const mode = rng.weightedPick(profile.movementModes);
      const isMorning = rng.chance(0.52);
      const startMin = isMorning
        ? rng.int(6 * 60 + 15, 8 * 60 + 15)
        : rng.int(17 * 60 + 30, 19 * 60 + 45);

      let dur;
      let distance;
      let steps;

      if (mode === "run") {
        dur = rng.int(24, 72);
        // Pace ~4'45" to 6'15"/km -> 160 to 210 meters/min
        const speedMpm = rng.float(162, 208);
        distance = Math.round((dur * speedMpm) / 10) * 10;
        steps = Math.round(distance / rng.float(0.95, 1.12));
      } else if (mode === "mixed") {
        dur = rng.int(30, 68);
        const speedMpm = rng.float(115, 148);
        distance = Math.round((dur * speedMpm) / 10) * 10;
        steps = Math.round(distance / rng.float(0.82, 0.94));
      } else {
        dur = rng.int(20, 58);
        const speedMpm = rng.float(78, 96);
        distance = Math.round((dur * speedMpm) / 10) * 10;
        steps = Math.round(distance / rng.float(0.71, 0.78));
      }

      goSessions.push({
        id: nextId("go"),
        fromDate: wakeDay.isoDate,
        toDate: wakeDay.isoDate,
        fromMinutes: startMin,
        toMinutes: Math.min(MINUTES_IN_A_DAY - 10, startMin + dur),
        mode,
        steps,
        distance,
        status: "completed",
      });
    }
  }

  // Optional live active session (e.g., Aarav's 42m active coding session)
  if (profile.activeSession) {
    const cfg = profile.activeSession;
    const started = shiftDateTimeIST(
      now.isoDate,
      now.minutes,
      -cfg.elapsedMinutes,
    );

    if (cfg.domain === "coding") {
      codingSessions.push({
        id: nextId("cod-live"),
        fromDate: started.isoDate,
        toDate: null,
        fromMinutes: started.minutes,
        toMinutes: null,
        status: "active",
        type: cfg.type || "work",
        notes: cfg.notes || "",
      });
    } else if (cfg.domain === "sleep") {
      sleepSessions.push({
        id: nextId("slp-live"),
        fromDate: started.isoDate,
        toDate: null,
        fromMinutes: started.minutes,
        toMinutes: null,
        quality: null,
        schedule: null,
        status: "active",
      });
    } else if (cfg.domain === "movement") {
      goSessions.push({
        id: nextId("go-live"),
        fromDate: started.isoDate,
        toDate: null,
        fromMinutes: started.minutes,
        toMinutes: null,
        mode: cfg.mode || "run",
        steps: null,
        distance: null,
        status: "active",
      });
    }
  }

  // Sort completed lists newest-first so default reads match backend ordering
  const sortDesc = (a, b) => {
    const dateA = a.toDate || a.fromDate;
    const dateB = b.toDate || b.fromDate;
    if (dateA !== dateB) return dateB.localeCompare(dateA);
    return b.id.localeCompare(a.id);
  };
  sleepSessions.sort(sortDesc);
  codingSessions.sort(sortDesc);
  goSessions.sort(sortDesc);

  // Curated Ideas Vault
  const ideas = (IDEAS_BY_PERSONA[persona.username] || []).map((item, idx) => {
    const dt = makeDateFromBaseUtc(baseUtc, -item.daysAgo);
    return {
      id: `demo-idea-${persona.username}-${String(idx + 1).padStart(2, "0")}`,
      title: item.title,
      idea: item.idea,
      createdAt: `${dt.inputDate}T${String(18 - (idx % 10)).padStart(2, "0")}:30:00.000Z`,
    };
  });

  const state = {
    username: persona.username,
    generatedOn: now.inputDate,
    sleepSessions,
    codingSessions,
    goSessions,
    ideas,
    sleepTables: {},
    codingTables: {},
    goTables: {},
  };

  rebuildTablesFromSessions(state);

  // Ensure current year (and prev year if applicable) tables always exist
  ensureYearStats(state.sleepTables, now.year);
  ensureYearStats(state.codingTables, now.year);
  ensureGoYearStats(state.goTables, now.year);

  if (profile.includePrevYear) {
    ensureYearStats(state.sleepTables, now.year - 1);
    ensureYearStats(state.codingTables, now.year - 1);
    ensureGoYearStats(state.goTables, now.year - 1);
  }

  return state;
}
