<script setup>
import { ref, computed } from "vue";
import { Icon } from "@iconify/vue";
import { DOMAIN_META } from "@/constants/domains";
import { useActiveSessionStore } from "@/stores/useActiveSessionStore";
import { useSleepStore } from "@/stores/useSleepStore";
import { useCodingStore } from "@/stores/useCodingStore";
import { useMovementStore } from "@/stores/useMovementStore";
import {
  getNowIST,
  toISODateOnly,
  minutesToTimeStr,
  timeStrToMinutes,
} from "@/utils/datetime";

const props = defineProps({
  domain: {
    type: String,
    required: true, // 'sleep' | 'coding' | 'movement'
  },
});

const activeStore = useActiveSessionStore();
const sleepStore = useSleepStore();
const codingStore = useCodingStore();
const movementStore = useMovementStore();

const codingType = ref("work");
const movementMode = ref("walk");
const useCustomStart = ref(false);
const customDate = ref(getNowIST().inputDate);
const customTime = ref(minutesToTimeStr(getNowIST().minutes));
const isBusy = ref(false);
const confirmDiscard = ref(false);

const meta = computed(() => DOMAIN_META[props.domain] || DOMAIN_META.sleep);
const isThisDomainActive = computed(
  () => activeStore.activeType === props.domain,
);
const isOtherDomainActive = computed(
  () => activeStore.hasActiveSession && activeStore.activeType !== props.domain,
);

async function handleStart() {
  if (isBusy.value || activeStore.hasActiveSession) return;
  isBusy.value = true;
  try {
    const timePayload = useCustomStart.value
      ? {
          fromDate: toISODateOnly(customDate.value),
          fromMinutes: timeStrToMinutes(customTime.value),
        }
      : {};

    if (props.domain === "sleep") {
      await sleepStore.startSession(useCustomStart.value ? timePayload : null);
    } else if (props.domain === "coding") {
      await codingStore.startSession({
        ...timePayload,
        type: codingType.value,
      });
    } else if (props.domain === "movement") {
      await movementStore.startSession({
        ...timePayload,
        mode: movementMode.value,
      });
    }
    useCustomStart.value = false;
  } finally {
    isBusy.value = false;
  }
}

async function handleDiscard() {
  if (!isThisDomainActive.value) return;
  if (!confirmDiscard.value) {
    confirmDiscard.value = true;
    setTimeout(() => (confirmDiscard.value = false), 3000);
    return;
  }

  isBusy.value = true;
  try {
    const id = activeStore.activeSession?.id;
    if (props.domain === "sleep" && id) await sleepStore.deleteSession(id);
    else if (props.domain === "coding" && id)
      await codingStore.deleteSession(id);
    else if (props.domain === "movement" && id)
      await movementStore.deleteSession(id);
  } finally {
    confirmDiscard.value = false;
    isBusy.value = false;
  }
}
</script>

