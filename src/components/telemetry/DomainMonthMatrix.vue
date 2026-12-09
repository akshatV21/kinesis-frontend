<script setup>
import { ref, computed, watch, onMounted } from "vue";
import { Icon } from "@iconify/vue";
import { DOMAIN_META } from "@/constants/domains";
import {
  getNowIST,
  formatDuration,
  formatArchivalDate,
} from "@/utils/datetime";

const props = defineProps({
  domain: {
    type: String,
    default: "sleep",
  },
  // Function or store map returning the stats[] array for a given year
  statsByYear: {
    type: Object,
    required: true,
  },
  isLoading: {
    type: Boolean,
    default: false,
  },
});

const emit = defineEmits(["request-year", "expand"]);

const now = getNowIST();
const viewYear = ref(now.year);
const viewMonth = ref(now.month); // 1..12
const hoveredDay = ref(null);

const domainMeta = computed(
  () => DOMAIN_META[props.domain] || DOMAIN_META.sleep,
);

const weekDays = ["M", "T", "W", "T", "F", "S", "S"];

const monthLabel = computed(() => {
  const d = new Date(Date.UTC(viewYear.value, viewMonth.value - 1, 1));
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(d);
});

// Ensure year data is requested whenever viewYear changes
watch(
  viewYear,
  (yr) => {
    emit("request-year", yr);
  },
  { immediate: true },
);

onMounted(() => {
  emit("request-year", viewYear.value);
});

// 1-based day of year to match date-fns getDayOfYear(date) in backend
function getDayOfYear1Based(year, month, day) {
  const start = Date.UTC(year, 0, 0);
  const current = Date.UTC(year, month - 1, day);
  return Math.floor((current - start) / (1000 * 60 * 60 * 24));
}

function getIntensityClass(minutes) {
  if (!minutes || minutes <= 0) return "heat-level-0";
  const [, t1, t2, t3] = domainMeta.value.tableThresholds || [1, 240, 360, 450];
  if (minutes < t1) return "heat-level-1";
  if (minutes < t2) return "heat-level-2";
  if (minutes < t3) return "heat-level-3";
  return "heat-level-4";
}

// Build the calendar cells for the active month (with leading blanks for Monday-first alignment)
const monthGrid = computed(() => {
  const year = viewYear.value;
  const month = viewMonth.value;
  const yearStats = props.statsByYear[year] || [];

  const firstDayOfMonth = new Date(Date.UTC(year, month - 1, 1));
  // Convert Sunday=0..Saturday=6 into Monday=0..Sunday=6
  const startOffset = (firstDayOfMonth.getUTCDay() + 6) % 7;
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();

  const cells = [];

  // Leading empty cells
  for (let i = 0; i < startOffset; i++) {
    cells.push({ empty: true, key: `empty-${i}` });
  }

  // Actual month days
  for (let day = 1; day <= daysInMonth; day++) {
    const doy = getDayOfYear1Based(year, month, day);
    const minutes = yearStats[doy] || 0;
    const dateStr = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    const isToday = year === now.year && month === now.month && day === now.day;

    cells.push({
      empty: false,
      key: dateStr,
      day,
      dateStr,
      minutes,
      isToday,
      levelClass: getIntensityClass(minutes),
    });
  }

  return cells;
});

const monthlyTotalMinutes = computed(() =>
  monthGrid.value.reduce((acc, cell) => acc + (cell.minutes || 0), 0),
);

const activeDaysCount = computed(
  () =>
    monthGrid.value.filter((cell) => !cell.empty && cell.minutes > 0).length,
);

function prevMonth() {
  if (viewMonth.value === 1) {
    viewMonth.value = 12;
    viewYear.value -= 1;
  } else {
    viewMonth.value -= 1;
  }
}

function nextMonth() {
  if (viewMonth.value === 12) {
    viewMonth.value = 1;
    viewYear.value += 1;
  } else {
    viewMonth.value += 1;
  }
}
</script>

