<script setup>
import { ref, computed, onMounted } from "vue";
import { useRouter } from "vue-router";
import { Icon } from "@iconify/vue";
import { DOMAIN_META } from "@/constants/domains";
import { usePageLoaderStore } from "@/stores/usePageLoader";
import { useAuthStore } from "@/stores/useAuthStore";
import { useActiveSessionStore } from "@/stores/useActiveSessionStore";
import { useSleepStore } from "@/stores/useSleepStore";
import { useCodingStore } from "@/stores/useCodingStore";
import { useMovementStore } from "@/stores/useMovementStore";
import { useIdeasStore } from "@/stores/useIdeasStore";
import { useCommandPaletteStore } from "@/stores/useCommandPaletteStore";
import CrossDomainRhythmMatrix from "@/components/dashboard/CrossDomainRhythmMatrix.vue";
import RecentActivityTape from "@/components/dashboard/RecentActivityTape.vue";
import ScrollToTopButton from "@/components/ui/ScrollToTopButton.vue";
import {
  getNowIST,
  formatDuration,
  formatDistance,
  formatSteps,
  formatArchivalDate,
  minutesToTimeStr,
} from "@/utils/datetime";

const router = useRouter();
const loaderStore = usePageLoaderStore();
const authStore = useAuthStore();
const activeStore = useActiveSessionStore();
const sleepStore = useSleepStore();
const codingStore = useCodingStore();
const movementStore = useMovementStore();
const ideasStore = useIdeasStore();
const paletteStore = useCommandPaletteStore();

const isStartingQuick = ref(false);

// Warm Greeting & Live IST Header Date Label
const greetingText = computed(() => {
  const mins = activeStore.nowIST.minutes;
  const salutation =
    mins < 720
      ? "Good morning"
      : mins < 1020
        ? "Good afternoon"
        : "Good evening";
  const firstName =
    authStore.activeDemoPersona?.firstName || authStore.user?.firstName;
  return firstName ? `${salutation}, ${firstName}` : salutation;
});

const todayDateLabel = computed(() => {
  const { year, month, day } = activeStore.nowIST;
  const d = new Date(Date.UTC(year, month - 1, day));
  return new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(d);
});

const activeDomainMeta = computed(() =>
  activeStore.activeType ? DOMAIN_META[activeStore.activeType] : null,
);

// Helper: 1-based day of year matching backend date-fns getDayOfYear
function getDayOfYear1Based(year, month, day) {
  const start = Date.UTC(year, 0, 0);
  const current = Date.UTC(year, month - 1, day);
  return Math.floor((current - start) / (1000 * 60 * 60 * 24));
}

// Helper: Extract last 7 days array of values from a year-keyed table map
function getLast7DaysValues(tableMap, subKey = null) {
  const now = getNowIST();
  const baseUtc = Date.UTC(now.year, now.month - 1, now.day);
  const values = [];

  for (let offset = 6; offset >= 0; offset--) {
    const d = new Date(baseUtc - offset * 86400000);
    const yr = d.getUTCFullYear();
    const doy = getDayOfYear1Based(yr, d.getUTCMonth() + 1, d.getUTCDate());
    const arr = subKey ? tableMap[yr]?.[subKey] : tableMap[yr];
    values.push(arr?.[doy] || 0);
  }

  return values;
}

// Helper: Compute current consecutive active day streak (counting back from today or yesterday)
function computeStreak(tableMap, subKey = null) {
  const now = getNowIST();
  const baseUtc = Date.UTC(now.year, now.month - 1, now.day);
  let streak = 0;

  for (let offset = 0; offset < 90; offset++) {
    const d = new Date(baseUtc - offset * 86400000);
    const yr = d.getUTCFullYear();
    const doy = getDayOfYear1Based(yr, d.getUTCMonth() + 1, d.getUTCDate());
    const arr = subKey ? tableMap[yr]?.[subKey] : tableMap[yr];
    const val = arr?.[doy] || 0;

    if (val > 0) {
      streak++;
    } else if (offset === 0) {
      // Allow today to still be in progress without breaking streak
      continue;
    } else {
      break;
    }
  }

  return streak;
}

