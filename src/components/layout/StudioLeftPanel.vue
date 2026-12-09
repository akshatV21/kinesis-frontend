<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from "vue";
import { Icon } from "@iconify/vue";
import { DOMAIN_META } from "@/constants/domains";
import { useActiveSessionStore } from "@/stores/useActiveSessionStore";
import { useSleepStore } from "@/stores/useSleepStore";
import DomainMonthMatrix from "@/components/telemetry/DomainMonthMatrix.vue";
import DomainYearHeatmapModal from "@/components/modals/DomainYearHeatmapModal.vue";
import {
  getNowIST,
  toISODateOnly,
  minutesToTimeStr,
  timeStrToMinutes,
  formatDuration,
} from "@/utils/datetime";
import { useCodingStore } from "@/stores/useCodingStore";
import { useCommandPaletteStore } from "@/stores/useCommandPaletteStore";
import { useMovementStore } from "@/stores/useMovementStore";

const props = defineProps({
  pageDomain: {
    type: String,
    default: "sleep",
  },
});

const activeStore = useActiveSessionStore();
const sleepStore = useSleepStore();
const codingStore = useCodingStore();
const movementStore = useMovementStore();
const paletteStore = useCommandPaletteStore();

const pageMeta = computed(
  () => DOMAIN_META[props.pageDomain] || DOMAIN_META.sleep,
);
const activeDomainKey = computed(
  () => activeStore.activeType || props.pageDomain,
);
const widgetMeta = computed(
  () => DOMAIN_META[activeDomainKey.value] || DOMAIN_META.sleep,
);

// Floating Start Popover State (Backdate + Coding Type)
const showCustomStart = ref(false);
const customFromDate = ref(getNowIST().inputDate);
const customFromTime = ref(minutesToTimeStr(getNowIST().minutes));
const hasCustomTimestamp = ref(false);
const selectedCodingType = ref("work"); // 'work' | 'personal'
const selectedMovementMode = ref("walk"); // "walk" | "run" | "mixed"
const popoverWrapRef = ref(null);

// Full-Year Heatmap Modal State
const showYearModal = ref(false);
const modalInitialYear = ref(getNowIST().year);

const confirmDiscard = ref(false);
const isActionBusy = ref(false);

const domainStatsByYear = computed(() => {
  if (props.pageDomain === "sleep") return sleepStore.tablesByYear;
  if (props.pageDomain === "coding") return codingStore.tablesByYear;
  if (props.pageDomain === "movement") return movementStore.minutesTablesByYear;
  return {};
});

const progressPercent = computed(() => {
  if (!activeStore.hasActiveSession) return 0;
  const target = widgetMeta.value.targetMinutes || 480;
  return Math.min(100, Math.round((activeStore.elapsedMinutes / target) * 100));
});

const rightTimestampLabel = computed(() => {
  if (!activeStore.hasActiveSession) {
    return `Target ${formatDuration(widgetMeta.value.targetMinutes, "clock")}`;
  }
  const target = widgetMeta.value.targetMinutes || 480;
  const diff = target - activeStore.elapsedMinutes;
  return diff >= 0
    ? `-${formatDuration(diff, "clock")}`
    : `+${formatDuration(Math.abs(diff), "clock")}`;
});

function handleRequestYear(year) {
  if (props.pageDomain === "sleep") sleepStore.fetchTable(year);
  if (props.pageDomain === "coding") codingStore.fetchTable(year);
  if (props.pageDomain === "movement") movementStore.fetchTable(year);
}

function handleExpandYear(year) {
  modalInitialYear.value = year;
  showYearModal.value = true;
}

function toggleCustomStartPopover() {
  if (activeStore.hasActiveSession) return;
  showCustomStart.value = !showCustomStart.value;
  if (showCustomStart.value && !hasCustomTimestamp.value) {
    const now = getNowIST();
    customFromDate.value = now.inputDate;
    customFromTime.value = minutesToTimeStr(now.minutes);
  }
}

function applyCustomTimestamp() {
  hasCustomTimestamp.value = true;
  showCustomStart.value = false;
}

function resetCustomTimestamp() {
  hasCustomTimestamp.value = false;
  showCustomStart.value = false;
}

