<script setup>
import { ref, computed } from "vue";
import { Icon } from "@iconify/vue";
import { DOMAIN_META } from "@/constants/domains";
import {
  getNowIST,
  formatDuration,
  formatDistance,
  formatSteps,
  formatArchivalDate,
} from "@/utils/datetime";

const props = defineProps({
  sleepTables: { type: Object, required: true },
  codingTables: { type: Object, required: true },
  movementFullTables: { type: Object, required: true },
  days: { type: Number, default: 21 },
});

const emit = defineEmits(["open-heatmap"]);

const hoveredIndex = ref(null);

function getDayOfYear1Based(year, month, day) {
  const start = Date.UTC(year, 0, 0);
  const current = Date.UTC(year, month - 1, day);
  return Math.floor((current - start) / (1000 * 60 * 60 * 24));
}

function getLevelClass(domain, minutes) {
  if (!minutes || minutes <= 0) return "heat-level-0";
  const [, t1, t2, t3] = DOMAIN_META[domain]?.tableThresholds || [
    1, 60, 180, 360,
  ];
  if (minutes < t1) return "heat-level-1";
  if (minutes < t2) return "heat-level-2";
  if (minutes < t3) return "heat-level-3";
  return "heat-level-4";
}

// Build chronological array for the last N days (IST anchored)
const timeline = computed(() => {
  const now = getNowIST();
  const baseUtc = Date.UTC(now.year, now.month - 1, now.day);
  const list = [];

  for (let offset = props.days - 1; offset >= 0; offset--) {
    const d = new Date(baseUtc - offset * 86400000);
    const yr = d.getUTCFullYear();
    const mo = d.getUTCMonth() + 1;
    const dy = d.getUTCDate();
    const doy = getDayOfYear1Based(yr, mo, dy);
    const dateStr = `${yr}-${String(mo).padStart(2, "0")}-${String(dy).padStart(2, "0")}`;

    const sleepMins = props.sleepTables[yr]?.[doy] || 0;
    const codingMins = props.codingTables[yr]?.[doy] || 0;
    const movTable = props.movementFullTables[yr];
    const movementMins = movTable?.minutes?.[doy] || 0;
    const movementDist = movTable?.distance?.[doy] || 0;
    const movementSteps = movTable?.steps?.[doy] || 0;

    const weekdayShort = new Intl.DateTimeFormat("en-US", {
      weekday: "short",
      timeZone: "UTC",
    })
      .format(d)
      .slice(0, 1);

    list.push({
      dateStr,
      dayNum: dy,
      weekdayShort,
      isToday: offset === 0,
      sleepMins,
      codingMins,
      movementMins,
      movementDist,
      movementSteps,
      sleepClass: getLevelClass("sleep", sleepMins),
      codingClass: getLevelClass("coding", codingMins),
      movementClass: getLevelClass("movement", movementMins),
    });
  }

  return list;
});

const inspectedDay = computed(() => {
  if (hoveredIndex.value !== null && timeline.value[hoveredIndex.value]) {
    return timeline.value[hoveredIndex.value];
  }
  return timeline.value[timeline.value.length - 1] || null;
});

const rows = [
  {
    key: "sleep",
    label: "Sleep",
    icon: "solar:moon-sleep-linear",
    field: "sleepClass",
  },
  {
    key: "coding",
    label: "Coding",
    icon: "solar:code-square-linear",
    field: "codingClass",
  },
  {
    key: "movement",
    label: "Movement",
    icon: "solar:running-round-linear",
    field: "movementClass",
  },
];
</script>