<template>
  <div class="w-full calm-card p-5">
    <!-- Top Control Bar: Month Label + Prev/Next + Expand to Full Year Modal -->
    <div class="flex items-center justify-between mb-4">
      <div class="flex items-center gap-2">
        <span class="text-[14px] font-semibold text-text-secondary">
          {{ monthLabel }}
        </span>
        <span
          class="text-[11px] font-medium px-2 py-0.5 rounded-full bg-surface-muted text-text-primary tabular-nums"
        >
          {{ activeDaysCount }}d
        </span>
      </div>

      <div class="flex items-center gap-1">
        <button
          type="button"
          @click="prevMonth"
          class="w-7 h-7 rounded-full text-text-primary/80 hover:text-text-secondary hover:bg-surface-muted flex items-center justify-center transition-colors duration-120"
          title="Previous month"
        >
          <Icon icon="solar:alt-arrow-left-linear" class="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          @click="nextMonth"
          class="w-7 h-7 rounded-full text-text-primary/80 hover:text-text-secondary hover:bg-surface-muted flex items-center justify-center transition-colors duration-120"
          title="Next month"
        >
          <Icon icon="solar:alt-arrow-right-linear" class="w-3.5 h-3.5" />
        </button>

        <span class="h-3.5 w-px bg-border-hairline mx-1" />

        <button
          type="button"
          @click="emit('expand', viewYear)"
          class="h-7 px-2.5 rounded-full bg-surface-muted/80 text-text-secondary hover:bg-text-secondary hover:text-surface inline-flex items-center gap-1 text-[11.5px] font-medium transition-colors duration-150"
          title="Expand full year matrix"
        >
          <span>Year</span>
          <Icon
            icon="solar:maximize-square-minimalistic-linear"
            class="w-3 h-3"
          />
        </button>
      </div>
    </div>

    <!-- Weekday Micro-Headers -->
    <div
      class="grid grid-cols-7 gap-1.5 mb-2 text-center text-[11px] font-medium text-text-primary/55"
    >
      <span v-for="(wd, i) in weekDays" :key="i">{{ wd }}</span>
    </div>

    <!-- Compact 7-Column Calendar Matrix -->
    <div class="grid grid-cols-7 gap-1.5" @mouseleave="hoveredDay = null">
      <template v-for="cell in monthGrid" :key="cell.key">
        <div
          v-if="cell.empty"
          class="h-7 rounded-lg opacity-0 pointer-events-none"
        />

        <div
          v-else
          @mouseenter="hoveredDay = cell"
          class="h-7 rounded-lg flex items-center justify-center transition-colors duration-100 hover:ring-1 hover:ring-text-secondary/60 hover:z-10 clickable"
          :class="[
            cell.levelClass,
            cell.isToday ? 'ring-2 ring-text-secondary/80' : '',
          ]"
        >
          <span
            class="text-[11px] font-medium tabular-nums leading-none"
            :class="
              cell.minutes >= (domainMeta.tableThresholds?.[2] || 360)
                ? 'text-surface'
                : 'text-text-secondary/80'
            "
          >
            {{ cell.day }}
          </span>
        </div>
      </template>
    </div>

    <!-- Fixed-Height Hover Readout & Legend Footer (Zero Layout Jump) -->
    <div
      class="mt-4 pt-3 border-t border-hairline/70 flex items-center justify-between text-[11.5px]"
    >
      <!-- Left: Dynamic Hover Stat OR Monthly Summary -->
      <div class="truncate pr-2 text-text-primary/85">
        <template v-if="hoveredDay">
          <span class="font-medium text-text-secondary">{{
            formatArchivalDate(hoveredDay.dateStr)
          }}</span>
          <span class="mx-1.5 text-text-primary/40">·</span>
          <span
            :class="
              hoveredDay.minutes > 0
                ? 'font-medium text-primary'
                : 'text-text-primary/65'
            "
          >
            {{
              hoveredDay.minutes > 0
                ? `${formatDuration(hoveredDay.minutes, "compact")} ${domainMeta.unitLabel}`
                : "No session"
            }}
          </span>
        </template>
        <template v-else>
          <span>Month total · </span>
          <span class="font-semibold text-text-secondary tabular-nums">{{
            formatDuration(monthlyTotalMinutes, "compact")
          }}</span>
        </template>
      </div>

      <!-- Right: Mini 5-Step Less -> More Swatch -->
      <div class="flex items-center gap-1 shrink-0" title="Intensity scale">
        <span class="w-2.5 h-2.5 rounded-[4px] heat-level-0" />
        <span class="w-2.5 h-2.5 rounded-[4px] heat-level-1" />
        <span class="w-2.5 h-2.5 rounded-[4px] heat-level-2" />
        <span class="w-2.5 h-2.5 rounded-[4px] heat-level-3" />
        <span class="w-2.5 h-2.5 rounded-[4px] heat-level-4" />
      </div>
    </div>
  </div>
</template>