async function handleStartSession() {
  if (isActionBusy.value || activeStore.hasActiveSession) return;
  isActionBusy.value = true;

  try {
    const customTimePayload =
      hasCustomTimestamp.value || showCustomStart.value
        ? {
            fromDate: toISODateOnly(customFromDate.value),
            fromMinutes: timeStrToMinutes(customFromTime.value),
          }
        : {};

    if (props.pageDomain === "sleep") {
      await sleepStore.startSession(
        Object.keys(customTimePayload).length ? customTimePayload : null,
      );
    } else if (props.pageDomain === "coding") {
      await codingStore.startSession({
        ...customTimePayload,
        type: selectedCodingType.value,
      });
    } else if (props.pageDomain === "movement") {
      await movementStore.startSession({
        ...customTimePayload,
        mode: selectedMovementMode.value,
      });
    }

    showCustomStart.value = false;
    hasCustomTimestamp.value = false;
  } catch (err) {
    console.error("Failed to start session:", err);
  } finally {
    isActionBusy.value = false;
  }
}

async function handleDiscardActive() {
  if (!activeStore.hasActiveSession) return;
  if (!confirmDiscard.value) {
    confirmDiscard.value = true;
    setTimeout(() => {
      confirmDiscard.value = false;
    }, 3000);
    return;
  }

  isActionBusy.value = true;
  try {
    if (activeStore.activeType === "sleep" && activeStore.activeSession?.id) {
      await sleepStore.deleteSession(activeStore.activeSession.id);
    } else if (
      activeStore.activeType === "coding" &&
      activeStore.activeSession?.id
    ) {
      await codingStore.deleteSession(activeStore.activeSession.id);
    } else if (
      activeStore.activeType === "movement" &&
      activeStore.activeSession?.id
    ) {
      await movementStore.deleteSession(activeStore.activeSession.id);
    } else {
      activeStore.clearActive();
    }
  } finally {
    confirmDiscard.value = false;
    isActionBusy.value = false;
  }
}

async function handleSyncState() {
  if (isActionBusy.value) return;
  isActionBusy.value = true;
  try {
    await Promise.all([
      sleepStore.fetchCurrent(),
      codingStore.fetchCurrent(),
      movementStore.fetchCurrent(),
    ]);
  } finally {
    isActionBusy.value = false;
  }
}

function handleClickOutsidePopover(e) {
  if (
    showCustomStart.value &&
    popoverWrapRef.value &&
    !popoverWrapRef.value.contains(e.target)
  ) {
    showCustomStart.value = false;
  }
}

onMounted(() =>
  document.addEventListener("mousedown", handleClickOutsidePopover),
);
onBeforeUnmount(() =>
  document.removeEventListener("mousedown", handleClickOutsidePopover),
);
</script>