// 1. SLEEP VITAL METRICS (7-Day)
const sleepVital = computed(() => {
  const vals = getLast7DaysValues(sleepStore.tablesByYear);
  const loggedDays = vals.filter((v) => v > 0);
  const total = vals.reduce((a, b) => a + b, 0);
  const avg = loggedDays.length ? Math.round(total / loggedDays.length) : 0;
  const maxVal = Math.max(480, ...vals);
  const latest = sleepStore.sessions.find((s) => s.status === "completed");

  return {
    avgFormatted: avg ? formatDuration(avg, "compact") : "—",
    totalFormatted: formatDuration(total, "compact"),
    loggedDays: loggedDays.length,
    latestQuality: latest?.quality || null,
    bars: vals.map((v) => Math.max(8, Math.round((v / maxVal) * 100))),
    rawVals: vals,
  };
});

// 2. CODING VITAL METRICS (7-Day)
const codingVital = computed(() => {
  const vals = getLast7DaysValues(codingStore.tablesByYear);
  const total = vals.reduce((a, b) => a + b, 0);
  const maxVal = Math.max(240, ...vals);
  const streak = computeStreak(codingStore.tablesByYear);

  const recentCompleted = codingStore.sessions.filter(
    (s) => s.status === "completed",
  );
  const workCount = recentCompleted.filter((s) => s.type === "work").length;
  const workPct = recentCompleted.length
    ? Math.round((workCount / recentCompleted.length) * 100)
    : 0;

  return {
    totalFormatted: total ? formatDuration(total, "compact") : "0m",
    streak,
    workPct,
    hasRecent: recentCompleted.length > 0,
    bars: vals.map((v) => Math.max(8, Math.round((v / maxVal) * 100))),
    rawVals: vals,
  };
});

// 3. MOVEMENT VITAL METRICS (7-Day)
const movementVital = computed(() => {
  const minsVals = getLast7DaysValues(
    movementStore.fullTablesByYear,
    "minutes",
  );
  const distVals = getLast7DaysValues(
    movementStore.fullTablesByYear,
    "distance",
  );
  const stepVals = getLast7DaysValues(movementStore.fullTablesByYear, "steps");

  const totalMins = minsVals.reduce((a, b) => a + b, 0);
  const totalDist = distVals.reduce((a, b) => a + b, 0);
  const totalSteps = stepVals.reduce((a, b) => a + b, 0);
  const maxVal = Math.max(60, ...minsVals);

  return {
    distFormatted: totalDist > 0 ? formatDistance(totalDist) : "0 m",
    stepsFormatted: totalSteps > 0 ? formatSteps(totalSteps) : "0",
    minsFormatted: formatDuration(totalMins, "compact"),
    bars: minsVals.map((v) => Math.max(8, Math.round((v / maxVal) * 100))),
    rawVals: minsVals,
  };
});

// 4. IDEAS VAULT METRICS
const recentIdeas = computed(() => ideasStore.ideas.slice(0, 3));

