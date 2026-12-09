<script setup>
import { ref, computed, watch } from "vue";
import { Icon } from "@iconify/vue";
import { DOMAIN_META } from "@/constants/domains";
import {
  getNowIST,
  isLeapYear,
  formatDuration,
  formatArchivalDate,
} from "@/utils/datetime";

const props = defineProps({
  open: {
    type: Boolean,
    default: false,
  },
  domain: {
    type: String,
    default: "sleep",
  },
  initialYear: {
    type: Number,
    default: () => getNowIST().year,
  },
  statsByYear: {
    type: Object,
    required: true,
  },
});

const emit = defineEmits(["close", "request-year"]);

const selectedYear = ref(props.initialYear);
const hoveredCell = ref(null);

const domainMeta = computed(
  () => DOMAIN_META[props.domain] || DOMAIN_META.sleep,
);

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) {
      selectedYear.value = props.initialYear || getNowIST().year;
      emit("request-year", selectedYear.value);
    }
  },
);

watch(selectedYear, (yr) => {
  hoveredCell.value = null;
  emit("request-year", yr);
});

function getIntensityClass(minutes) {
  if (!minutes || minutes <= 0) return "heat-level-0";
  const [, t1, t2, t3] = domainMeta.value.tableThresholds || [1, 240, 360, 450];
  if (minutes < t1) return "heat-level-1";
  if (minutes < t2) return "heat-level-2";
  if (minutes < t3) return "heat-level-3";
  return "heat-level-4";
}