<template>
  <div class="flex-1 flex flex-col justify-between gap-5">
    <!-- Compact Cover Artwork Header -->
    <div class="calm-card overflow-hidden">
      <div class="h-36 w-full overflow-hidden">
        <img
          :src="meta.coverUrl"
          :alt="meta.coverAlt"
          class="w-full h-full object-cover"
        />
      </div>
      <div class="px-5 py-4 flex items-center justify-between">
        <div>
          <span class="text-[12px] font-medium text-primary">
            Mobile deck
          </span>
          <h1
            class="text-[19px] leading-[24px] font-semibold text-text-secondary mt-0.5"
          >
            {{ meta.title }}
          </h1>
        </div>
        <div
          class="w-10 h-10 rounded-full bg-surface-muted flex items-center justify-center text-text-secondary"
        >
          <Icon :icon="meta.icon" class="w-5 h-5" />
        </div>
      </div>
    </div>

    <!-- STATE A: THIS DOMAIN IS ACTIVE -->
    <div v-if="isThisDomainActive" class="calm-card p-5 space-y-4">
      <div
        class="text-center py-4 px-4 rounded-2xl bg-background/80 border border-hairline/80"
      >
        <span
          class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-primary/10 text-primary text-[11.5px] font-medium"
        >
          <span class="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
          <span>Recording live</span>
        </span>
        <div
          class="font-mono tabular-nums text-[34px] font-semibold leading-tight text-primary mt-2"
        >
          {{ activeStore.liveStopwatch }}
        </div>
        <div class="text-[12px] text-text-primary/75 mt-1">
          {{ activeStore.formattedStartSummary }}
        </div>
      </div>

      <button
        type="button"
        :disabled="isBusy"
        @click="activeStore.openCompletionModal()"
        class="w-full h-12 rounded-full bg-primary text-surface text-[13.5px] font-medium flex items-center justify-center gap-2 shadow-(--shadow-studio-sm) hover:opacity-90 transition-opacity"
      >
        <Icon icon="solar:stop-linear" class="w-4 h-4" />
        <span>Stop &amp; complete</span>
      </button>

      <button
        type="button"
        :disabled="isBusy"
        @click="handleDiscard"
        class="w-full h-10 rounded-full border text-[12.5px] font-medium flex items-center justify-center gap-1.5"
        :class="
          confirmDiscard
            ? 'bg-primary text-surface border-primary'
            : 'bg-background/70 border-hairline text-primary'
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
        <span>{{
          confirmDiscard ? "Tap again to abort" : "Discard session"
        }}</span>
      </button>
    </div>

    <!-- STATE B: ANOTHER DOMAIN IS ACTIVE -->
    <div v-else-if="isOtherDomainActive" class="calm-card p-6 text-center space-y-3">
      <p
        class="inline-flex items-center px-3 py-1 rounded-full bg-primary/10 text-primary text-[12px] font-medium capitalize"
      >
        {{ activeStore.activeType }} session active
      </p>
      <p class="text-[13.5px] text-text-primary/80">
        Complete or discard your active {{ activeStore.activeType }} session
        before starting {{ domain }}.
      </p>
      <RouterLink
        to="/mobile/overview"
        class="inline-flex items-center justify-center h-10 px-5 rounded-full bg-text-secondary text-surface text-[13px] font-medium"
      >
        Manage active session
      </RouterLink>
    </div>

    <!-- STATE C: IDLE & READY TO START -->
    <div v-else class="calm-card p-5 space-y-4">
      <!-- Domain-Specific Mode/Track Picker -->
      <div v-if="domain === 'coding'" class="grid grid-cols-2 gap-2">
        <button
          v-for="t in ['work', 'personal']"
          :key="t"
          type="button"
          @click="codingType = t"
          class="h-10 rounded-full text-[13px] font-medium capitalize transition-colors"
          :class="
            codingType === t
              ? 'bg-text-secondary text-surface shadow-(--shadow-studio-sm)'
              : 'bg-surface-muted/75 text-text-primary'
          "
        >
          {{ t }}
        </button>
      </div>

      <div v-if="domain === 'movement'" class="grid grid-cols-3 gap-2">
        <button
          v-for="m in ['walk', 'run', 'mixed']"
          :key="m"
          type="button"
          @click="movementMode = m"
          class="h-10 rounded-full text-[13px] font-medium capitalize transition-colors"
          :class="
            movementMode === m
              ? 'bg-text-secondary text-surface shadow-(--shadow-studio-sm)'
              : 'bg-surface-muted/75 text-text-primary'
          "
        >
          {{ m }}
        </button>
      </div>

      <!-- Optional Backdate Start Toggle -->
      <div class="space-y-2.5">
        <button
          type="button"
          @click="useCustomStart = !useCustomStart"
          class="w-full h-10 px-3.5 rounded-xl border border-hairline bg-background/70 flex items-center justify-between text-[12.5px] font-medium text-text-primary"
        >
          <span class="flex items-center gap-2">
            <Icon icon="solar:clock-circle-linear" class="w-4 h-4" />
            <span>Backdate start time</span>
          </span>
          <span
            class="px-2 py-0.5 rounded-full text-[11px] font-medium"
            :class="
              useCustomStart
                ? 'bg-primary/12 text-primary'
                : 'bg-surface-muted text-text-primary/70'
            "
          >
            {{ useCustomStart ? "Custom" : "Now" }}
          </span>
        </button>

        <div v-if="useCustomStart" class="grid grid-cols-2 gap-2">
          <input
            v-model="customDate"
            type="date"
            class="h-10 px-3 rounded-xl bg-background border border-hairline font-mono text-[12px] text-text-secondary"
          />
          <input
            v-model="customTime"
            type="time"
            class="h-10 px-3 rounded-xl bg-background border border-hairline font-mono text-[12px] text-text-secondary"
          />
        </div>
      </div>

      <button
        type="button"
        :disabled="isBusy"
        @click="handleStart"
        class="w-full h-12 rounded-full bg-text-secondary text-surface text-[13.5px] font-medium capitalize flex items-center justify-center gap-2 shadow-(--shadow-studio-sm) hover:opacity-90 transition-opacity disabled:opacity-50"
      >
        <Icon icon="solar:play-linear" class="w-4 h-4" />
        <span>Start {{ domain }}</span>
      </button>
    </div>
  </div>
</template>