<template>
  <div
    class="calm-card flex flex-col justify-between overflow-hidden select-none"
  >
    <!-- Card Header -->
    <div
      class="px-6 py-5 border-b border-hairline/75 flex flex-wrap items-center justify-between gap-3"
    >
      <div>
        <h2
          class="text-[17px] leading-[22px] font-semibold tracking-[-0.02em] text-text-secondary"
        >
          {{ days }}-day rhythm
        </h2>
        <p class="text-[12.5px] text-text-primary/75 mt-0.5">
          Cross-domain consistency
        </p>
      </div>

      <!-- Quick Annual Matrix Launchers -->
      <div class="flex items-center gap-1.5">
        <button
          v-for="r in rows"
          :key="r.key"
          type="button"
          @click="emit('open-heatmap', r.key)"
          class="h-8 px-3 rounded-full bg-surface-muted/75 hover:bg-text-secondary hover:text-surface text-text-primary inline-flex items-center gap-1.5 text-[12px] font-medium transition-colors duration-150"
          :title="`Open full-year ${r.label} matrix`"
        >
          <Icon :icon="r.icon" class="w-3.5 h-3.5" />
          <span class="hidden sm:inline">{{ r.label }}</span>
          <Icon
            icon="solar:maximize-square-minimalistic-linear"
            class="w-3 h-3 opacity-65"
          />
        </button>
      </div>
    </div>

    <!-- 21-Column Stacked Matrix -->
    <div class="px-5 sm:px-6 py-5" @mouseleave="hoveredIndex = null">
      <div class="space-y-3">
        <!-- Top Date Axis -->
        <div
          class="grid grid-cols-[84px_1fr] sm:grid-cols-[96px_1fr] items-center gap-2.5 sm:gap-4"
        >
          <span class="text-[11.5px] font-medium text-text-primary/65">
            Activity
          </span>
          <div
            class="grid gap-1 sm:gap-1.5"
            :style="{ gridTemplateColumns: `repeat(${days}, minmax(0, 1fr))` }"
          >
            <div
              v-for="(day, idx) in timeline"
              :key="day.dateStr"
              @mouseenter="hoveredIndex = idx"
              class="text-center leading-tight py-1 rounded-lg transition-colors duration-100"
              :class="
                hoveredIndex === idx || (hoveredIndex === null && day.isToday)
                  ? 'bg-primary/12 text-primary font-semibold'
                  : 'text-text-primary/60'
              "
            >
              <div class="text-[9.5px] sm:text-[10px]">
                {{ day.weekdayShort }}
              </div>
              <div class="text-[10px] sm:text-[10.5px] tabular-nums mt-0.5">
                {{ day.dayNum }}
              </div>
            </div>
          </div>
        </div>
        <!-- 3 Domain Rows (Sleep, Coding, Movement) -->
        <div
          v-for="row in rows"
          :key="row.key"
          class="grid grid-cols-[84px_1fr] sm:grid-cols-[96px_1fr] items-center gap-2.5 sm:gap-4"
        >
          <div class="flex items-center gap-2 text-text-secondary min-w-0">
            <Icon
              :icon="row.icon"
              class="w-4 h-4 text-text-primary/75 shrink-0"
            />
            <span class="text-[12.5px] sm:text-[13px] font-medium truncate">{{
              row.label
            }}</span>
          </div>
          <div
            class="grid gap-1 sm:gap-1.5"
            :style="{ gridTemplateColumns: `repeat(${days}, minmax(0, 1fr))` }"
          >
            <div
              v-for="(day, idx) in timeline"
              :key="`${row.key}-${day.dateStr}`"
              @mouseenter="hoveredIndex = idx"
              class="h-7 rounded-lg transition-colors duration-100 clickable"
              :class="[
                day[row.field],
                hoveredIndex === idx
                  ? 'ring-2 ring-text-secondary/70 z-10'
                  : day.isToday && hoveredIndex === null
                    ? 'ring-1 ring-primary/60'
                    : '',
              ]"
            />
          </div>
        </div>
      </div>
    </div>

    <!-- Fixed-Height Cross-Domain Day Inspector Footer -->
    <div
      v-if="inspectedDay"
      class="px-6 py-4 border-t border-hairline/75 bg-background/45 flex flex-wrap items-center justify-between gap-4 text-[12.5px]"
    >
      <div class="flex items-center gap-2.5">
        <span
          class="px-2.5 py-0.5 rounded-full bg-primary/12 text-primary text-[11.5px] font-medium"
        >
          {{
            inspectedDay.isToday && hoveredIndex === null
              ? "Today"
              : "Inspecting"
          }}
        </span>
        <span class="font-medium text-text-secondary">
          {{ formatArchivalDate(inspectedDay.dateStr) }}
        </span>
      </div>

      <div
        class="flex flex-wrap items-center gap-x-5 gap-y-1 text-text-primary/85"
      >
        <span>
          Sleep
          <strong
            class="font-semibold tabular-nums ml-1"
            :class="
              inspectedDay.sleepMins
                ? 'text-text-secondary'
                : 'text-text-primary/45'
            "
          >
            {{
              inspectedDay.sleepMins
                ? formatDuration(inspectedDay.sleepMins, "compact")
                : "—"
            }}
          </strong>
        </span>

        <span>
          Coding
          <strong
            class="font-semibold tabular-nums ml-1"
            :class="
              inspectedDay.codingMins
                ? 'text-text-secondary'
                : 'text-text-primary/45'
            "
          >
            {{
              inspectedDay.codingMins
                ? formatDuration(inspectedDay.codingMins, "compact")
                : "—"
            }}
          </strong>
        </span>

        <span>
          Movement
          <strong
            class="font-semibold tabular-nums ml-1"
            :class="
              inspectedDay.movementMins
                ? 'text-text-secondary'
                : 'text-text-primary/45'
            "
          >
            <template v-if="inspectedDay.movementMins">
              {{ formatDuration(inspectedDay.movementMins, "compact") }}
              <template v-if="inspectedDay.movementDist">
                · {{ formatDistance(inspectedDay.movementDist) }}</template
              >
              <template v-else-if="inspectedDay.movementSteps">
                · {{ formatSteps(inspectedDay.movementSteps) }} steps</template
              >
            </template>
            <template v-else>—</template>
          </strong>
        </span>
      </div>
    </div>
  </div>
</template>