// Build GitHub-style 53-week x 7-day column matrix for `selectedYear`
const yearData = computed(() => {
  const year = selectedYear.value;
  const totalDays = isLeapYear(year) ? 366 : 365;
  const rawStats = props.statsByYear[year] || [];

  // Jan 1 day-of-week (0 = Sunday .. 6 = Saturday)
  const jan1 = new Date(Date.UTC(year, 0, 1));
  const startDow = jan1.getUTCDay();

  const weeks = [];
  const monthHeaders = [];
  let currentWeek = new Array(7).fill(null);
  let lastMonthSeen = -1;

  for (let dayOfYear = 1; dayOfYear <= totalDays; dayOfYear++) {
    const dateObj = new Date(Date.UTC(year, 0, dayOfYear));
    const month = dateObj.getUTCMonth(); // 0..11
    const dayOfMonth = dateObj.getUTCDate();
    const dow = dateObj.getUTCDay(); // 0 (Sun) .. 6 (Sat)

    const dateStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(dayOfMonth).padStart(2, "0")}`;
    const minutes = rawStats[dayOfYear] || 0;

    if (month !== lastMonthSeen) {
      monthHeaders.push({
        monthIndex: month,
        label: new Intl.DateTimeFormat("en-US", {
          month: "short",
          timeZone: "UTC",
        }).format(dateObj),
        weekIndex: weeks.length,
      });
      lastMonthSeen = month;
    }

    currentWeek[dow] = {
      dayOfYear,
      dateStr,
      minutes,
      levelClass: getIntensityClass(minutes),
      weekdayName: new Intl.DateTimeFormat("en-US", {
        weekday: "short",
        timeZone: "UTC",
      }).format(dateObj),
    };

    if (dow === 6 || dayOfYear === totalDays) {
      weeks.push(currentWeek);
      currentWeek = new Array(7).fill(null);
    }
  }

  return { weeks, monthHeaders, startDow };
});

// Yearly Summary Telemetry
const yearSummary = computed(() => {
  const year = selectedYear.value;
  const rawStats = props.statsByYear[year] || [];
  let totalMinutes = 0;
  let activeDays = 0;
  let maxMinutes = 0;

  for (let i = 1; i < rawStats.length; i++) {
    const val = rawStats[i] || 0;
    if (val > 0) {
      totalMinutes += val;
      activeDays += 1;
      if (val > maxMinutes) maxMinutes = val;
    }
  }

  const avgMinutes = activeDays > 0 ? Math.round(totalMinutes / activeDays) : 0;

  return {
    totalFormatted: formatDuration(totalMinutes, "compact"),
    activeDays,
    avgFormatted: formatDuration(avgMinutes, "compact"),
    maxFormatted: formatDuration(maxMinutes, "compact"),
  };
});
</script>

<template>
  <Teleport to="body">
    <Transition
      enter-active-class="transition-opacity duration-150 ease-(--ease-snappy)"
      enter-from-class="opacity-0"
      leave-active-class="transition-opacity duration-120 ease-(--ease-snappy)"
      leave-to-class="opacity-0"
    >
      <div
        v-if="open"
        class="fixed inset-0 z-50 bg-black/25 backdrop-blur-[3px] flex items-center justify-center p-5 select-none"
        @mousedown.self="emit('close')"
      >
        <div class="w-full max-w-[920px] calm-modal p-7 sm:p-8">
          <!-- Modal Header: Title & Year Switcher -->
          <div
            class="pb-5 mb-5 border-b border-hairline/75 flex flex-wrap items-center justify-between gap-4"
          >
            <div>
              <span class="text-[12px] font-medium text-primary block mb-0.5">
                Annual overview
              </span>
              <h2
                class="text-[21px] leading-7 font-semibold tracking-[-0.025em] text-text-secondary"
              >
                {{ domainMeta.title }} · {{ selectedYear }}
              </h2>
            </div>

            <!-- Year Cycling Controls + Close Button -->
            <div class="flex items-center gap-2.5">
              <div
                class="inline-flex items-center h-9 p-1 rounded-full bg-surface-muted/80 border border-hairline"
              >
                <button
                  type="button"
                  @click="selectedYear -= 1"
                  class="w-7 h-7 rounded-full flex items-center justify-center text-text-primary hover:text-text-secondary hover:bg-surface transition-colors duration-120"
                  title="Previous year"
                >
                  <Icon
                    icon="solar:alt-arrow-left-linear"
                    class="w-3.5 h-3.5"
                  />
                </button>

                <span
                  class="px-3 font-mono tabular-nums text-[12.5px] font-medium text-text-secondary"
                >
                  {{ selectedYear }}
                </span>

                <button
                  type="button"
                  @click="selectedYear += 1"
                  class="w-7 h-7 rounded-full flex items-center justify-center text-text-primary hover:text-text-secondary hover:bg-surface transition-colors duration-120"
                  title="Next year"
                >
                  <Icon
                    icon="solar:alt-arrow-right-linear"
                    class="w-3.5 h-3.5"
                  />
                </button>
              </div>

              <button
                type="button"
                @click="emit('close')"
                class="w-8 h-8 rounded-full bg-surface-muted/75 hover:bg-surface-muted flex items-center justify-center text-text-primary hover:text-text-secondary transition-colors duration-120"
                aria-label="Close modal"
              >
                <Icon icon="solar:close-circle-linear" class="w-4 h-4" />
              </button>
            </div>
          </div>

          <!-- Yearly Aggregate Metrics Strip -->
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
            <div
              class="p-4 rounded-2xl bg-background/75 border border-hairline/80"
            >
              <span class="block text-[12px] font-medium text-text-primary/75">
                Total time
              </span>
              <span
                class="text-[18px] font-semibold tabular-nums text-text-secondary mt-1 block"
              >
                {{ yearSummary.totalFormatted }}
              </span>
            </div>

            <div
              class="p-4 rounded-2xl bg-background/75 border border-hairline/80"
            >
              <span class="block text-[12px] font-medium text-text-primary/75">
                Logged days
              </span>
              <span
                class="text-[18px] font-semibold tabular-nums text-text-secondary mt-1 block"
              >
                {{ yearSummary.activeDays }} days
              </span>
            </div>

            <div
              class="p-4 rounded-2xl bg-background/75 border border-hairline/80"
            >
              <span class="block text-[12px] font-medium text-text-primary/75">
                Daily average
              </span>
              <span
                class="text-[18px] font-semibold tabular-nums text-text-secondary mt-1 block"
              >
                {{ yearSummary.avgFormatted }}
              </span>
            </div>

            <div
              class="p-4 rounded-2xl bg-background/75 border border-hairline/80"
            >
              <span class="block text-[12px] font-medium text-text-primary/75">
                Peak day
              </span>
              <span
                class="text-[18px] font-semibold tabular-nums text-primary mt-1 block"
              >
                {{ yearSummary.maxFormatted }}
              </span>
            </div>
          </div>

          <!-- GitHub-Style Full Year Contribution Grid -->
          <div
            class="p-5 rounded-2xl bg-background/60 border border-hairline/80 overflow-x-auto"
          >
            <div class="min-w-[760px]">
              <!-- Month Labels Row (Jan .. Dec aligned to week columns) -->
              <div class="flex pl-9 mb-2 relative h-4">
                <span
                  v-for="m in yearData.monthHeaders"
                  :key="m.monthIndex"
                  class="absolute text-[11px] font-medium text-text-primary/75"
                  :style="{ left: `${36 + m.weekIndex * 14}px` }"
                >
                  {{ m.label }}
                </span>
              </div>

              <!-- Weekday Labels (Mon, Wed, Fri) + 53 Week Columns -->
              <div
                class="flex items-start gap-2"
                @mouseleave="hoveredCell = null"
              >
                <!-- Left Weekday Axis -->
                <div
                  class="w-7 grid grid-rows-7 gap-[3px] text-[10px] font-medium text-text-primary/65 pr-1"
                >
                  <span class="h-[11px] leading-[11px] opacity-0">Sun</span>
                  <span class="h-[11px] leading-[11px]">Mon</span>
                  <span class="h-[11px] leading-[11px] opacity-0">Tue</span>
                  <span class="h-[11px] leading-[11px]">Wed</span>
                  <span class="h-[11px] leading-[11px] opacity-0">Thu</span>
                  <span class="h-[11px] leading-[11px]">Fri</span>
                  <span class="h-[11px] leading-[11px] opacity-0">Sat</span>
                </div>

                <!-- 53 Columns x 7 Rows Matrix -->
                <div class="flex gap-[3px]">
                  <div
                    v-for="(week, wIdx) in yearData.weeks"
                    :key="wIdx"
                    class="grid grid-rows-7 gap-[3px]"
                  >
                    <template v-for="(cell, dIdx) in week" :key="dIdx">
                      <div
                        v-if="!cell"
                        class="w-[11px] h-[11px] rounded-[3px] opacity-0 pointer-events-none"
                      />
                      <div
                        v-else
                        @mouseenter="hoveredCell = cell"
                        class="w-[11px] h-[11px] rounded-[3px] transition-colors duration-100 hover:ring-1 hover:ring-text-secondary/70 hover:z-10 clickable"
                        :class="cell.levelClass"
                      />
                    </template>
                  </div>
                </div>
              </div>

              <!-- Bottom Footer inside Grid Box -->
              <div
                class="mt-4 pt-3 border-t border-hairline/70 flex items-center justify-between text-[12px]"
              >
                <div class="text-text-primary/85">
                  <template v-if="hoveredCell">
                    <span class="font-medium text-text-secondary">
                      {{ hoveredCell.weekdayName }},
                      {{ formatArchivalDate(hoveredCell.dateStr) }}
                    </span>
                    <span class="mx-2 text-text-primary/40">·</span>
                    <span
                      :class="
                        hoveredCell.minutes > 0
                          ? 'font-medium text-primary'
                          : 'text-text-primary/65'
                      "
                    >
                      {{
                        hoveredCell.minutes > 0
                          ? `${formatDuration(hoveredCell.minutes, "compact")} ${domainMeta.unitLabel}`
                          : "No activity recorded"
                      }}
                    </span>
                  </template>
                  <template v-else>
                    <span class="text-text-primary/65">
                      Hover over any day to inspect session volume
                    </span>
                  </template>
                </div>

                <!-- Legend -->
                <div
                  class="flex items-center gap-1.5 text-[11px] text-text-primary/70"
                >
                  <span>Less</span>
                  <span
                    class="w-[11px] h-[11px] rounded-[3px] heat-level-0"
                  />
                  <span
                    class="w-[11px] h-[11px] rounded-[3px] heat-level-1"
                  />
                  <span
                    class="w-[11px] h-[11px] rounded-[3px] heat-level-2"
                  />
                  <span
                    class="w-[11px] h-[11px] rounded-[3px] heat-level-3"
                  />
                  <span
                    class="w-[11px] h-[11px] rounded-[3px] heat-level-4"
                  />
                  <span>More</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