function cleanSnippet(text = "") {
  const stripped = text
    .replace(/[#>*`~_\-\[\]]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return stripped || "Empty draft...";
}

// Quick Launch Actions
async function quickStart(domain, extra = {}) {
  if (isStartingQuick.value || activeStore.hasActiveSession) return;
  isStartingQuick.value = true;
  try {
    if (domain === "sleep") await sleepStore.startSession();
    if (domain === "coding")
      await codingStore.startSession({ type: extra.type || "work" });
    if (domain === "movement")
      await movementStore.startSession({ mode: extra.mode || "walk" });
  } finally {
    isStartingQuick.value = false;
  }
}

async function handleNewIdea() {
  await router.push("/ideas");
  await ideasStore.createIdea();
}

function handleOpenIdea(id) {
  ideasStore.selectIdea(id);
  router.push("/ideas");
}

onMounted(async () => {
  const now = getNowIST();
  const yearsToFetch = [now.year];
  // Handle January rollover gracefully for 21-day cross-domain matrix
  if (now.month === 1 && now.day <= 21) {
    yearsToFetch.push(now.year - 1);
  }

  try {
    await Promise.allSettled([
      sleepStore.fetchCurrent(),
      codingStore.fetchCurrent(),
      movementStore.fetchCurrent(),
      sleepStore.fetchList({ limit: 10 }),
      codingStore.fetchList({ limit: 10 }),
      movementStore.fetchList({ limit: 10 }),
      ideasStore.fetchList({ limit: 6 }),
      ...yearsToFetch.flatMap((yr) => [
        sleepStore.fetchTable(yr),
        codingStore.fetchTable(yr),
        movementStore.fetchTable(yr),
      ]),
    ]);
  } finally {
    loaderStore.finishLoading();
  }
});
</script>

<template>
  <div
    class="w-full max-w-[1400px] mx-auto px-6 lg:px-10 py-8 lg:py-10 space-y-6"
  >
    <!-- ==========================================
         ZONE 1: WARM GREETING & LIVE ACTION BAR
         ========================================== -->
    <section
      class="pb-2 flex flex-col xl:flex-row xl:items-end justify-between gap-6 select-none"
    >
      <!-- Left: Editorial Greeting, Date & Live IST Clock Pill -->
      <div>
        <h1
          class="text-[32px] lg:text-[36px] leading-[1.15] font-semibold tracking-[-0.03em] text-text-secondary"
        >
          {{ greetingText }}
        </h1>
        <div class="flex flex-wrap items-center gap-2.5 mt-2">
          <span class="text-[13.5px] text-text-primary/85">
            {{ todayDateLabel }}
          </span>
          <span
            class="font-mono tabular-nums text-[12px] px-2.5 py-0.5 rounded-full bg-surface border border-hairline text-text-primary shadow-(--shadow-studio-sm)"
          >
            {{ minutesToTimeStr(activeStore.nowIST.minutes) }} IST
          </span>
        </div>
      </div>

      <!-- Right: Live Active Session Card OR Quick-Launch Pill Strip -->
      <div
        v-if="activeStore.hasActiveSession"
        class="calm-card px-5 py-3.5 flex flex-wrap items-center justify-between gap-5"
      >
        <div class="flex items-center gap-3">
          <span
            class="w-2.5 h-2.5 rounded-full bg-primary animate-pulse shrink-0"
          />
          <div>
            <div
              class="text-[13.5px] font-medium leading-tight text-text-secondary flex items-center gap-2"
            >
              <span>{{ activeDomainMeta?.activeTitle }}</span>
              <span
                class="text-[11.5px] font-medium capitalize px-2.5 py-0.5 rounded-full bg-primary/10 text-primary"
              >
                {{ activeStore.activeType }}
              </span>
            </div>
            <div class="text-[12px] text-text-primary/75 mt-0.5">
              {{ activeStore.formattedStartSummary }}
            </div>
          </div>
        </div>

        <div class="flex items-center gap-2.5">
          <span
            class="font-mono tabular-nums text-[15px] font-medium text-primary tracking-tight pr-1"
          >
            {{ activeStore.liveStopwatch }}
          </span>

          <button
            v-if="activeStore.activeType === 'coding'"
            type="button"
            @click="paletteStore.openCodingNotesModal()"
            class="h-9 px-3.5 rounded-full bg-surface-muted/80 hover:bg-surface-muted text-text-secondary inline-flex items-center gap-1.5 text-[12.5px] font-medium transition-colors duration-150"
          >
            <Icon icon="solar:document-add-linear" class="w-4 h-4" />
            <span>Focus</span>
          </button>

          <button
            type="button"
            @click="activeStore.openCompletionModal()"
            class="h-9 px-4 rounded-full bg-primary text-surface shadow-(--shadow-studio-sm) inline-flex items-center gap-1.5 text-[12.5px] font-medium hover:opacity-90 transition-opacity duration-150"
          >
            <Icon icon="solar:stop-linear" class="w-3.5 h-3.5" />
            <span>Complete</span>
          </button>
        </div>
      </div>

      <!-- Idle Quick-Launch Pill Buttons -->
      <div v-else class="flex flex-wrap items-center gap-2">
        <button
          type="button"
          :disabled="isStartingQuick"
          @click="quickStart('sleep')"
          class="h-10 px-4 rounded-full bg-surface border border-hairline shadow-(--shadow-studio-sm) inline-flex items-center gap-2 text-[13px] font-medium text-text-secondary hover:bg-surface-muted/70 transition-colors duration-150 disabled:opacity-50"
        >
          <Icon
            icon="solar:moon-sleep-linear"
            class="w-4 h-4 text-accent-teal"
          />
          <span>Start sleep</span>
        </button>

        <button
          type="button"
          :disabled="isStartingQuick"
          @click="quickStart('coding', { type: 'work' })"
          class="h-10 px-4 rounded-full bg-surface border border-hairline shadow-(--shadow-studio-sm) inline-flex items-center gap-2 text-[13px] font-medium text-text-secondary hover:bg-surface-muted/70 transition-colors duration-150 disabled:opacity-50"
        >
          <Icon icon="solar:code-square-linear" class="w-4 h-4 text-primary" />
          <span>Start coding</span>
        </button>

        <button
          type="button"
          :disabled="isStartingQuick"
          @click="quickStart('movement', { mode: 'walk' })"
          class="h-10 px-4 rounded-full bg-surface border border-hairline shadow-(--shadow-studio-sm) inline-flex items-center gap-2 text-[13px] font-medium text-text-secondary hover:bg-surface-muted/70 transition-colors duration-150 disabled:opacity-50"
        >
          <Icon
            icon="solar:running-round-linear"
            class="w-4 h-4 text-tertiary"
          />
          <span>Start movement</span>
        </button>

        <button
          type="button"
          @click="handleNewIdea"
          class="h-10 px-4 rounded-full bg-text-secondary border border-text-secondary text-surface shadow-(--shadow-studio-sm) inline-flex items-center gap-2 text-[13px] font-medium hover:opacity-90 transition-opacity duration-150"
        >
          <Icon
            icon="solar:lightbulb-minimalistic-linear"
            class="w-4 h-4"
          />
          <span>New idea</span>
        </button>
      </div>
    </section>

    <!-- ==========================================
         ZONE 2: 4-COLUMN DOMAIN VITAL BENTO CARDS
         ========================================== -->
    <section
      class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5 select-none"
    >
      <!-- CARD 1: SLEEP -->
      <RouterLink
        to="/sleep"
        class="group calm-card p-6 hover:border-text-secondary/25 hover:shadow-(--shadow-studio) transition-all duration-150 flex flex-col justify-between gap-5"
      >
        <div class="flex items-start justify-between gap-3">
          <div>
            <span class="text-[13px] font-medium text-text-primary">
              Sleep · 7d avg
            </span>
            <div
              class="text-[28px] leading-[34px] font-semibold tracking-[-0.03em] text-text-secondary tabular-nums mt-1.5"
            >
              {{ sleepVital.avgFormatted }}
            </div>
          </div>
          <div
            class="w-10 h-10 rounded-full bg-accent-teal/12 text-accent-teal flex items-center justify-center shrink-0"
          >
            <Icon icon="solar:moon-sleep-linear" class="w-5 h-5" />
          </div>
        </div>

        <!-- 7-Day Micro Sparkbar -->
        <div class="h-9 flex items-end gap-1.5 pt-1">
          <div
            v-for="(pct, i) in sleepVital.bars"
            :key="i"
            class="flex-1 rounded-full transition-all duration-200"
            :class="
              sleepVital.rawVals[i] > 0
                ? 'bg-accent-teal/80 group-hover:bg-accent-teal'
                : 'bg-surface-muted'
            "
            :style="{ height: `${pct}%` }"
          />
        </div>

        <div
          class="pt-3 border-t border-hairline/70 flex items-center justify-between text-[12px] text-text-primary/80"
        >
          <span class="tabular-nums"
            >{{ sleepVital.loggedDays }}/7 days ·
            {{ sleepVital.totalFormatted }}</span
          >
          <span
            v-if="sleepVital.latestQuality"
            class="capitalize font-medium text-accent-teal"
          >
            {{ sleepVital.latestQuality }}
          </span>
        </div>
      </RouterLink>

      <!-- CARD 2: CODING -->
      <RouterLink
        to="/coding"
        class="group calm-card p-6 hover:border-text-secondary/25 hover:shadow-(--shadow-studio) transition-all duration-150 flex flex-col justify-between gap-5"
      >
        <div class="flex items-start justify-between gap-3">
          <div>
            <span class="text-[13px] font-medium text-text-primary">
              Coding · 7d total
            </span>
            <div
              class="text-[28px] leading-[34px] font-semibold tracking-[-0.03em] text-text-secondary tabular-nums mt-1.5"
            >
              {{ codingVital.totalFormatted }}
            </div>
          </div>
          <div
            class="w-10 h-10 rounded-full bg-primary/12 text-primary flex items-center justify-center shrink-0"
          >
            <Icon icon="solar:code-square-linear" class="w-5 h-5" />
          </div>
        </div>

        <!-- 7-Day Micro Sparkbar -->
        <div class="h-9 flex items-end gap-1.5 pt-1">
          <div
            v-for="(pct, i) in codingVital.bars"
            :key="i"
            class="flex-1 rounded-full transition-all duration-200"
            :class="
              codingVital.rawVals[i] > 0
                ? 'bg-primary/80 group-hover:bg-primary'
                : 'bg-surface-muted'
            "
            :style="{ height: `${pct}%` }"
          />
        </div>

        <div
          class="pt-3 border-t border-hairline/70 flex items-center justify-between text-[12px] text-text-primary/80"
        >
          <span class="tabular-nums">{{ codingVital.streak }}d streak</span>
          <span v-if="codingVital.hasRecent" class="font-medium text-primary tabular-nums">
            {{ codingVital.workPct }}% work
          </span>
        </div>
      </RouterLink>

      <!-- CARD 3: MOVEMENT -->
      <RouterLink
        to="/movement"
        class="group calm-card p-6 hover:border-text-secondary/25 hover:shadow-(--shadow-studio) transition-all duration-150 flex flex-col justify-between gap-5"
      >
        <div class="flex items-start justify-between gap-3">
          <div>
            <span class="text-[13px] font-medium text-text-primary">
              Movement · 7d distance
            </span>
            <div
              class="text-[28px] leading-[34px] font-semibold tracking-[-0.03em] text-text-secondary tabular-nums mt-1.5"
            >
              {{ movementVital.distFormatted }}
            </div>
          </div>
          <div
            class="w-10 h-10 rounded-full bg-tertiary/12 text-tertiary flex items-center justify-center shrink-0"
          >
            <Icon icon="solar:running-round-linear" class="w-5 h-5" />
          </div>
        </div>

        <!-- 7-Day Micro Sparkbar -->
        <div class="h-9 flex items-end gap-1.5 pt-1">
          <div
            v-for="(pct, i) in movementVital.bars"
            :key="i"
            class="flex-1 rounded-full transition-all duration-200"
            :class="
              movementVital.rawVals[i] > 0
                ? 'bg-tertiary/80 group-hover:bg-tertiary'
                : 'bg-surface-muted'
            "
            :style="{ height: `${pct}%` }"
          />
        </div>

        <div
          class="pt-3 border-t border-hairline/70 flex items-center justify-between text-[12px] text-text-primary/80"
        >
          <span class="tabular-nums">{{ movementVital.stepsFormatted }} steps</span>
          <span class="tabular-nums font-medium">{{ movementVital.minsFormatted }}</span>
        </div>
      </RouterLink>

      <!-- CARD 4: IDEA VAULT -->
      <RouterLink
        to="/ideas"
        class="group calm-card p-6 hover:border-text-secondary/25 hover:shadow-(--shadow-studio) transition-all duration-150 flex flex-col justify-between gap-5"
      >
        <div class="flex items-start justify-between gap-3">
          <div>
            <span class="text-[13px] font-medium text-text-primary">
              Idea vault
            </span>
            <div
              class="text-[28px] leading-[34px] font-semibold tracking-[-0.03em] text-text-secondary tabular-nums mt-1.5"
            >
              {{ ideasStore.ideas.length }}
              <span class="text-[14px] font-normal text-text-primary/70">docs</span>
            </div>
          </div>
          <div
            class="w-10 h-10 rounded-full bg-surface-muted text-text-secondary flex items-center justify-center shrink-0"
          >
            <Icon icon="solar:lightbulb-minimalistic-linear" class="w-5 h-5" />
          </div>
        </div>

        <div class="min-h-[36px] flex flex-col justify-center">
          <template v-if="recentIdeas[0]">
            <div class="text-[13px] font-medium text-text-secondary truncate">
              {{ recentIdeas[0].title || "Untitled note" }}
            </div>
            <div class="text-[12px] text-text-primary/75 truncate mt-0.5">
              {{ cleanSnippet(recentIdeas[0].idea) }}
            </div>
          </template>
          <span v-else class="text-[12.5px] text-text-primary/65">
            Ready for new notes
          </span>
        </div>

        <div
          class="pt-3 border-t border-hairline/70 flex items-center justify-between text-[12px] text-text-primary/80"
        >
          <span>Markdown notes</span>
          <span
            class="font-medium text-primary group-hover:translate-x-0.5 transition-transform"
            >Open →</span
          >
        </div>
      </RouterLink>
    </section>

    <!-- ==========================================
         ZONE 3: 21-DAY RHYTHM MATRIX + IDEA SHELF
         ========================================== -->
    <section class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
      <!-- Left 8 Cols: Cross-Domain Alignment Matrix -->
      <div class="lg:col-span-8 flex flex-col">
        <CrossDomainRhythmMatrix
          class="flex-1"
          :sleep-tables="sleepStore.tablesByYear"
          :coding-tables="codingStore.tablesByYear"
          :movement-full-tables="movementStore.fullTablesByYear"
          :days="21"
          @open-heatmap="
            (domain) => paletteStore.openYearHeatmap(domain, getNowIST().year)
          "
        />
      </div>

      <!-- Right 4 Cols: Idea Vault Quick Shelf -->
      <div
        class="lg:col-span-4 calm-card flex flex-col justify-between overflow-hidden select-none"
      >
        <div
          class="px-6 py-5 border-b border-hairline/75 flex items-center justify-between"
        >
          <div>
            <h2
              class="text-[17px] leading-[22px] font-semibold tracking-[-0.02em] text-text-secondary"
            >
              Idea shelf
            </h2>
            <p class="text-[12.5px] text-text-primary/75 mt-0.5">
              Latest notes
            </p>
          </div>

          <button
            type="button"
            @click="handleNewIdea"
            class="h-8 px-3.5 rounded-full bg-text-secondary text-surface inline-flex items-center gap-1.5 text-[12px] font-medium hover:opacity-90 transition-opacity duration-150"
          >
            <Icon icon="solar:add-square-linear" class="w-3.5 h-3.5" />
            <span>New</span>
          </button>
        </div>

        <div class="flex-1 divide-y divide-border-hairline/60">
          <div
            v-if="recentIdeas.length === 0"
            class="h-full flex flex-col items-center justify-center py-12 px-4 text-center"
          >
            <p class="text-[13.5px] font-medium text-text-secondary">
              No ideas yet
            </p>
            <p class="text-[12px] text-text-primary/70 mt-1">
              Click New or press Ctrl+K to capture a note
            </p>
          </div>

          <div
            v-for="item in recentIdeas"
            :key="item.id"
            @click="handleOpenIdea(item.id)"
            class="px-6 py-3.5 hover:bg-surface-muted/45 transition-colors duration-120 clickable flex items-start justify-between gap-3"
          >
            <div class="min-w-0">
              <div
                class="text-[13.5px] leading-[19px] font-medium text-text-secondary truncate"
              >
                {{ item.title || "Untitled note" }}
              </div>
              <div class="text-[12px] text-text-primary/75 truncate mt-0.5">
                {{ cleanSnippet(item.idea) }}
              </div>
            </div>
            <span
              class="text-[11.5px] tabular-nums text-text-primary/60 shrink-0 pt-0.5"
            >
              {{ formatArchivalDate(item.createdAt) }}
            </span>
          </div>
        </div>

        <RouterLink
          to="/ideas"
          class="px-6 py-3.5 border-t border-hairline/75 bg-background/45 flex items-center justify-between text-[12.5px] font-medium text-text-primary hover:text-text-secondary transition-colors"
        >
          <span>View all ideas</span>
          <Icon icon="solar:arrow-right-linear" class="w-4 h-4" />
        </RouterLink>
      </div>
    </section>

    <!-- ==========================================
         ZONE 4: UNIFIED CHRONOLOGICAL ACTIVITY TAPE
         ========================================== -->
    <section>
      <RecentActivityTape
        :sleep-sessions="sleepStore.sessions"
        :coding-sessions="codingStore.sessions"
        :movement-sessions="movementStore.sessions"
        @open-coding-notes="
          (session) => paletteStore.openCodingNotesModal(session)
        "
      />
    </section>

    <ScrollToTopButton :threshold="360" />
  </div>
</template>