<template>
  <aside
    class="w-full lg:w-[360px] xl:w-[390px] shrink-0 border-b lg:border-b-0 lg:border-r border-hairline/80 p-4 lg:p-5 flex flex-col justify-between gap-4 lg:sticky lg:top-20 lg:h-[calc(100vh-5rem)] lg:overflow-hidden"
  >
    <!-- 1. TOP ZONE: Fluid 1:1 Editorial Cover Artwork -->
    <div class="w-full flex-1 min-h-[120px] max-h-[260px]">
      <div
        class="relative w-full h-full rounded-[20px] bg-surface border border-hairline shadow-(--shadow-studio) overflow-hidden"
      >
        <img
          :src="pageMeta.coverUrl"
          :alt="pageMeta.coverAlt"
          class="w-full h-full object-cover"
        />
      </div>
    </div>

    <!-- 2. BOTTOM GROUP: Domain Month Matrix + Session Deck -->
    <div class="w-full shrink-0 flex flex-col gap-3">
      <div class="w-full shrink-0">
        <DomainMonthMatrix
          :domain="pageDomain"
          :stats-by-year="domainStatsByYear"
          @request-year="handleRequestYear"
          @expand="handleExpandYear"
        />
      </div>

      <!-- Calm Elevated Session Deck -->
      <div ref="popoverWrapRef" class="relative w-full shrink-0">
      <!-- Floating Absolute Backdate & Config Popover -->
      <Transition
        enter-active-class="transition-all duration-150 ease-(--ease-snappy)"
        enter-from-class="opacity-0 translate-y-1.5"
        leave-active-class="transition-all duration-100 ease-(--ease-snappy)"
        leave-to-class="opacity-0 translate-y-1.5"
      >
        <div
          v-if="showCustomStart && !activeStore.hasActiveSession"
          class="absolute bottom-full left-0 right-0 mb-3 z-30 rounded-[20px] bg-surface border border-hairline shadow-(--shadow-studio) p-4 space-y-3"
        >
          <div class="flex items-center justify-between">
            <span class="text-[12.5px] font-semibold text-text-secondary">
              {{
                pageDomain === "coding"
                  ? "Session settings"
                  : "Backdate start"
              }}
            </span>
            <div class="flex items-center gap-2">
              <button
                v-if="hasCustomTimestamp"
                type="button"
                @click="resetCustomTimestamp"
                class="text-[12px] font-medium text-text-primary/70 hover:text-primary transition-colors duration-100"
              >
                Reset
              </button>
              <button
                type="button"
                @click="showCustomStart = false"
                class="w-6 h-6 rounded-full flex items-center justify-center text-text-primary/60 hover:text-text-secondary hover:bg-surface-muted/80 transition-colors duration-100"
              >
                <Icon icon="solar:close-circle-linear" class="w-4 h-4" />
              </button>
            </div>
          </div>

          <!-- Coding Track Selector inside Floating Popover -->
          <div v-if="pageDomain === 'coding'" class="grid grid-cols-2 gap-2">
            <button
              type="button"
              @click="selectedCodingType = 'work'"
              class="h-8 px-3 rounded-full border text-[12px] font-medium transition-colors duration-150"
              :class="
                selectedCodingType === 'work'
                  ? 'bg-text-secondary text-surface border-text-secondary'
                  : 'bg-surface-muted/70 text-text-primary border-transparent hover:text-text-secondary'
              "
            >
              Work
            </button>
            <button
              type="button"
              @click="selectedCodingType = 'personal'"
              class="h-8 px-3 rounded-full border text-[12px] font-medium transition-colors duration-150"
              :class="
                selectedCodingType === 'personal'
                  ? 'bg-text-secondary text-surface border-text-secondary'
                  : 'bg-surface-muted/70 text-text-primary border-transparent hover:text-text-secondary'
              "
            >
              Personal
            </button>
          </div>

          <div
            v-if="pageDomain === 'movement'"
            class="grid grid-cols-3 gap-2"
          >
            <button
              type="button"
              @click="selectedMovementMode = 'walk'"
              class="h-8 px-3 rounded-full border text-[12px] font-medium transition-colors duration-150"
              :class="
                selectedMovementMode === 'walk'
                  ? 'bg-text-secondary text-surface border-text-secondary'
                  : 'bg-surface-muted/70 text-text-primary border-transparent hover:text-text-secondary'
              "
            >
              Walk
            </button>
            <button
              type="button"
              @click="selectedMovementMode = 'run'"
              class="h-8 px-3 rounded-full border text-[12px] font-medium transition-colors duration-150"
              :class="
                selectedMovementMode === 'run'
                  ? 'bg-text-secondary text-surface border-text-secondary'
                  : 'bg-surface-muted/70 text-text-primary border-transparent hover:text-text-secondary'
              "
            >
              Run
            </button>
            <button
              type="button"
              @click="selectedMovementMode = 'mixed'"
              class="h-8 px-3 rounded-full border text-[12px] font-medium transition-colors duration-150"
              :class="
                selectedMovementMode === 'mixed'
                  ? 'bg-text-secondary text-surface border-text-secondary'
                  : 'bg-surface-muted/70 text-text-primary border-transparent hover:text-text-secondary'
              "
            >
              Mixed
            </button>
          </div>

          <div class="grid grid-cols-2 gap-2">
            <input
              v-model="customFromDate"
              type="date"
              @change="hasCustomTimestamp = true"
              class="h-9 px-3 rounded-xl bg-background/70 border border-hairline font-mono text-[12px] text-text-secondary focus:outline-none focus:border-text-secondary/50"
            />
            <input
              v-model="customFromTime"
              type="time"
              @change="hasCustomTimestamp = true"
              class="h-9 px-3 rounded-xl bg-background/70 border border-hairline font-mono text-[12px] text-text-secondary focus:outline-none focus:border-text-secondary/50"
            />
          </div>

          <div class="flex items-center justify-between pt-0.5">
            <span class="text-[11.5px] text-text-primary/70">
              Starts at {{ customFromTime }} IST
            </span>
            <button
              type="button"
              @click="applyCustomTimestamp"
              class="h-7 px-3.5 rounded-full bg-text-secondary text-surface text-[12px] font-medium hover:opacity-90 transition-opacity duration-150"
            >
              Confirm
            </button>
          </div>
        </div>
      </Transition>

      <div class="calm-card p-4">
        <!-- Horizon 1: Title/Subtitle (Left) + Live Stopwatch & Delta (Right) -->
        <div class="flex items-baseline justify-between gap-3">
          <div class="min-w-0">
            <h2
              class="text-[15.5px] leading-[21px] font-semibold tracking-[-0.02em] text-text-secondary truncate"
            >
              {{
                activeStore.hasActiveSession
                  ? widgetMeta.activeTitle
                  : widgetMeta.IdleTitle
              }}
            </h2>
            <p
              class="text-[12px] leading-[17px] text-text-primary/85 truncate mt-0.5"
            >
              <template v-if="activeStore.hasActiveSession">
                {{ activeStore.formattedStartSummary }}
              </template>
              <template v-else-if="hasCustomTimestamp">
                Queued {{ customFromTime }} IST ·
                {{
                  pageDomain === "coding"
                    ? selectedCodingType
                    : customFromDate
                }}
              </template>
              <template v-else-if="pageDomain === 'coding'">
                <span>Track: </span>
                <button
                  type="button"
                  @click="
                    selectedCodingType =
                      selectedCodingType === 'work' ? 'personal' : 'work'
                  "
                  class="font-medium capitalize text-primary hover:underline focus:outline-none"
                  title="Click to toggle Work / Personal track"
                >
                  {{ selectedCodingType }}
                </button>
                <span> · Click to switch</span>
              </template>
              <template v-else-if="pageDomain === 'movement'">
                <span>Mode: </span>
                <button
                  type="button"
                  @click="
                    selectedMovementMode =
                      selectedMovementMode === 'walk'
                        ? 'run'
                        : selectedMovementMode === 'run'
                          ? 'mixed'
                          : 'walk'
                  "
                  class="font-medium capitalize text-primary hover:underline focus:outline-none"
                  title="Click to cycle Walk / Run / Mixed"
                >
                  {{ selectedMovementMode }}
                </button>
                <span> · Click to switch</span>
              </template>
              <template v-else>
                {{ widgetMeta.subtitle }}
              </template>
            </p>
          </div>

          <div class="text-right shrink-0">
            <div
              class="font-mono tabular-nums text-[13.5px] font-medium leading-[19px]"
              :class="
                activeStore.hasActiveSession
                  ? 'text-primary'
                  : 'text-text-secondary'
              "
            >
              {{
                activeStore.hasActiveSession
                  ? activeStore.liveStopwatch
                  : `${minutesToTimeStr(activeStore.nowIST.minutes)} IST`
              }}
            </div>
            <div class="text-[11px] font-sans text-text-primary/65">
              {{ rightTimestampLabel }}
            </div>
          </div>
        </div>

        <!-- Horizon 2: Rounded Progress Line -->
        <div
          class="my-2.5 h-1.5 w-full rounded-full bg-surface-muted overflow-hidden"
        >
          <div
            class="h-full rounded-full bg-primary transition-all duration-300 ease-(--ease-snappy)"
            :style="{
              width: activeStore.hasActiveSession
                ? `${Math.max(4, progressPercent)}%`
                : '0%',
            }"
          />
        </div>

        <!-- Horizon 3: Pill Transport Controls Row -->
        <div class="flex items-center justify-between">
          <!-- Left Auxiliary Icon: Backdate/Config (Idle) or Discard (Active) -->
          <button
            v-if="!activeStore.hasActiveSession"
            type="button"
            @click="toggleCustomStartPopover"
            class="w-8 h-8 rounded-full border flex items-center justify-center transition-all duration-150 ease-(--ease-snappy)"
            :class="[
              showCustomStart || hasCustomTimestamp
                ? 'bg-primary/10 border-primary/35 text-primary'
                : 'border-hairline bg-background/60 text-text-primary/80 hover:text-text-secondary hover:bg-surface-muted/80',
            ]"
            title="Adjust start date & time"
          >
            <Icon icon="solar:clock-circle-linear" class="w-4 h-4" />
          </button>

          <button
            v-else
            type="button"
            :disabled="isActionBusy"
            @click="handleDiscardActive"
            class="w-8 h-8 rounded-full border flex items-center justify-center transition-all duration-150 ease-(--ease-snappy)"
            :class="[
              confirmDiscard
                ? 'bg-primary text-surface border-primary shadow-(--shadow-studio-sm)'
                : 'border-hairline bg-background/60 text-text-primary/80 hover:text-primary hover:bg-surface-muted/80',
            ]"
            :title="
              confirmDiscard
                ? 'Click again to confirm discard'
                : 'Discard active session'
            "
          >
            <Icon
              :icon="
                confirmDiscard
                  ? 'solar:danger-triangle-linear'
                  : 'solar:trash-bin-minimalistic-linear'
              "
              class="w-4 h-4"
            />
          </button>

          <!-- Center Primary Action -->
          <button
            v-if="!activeStore.hasActiveSession"
            type="button"
            :disabled="isActionBusy"
            @click="handleStartSession"
            class="h-8 px-5 rounded-full bg-text-secondary text-surface shadow-(--shadow-studio-sm) inline-flex items-center gap-2 text-[13px] font-medium hover:opacity-90 transition-all duration-150 ease-(--ease-snappy)"
          >
            <Icon
              icon="solar:play-linear"
              class="w-3.5 h-3.5 translate-x-[0.5px]"
            />
            <span>Start</span>
          </button>

          <button
            v-else
            type="button"
            :disabled="isActionBusy"
            @click="activeStore.openCompletionModal()"
            class="h-8 px-5 rounded-full bg-primary text-surface shadow-(--shadow-studio-sm) inline-flex items-center gap-2 text-[13px] font-medium hover:opacity-90 transition-all duration-150 ease-(--ease-snappy)"
          >
            <Icon icon="solar:stop-linear" class="w-3.5 h-3.5" />
            <span>Complete</span>
          </button>

          <!-- Right Auxiliary Icons: Live Notes (when Coding active) + Sync -->
          <div class="flex items-center gap-1.5">
            <button
              v-if="activeStore.activeType === 'coding'"
              type="button"
              @click="paletteStore.openCodingNotesModal()"
              class="w-8 h-8 rounded-full border border-hairline bg-background/60 text-text-primary/80 hover:text-primary hover:bg-surface-muted/80 flex items-center justify-center transition-all duration-150 ease-(--ease-snappy)"
              title="Open live session notes"
            >
              <Icon icon="solar:document-add-linear" class="w-4 h-4" />
            </button>

            <button
              type="button"
              :disabled="isActionBusy"
              @click="handleSyncState"
              class="w-8 h-8 rounded-full border border-hairline bg-background/60 text-text-primary/80 hover:text-text-secondary hover:bg-surface-muted/80 flex items-center justify-center transition-all duration-150 ease-(--ease-snappy)"
              title="Sync state"
            >
              <Icon icon="solar:refresh-linear" class="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
      </div>
    </div>

    <!-- Full-Year GitHub-Style Heatmap Modal -->
    <DomainYearHeatmapModal
      :open="showYearModal"
      :domain="pageDomain"
      :initial-year="modalInitialYear"
      :stats-by-year="domainStatsByYear"
      @request-year="handleRequestYear"
      @close="showYearModal = false"
    />
  </aside>
</template>
