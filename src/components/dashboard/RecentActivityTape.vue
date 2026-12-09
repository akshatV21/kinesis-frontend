<script setup>
import { ref, computed } from "vue";
import { useRouter } from "vue-router";
import { Icon } from "@iconify/vue";
import SegmentedControl from "@/components/ui/SegmentedControl.vue";
import {
  formatArchivalDate,
  minutesToTimeStr,
  calculateSessionDuration,
  formatDuration,
  formatDistance,
  formatSteps,
  formatPace,
  toInputDateStr,
} from "@/utils/datetime";

const props = defineProps({
  sleepSessions: { type: Array, default: () => [] },
  codingSessions: { type: Array, default: () => [] },
  movementSessions: { type: Array, default: () => [] },
});

const emit = defineEmits(["open-coding-notes"]);
const router = useRouter();

const filterDomain = ref("all");
const filterOptions = [
  { label: "All", value: "all" },
  { label: "Sleep", value: "sleep" },
  { label: "Coding", value: "coding" },
  { label: "Movement", value: "movement" },
];

const mergedStream = computed(() => {
  const items = [];

  const pushNormalized = (list, domain) => {
    list
      .filter((s) => s.status === "completed")
      .forEach((s) => {
        const endDateStr = toInputDateStr(s.toDate || s.fromDate);
        const sortKey = `${endDateStr}-${String(s.toMinutes ?? s.fromMinutes ?? 0).padStart(4, "0")}`;
        const duration = calculateSessionDuration(
          s.fromDate,
          s.fromMinutes,
          s.toDate,
          s.toMinutes,
        );

        items.push({
          uid: `${domain}-${s.id}`,
          domain,
          sortKey,
          duration,
          raw: s,
        });
      });
  };

  pushNormalized(props.sleepSessions, "sleep");
  pushNormalized(props.codingSessions, "coding");
  pushNormalized(props.movementSessions, "movement");

  items.sort((a, b) => b.sortKey.localeCompare(a.sortKey));

  const filtered =
    filterDomain.value === "all"
      ? items
      : items.filter((item) => item.domain === filterDomain.value);

  return filtered.slice(0, 10);
});

const domainStyles = {
  sleep: {
    label: "Sleep",
    icon: "solar:moon-sleep-linear",
    route: "/sleep",
    dot: "bg-accent-teal",
    pill: "border-accent-teal/25 text-accent-teal bg-accent-teal/10",
  },
  coding: {
    label: "Coding",
    icon: "solar:code-square-linear",
    route: "/coding",
    dot: "bg-primary",
    pill: "border-primary/25 text-primary bg-primary/10",
  },
  movement: {
    label: "Movement",
    icon: "solar:running-round-linear",
    route: "/movement",
    dot: "bg-tertiary",
    pill: "border-tertiary/25 text-tertiary bg-tertiary/10",
  },
};

function capitalize(str = "") {
  if (!str) return "";
  return str.charAt(0).toUpperCase() + str.slice(1).toLowerCase();
}

function getDetailSummary(entry) {
  const s = entry.raw;
  if (entry.domain === "sleep") {
    const cycle = s.schedule === "day" ? "Daytime" : "Night";
    return `${cycle} · Quality: ${capitalize(s.quality || "normal")}`;
  }
  if (entry.domain === "coding") {
    const snippet = (s.notes || "")
      .replace(/[#>*`~_\-\[\]]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    const track = capitalize(s.type || "work");
    return snippet ? `${track} · ${snippet}` : `${track} · No notes logged`;
  }
  if (entry.domain === "movement") {
    const parts = [capitalize(s.mode || "walk")];
    if (s.distance) parts.push(formatDistance(s.distance));
    const pace = formatPace(s.distance, entry.duration);
    if (pace) parts.push(pace);
    if (s.steps) parts.push(`${formatSteps(s.steps)} steps`);
    return parts.join(" · ");
  }
  return "";
}

function handleRowClick(entry) {
  const route = domainStyles[entry.domain]?.route;
  if (route) router.push(route);
}
</script>

<template>
  <div class="calm-card overflow-hidden select-none">
    <!-- Header -->
    <div
      class="px-6 py-5 border-b border-hairline/75 flex flex-wrap items-center justify-between gap-3"
    >
      <div>
        <h2
          class="text-[17px] leading-[22px] font-semibold tracking-[-0.02em] text-text-secondary"
        >
          Recent activity
        </h2>
        <p class="text-[12.5px] text-text-primary/75 mt-0.5">
          Latest completed sessions
        </p>
      </div>

      <SegmentedControl v-model="filterDomain" :options="filterOptions" />
    </div>

    <!-- Stream Rows -->
    <div v-if="mergedStream.length === 0" class="py-16 text-center">
      <p class="text-[14px] font-medium text-text-secondary">
        No recent activity yet
      </p>
      <p class="text-[12.5px] text-text-primary/70 mt-1">
        Start a session above or press Ctrl+K
      </p>
    </div>

    <div v-else class="divide-y divide-border-hairline/60">
      <div
        v-for="(entry, idx) in mergedStream"
        :key="entry.uid"
        @click="handleRowClick(entry)"
        class="group px-6 py-4 grid grid-cols-[28px_108px_175px_1fr_auto] items-center gap-4 hover:bg-surface-muted/45 transition-colors duration-120 clickable"
      >
        <!-- Index -->
        <span class="font-mono tabular-nums text-[12px] text-text-primary/50">
          {{ String(idx + 1).padStart(2, "0") }}
        </span>

        <!-- Domain Badge -->
        <div>
          <span
            class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11.5px] font-medium"
            :class="domainStyles[entry.domain].pill"
          >
            <span
              class="w-1.5 h-1.5 rounded-full"
              :class="domainStyles[entry.domain].dot"
            />
            <span>{{ domainStyles[entry.domain].label }}</span>
          </span>
        </div>

        <!-- Date & IST Window -->
        <div class="min-w-0">
          <div
            class="text-[13.5px] leading-[18px] font-medium text-text-secondary truncate"
          >
            {{ formatArchivalDate(entry.raw.toDate || entry.raw.fromDate) }}
          </div>
          <div
            class="font-mono tabular-nums text-[11.5px] text-text-primary/70 truncate mt-0.5"
          >
            {{ minutesToTimeStr(entry.raw.fromMinutes) }} →
            {{ minutesToTimeStr(entry.raw.toMinutes) }} IST
          </div>
        </div>

        <!-- Domain-Specific Context -->
        <div class="min-w-0 flex items-center gap-2">
          <span class="text-[13px] text-text-primary/90 truncate">
            {{ getDetailSummary(entry) }}
          </span>
        </div>

        <!-- Right: Quick Notes Button (Coding) + Duration -->
        <div class="flex items-center gap-3 shrink-0">
          <button
            v-if="entry.domain === 'coding'"
            type="button"
            @click.stop="emit('open-coding-notes', entry.raw)"
            class="h-7 px-3 rounded-full border border-hairline bg-surface text-text-secondary hover:bg-text-secondary hover:text-surface text-[11.5px] font-medium opacity-0 group-hover:opacity-100 transition-all duration-120"
            title="Open Markdown notes"
          >
            Notes
          </button>

          <span
            class="font-mono tabular-nums text-[13px] font-medium text-text-secondary w-16 text-right"
          >
            {{ formatDuration(entry.duration, "clock") }}
          </span>
        </div>
      </div>
    </div>
  </div>
</template>
