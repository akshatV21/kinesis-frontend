<script setup>
import { reactive, ref, computed, watch } from "vue";
import { Icon } from "@iconify/vue";
import { useActiveSessionStore } from "@/stores/useActiveSessionStore";
import { useSleepStore, SLEEP_QUALITIES } from "@/stores/useSleepStore";
import {
  getNowIST,
  minutesToTimeStr,
  timeStrToMinutes,
  validateSessionInterval,
  formatDuration,
  formatArchivalDate,
} from "@/utils/datetime";
import BaseButton from "@/components/ui/BaseButton.vue";

const activeStore = useActiveSessionStore();
const sleepStore = useSleepStore();

const isOpen = computed(() => activeStore.completionModalDomain === "sleep");
const activeSession = computed(() => activeStore.activeSession);

const form = reactive({
  toDate: "",
  toTimeStr: "",
  quality: "good",
  schedule: "night",
});

const submitState = ref("idle"); // 'idle' | 'submitting' | 'error'
const errorMessage = ref("");

// Whenever modal opens, prefill with current IST date & time
watch(isOpen, (open) => {
  if (open && activeSession.value) {
    const now = getNowIST();
    form.toDate = now.inputDate; // "YYYY-MM-DD" for <input type="date">
    form.toTimeStr = minutesToTimeStr(now.minutes, false);
    form.quality = "good";

    const startMins = activeSession.value.fromMinutes;
    form.schedule = startMins >= 360 && startMins < 1080 ? "day" : "night";

    submitState.value = "idle";
    errorMessage.value = "";
  }
});

const toMinutesComputed = computed(() => timeStrToMinutes(form.toTimeStr));

const intervalValidation = computed(() => {
  if (!activeSession.value)
    return { valid: false, durationMinutes: 0, error: "" };
  return validateSessionInterval(
    activeSession.value.fromDate,
    activeSession.value.fromMinutes,
    form.toDate,
    toMinutesComputed.value,
  );
});

const qualityLabels = {
  horrible: { label: "Horrible", index: "01" },
  bad: { label: "Bad", index: "02" },
  fine: { label: "Fine", index: "03" },
  good: { label: "Good", index: "04" },
  great: { label: "Great", index: "05" },
};

async function handleConfirm() {
  if (!intervalValidation.value.valid) {
    submitState.value = "error";
    errorMessage.value = intervalValidation.value.error;
    return;
  }

  submitState.value = "submitting";
  errorMessage.value = "";

  try {
    await sleepStore.completeSession({
      toDate: form.toDate,
      toMinutes: toMinutesComputed.value,
      quality: form.quality,
      schedule: form.schedule,
    });
    activeStore.closeCompletionModal();
  } catch (err) {
    submitState.value = "error";
    errorMessage.value =
      err.code === "InvalidSessionTime"
        ? "Invalid session interval (minimum 15 minutes required)"
        : "Could not complete sleep session · Try again";
  } finally {
    if (submitState.value === "submitting") {
      submitState.value = "idle";
    }
  }
}
</script>

<template>
  <Teleport to="body">
    <Transition
      enter-active-class="transition-opacity duration-150 ease-[var(--ease-snappy)]"
      enter-from-class="opacity-0"
      leave-active-class="transition-opacity duration-120 ease-[var(--ease-snappy)]"
      leave-to-class="opacity-0"
    >
      <div
        v-if="isOpen && activeSession"
        class="fixed inset-0 z-50 bg-black/25 backdrop-blur-[3px] flex items-center justify-center p-5 select-none"
        @click.self="activeStore.closeCompletionModal()"
      >
        <div class="w-full max-w-[460px] calm-modal p-7 sm:p-8">
          <!-- Modal Header -->
          <div
            class="pb-5 mb-5 border-b border-hairline/75 flex items-start justify-between gap-4"
          >
            <div>
              <span class="text-[12px] font-medium text-primary block mb-0.5">
                Complete session · Sleep
              </span>
              <h2
                class="text-[21px] leading-7 font-semibold tracking-[-0.025em] text-text-secondary"
              >
                Complete sleep session
              </h2>
              <p class="text-[12.5px] text-text-primary/75 mt-1">
                Started {{ minutesToTimeStr(activeSession.fromMinutes) }} IST ·
                {{ formatArchivalDate(activeSession.fromDate) }}
              </p>
            </div>

            <button
              type="button"
              @click="activeStore.closeCompletionModal()"
              class="w-8 h-8 rounded-full bg-surface-muted/75 hover:bg-surface-muted flex items-center justify-center text-text-primary hover:text-text-secondary transition-colors duration-120"
              aria-label="Close modal"
            >
              <Icon icon="solar:close-circle-linear" class="w-4 h-4" />
            </button>
          </div>

          <form @submit.prevent="handleConfirm" class="space-y-5">
            <!-- Wake Date & Wake Time (IST) -->
            <div class="grid grid-cols-2 gap-3.5">
              <div>
                <label
                  class="block text-[12.5px] font-medium text-text-secondary mb-1.5"
                >
                  Wake date (IST)
                </label>
                <input
                  v-model="form.toDate"
                  type="date"
                  required
                  class="w-full h-10 px-3.5 rounded-xl bg-background/70 border border-hairline font-mono text-[12.5px] text-text-secondary focus:outline-none focus:border-text-secondary/50 focus:bg-surface"
                />
              </div>

              <div>
                <label
                  class="block text-[12.5px] font-medium text-text-secondary mb-1.5"
                >
                  Wake time (IST)
                </label>
                <input
                  v-model="form.toTimeStr"
                  type="time"
                  required
                  class="w-full h-10 px-3.5 rounded-xl bg-background/70 border border-hairline font-mono text-[12.5px] text-text-secondary focus:outline-none focus:border-text-secondary/50 focus:bg-surface"
                />
              </div>
            </div>

            <!-- Schedule Selector (Night vs Day) -->
            <div>
              <label
                class="block text-[12.5px] font-medium text-text-secondary mb-1.5"
              >
                Cycle
              </label>

              <div class="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  @click="form.schedule = 'night'"
                  class="h-10 px-4 rounded-full border text-[13px] font-medium flex items-center justify-center gap-2 transition-all duration-150"
                  :class="[
                    form.schedule === 'night'
                      ? 'bg-text-secondary text-surface border-text-secondary shadow-(--shadow-studio-sm)'
                      : 'bg-surface-muted/65 text-text-primary border-transparent hover:text-text-secondary',
                  ]"
                >
                  <Icon icon="solar:moon-stars-linear" class="w-4 h-4" />
                  <span>Night</span>
                </button>

                <button
                  type="button"
                  @click="form.schedule = 'day'"
                  class="h-10 px-4 rounded-full border text-[13px] font-medium flex items-center justify-center gap-2 transition-all duration-150"
                  :class="[
                    form.schedule === 'day'
                      ? 'bg-text-secondary text-surface border-text-secondary shadow-(--shadow-studio-sm)'
                      : 'bg-surface-muted/65 text-text-primary border-transparent hover:text-text-secondary',
                  ]"
                >
                  <Icon icon="solar:sun-2-linear" class="w-4 h-4" />
                  <span>Day</span>
                </button>
              </div>
            </div>

            <!-- Sleep Quality Selector -->
            <div>
              <div class="flex items-center justify-between mb-1.5">
                <label class="text-[12.5px] font-medium text-text-secondary">
                  Recovery quality
                </label>
                <span class="text-[12px] font-medium capitalize text-primary">
                  {{ form.quality }}
                </span>
              </div>

              <div class="grid grid-cols-5 gap-1.5">
                <button
                  v-for="q in SLEEP_QUALITIES"
                  :key="q"
                  type="button"
                  @click="form.quality = q"
                  class="py-2.5 px-2 rounded-2xl border flex flex-col items-center gap-0.5 transition-all duration-150"
                  :class="[
                    form.quality === q
                      ? 'bg-primary text-surface border-primary shadow-(--shadow-studio-sm)'
                      : 'bg-surface-muted/60 text-text-primary border-transparent hover:text-text-secondary',
                  ]"
                >
                  <span class="text-[10.5px] font-mono opacity-70">
                    {{ qualityLabels[q].index }}
                  </span>
                  <span class="text-[12px] font-medium">
                    {{ qualityLabels[q].label }}
                  </span>
                </button>
              </div>
            </div>

            <!-- Fixed-Height Summary & Validation Bar -->
            <div
              class="h-10 px-4 rounded-xl border flex items-center justify-between text-[12.5px] font-medium transition-colors duration-120"
              :class="[
                !intervalValidation.valid || submitState === 'error'
                  ? 'bg-primary/8 border-primary/35 text-primary'
                  : 'bg-background/75 border-hairline text-text-secondary',
              ]"
            >
              <span class="truncate pr-2">
                {{
                  submitState === "error" && errorMessage
                    ? errorMessage
                    : !intervalValidation.valid
                      ? intervalValidation.error
                      : "Total duration"
                }}
              </span>
              <span class="font-mono tabular-nums font-semibold shrink-0">
                {{
                  intervalValidation.valid
                    ? formatDuration(
                        intervalValidation.durationMinutes,
                        "compact",
                      )
                    : "--h --m"
                }}
              </span>
            </div>

            <!-- Actions -->
            <div class="flex items-center justify-end gap-3 pt-1">
              <BaseButton
                type="button"
                variant="surface"
                @click="activeStore.closeCompletionModal()"
              >
                Cancel
              </BaseButton>

              <BaseButton
                type="submit"
                variant="primary"
                icon="solar:check-read-linear"
                :loading="submitState === 'submitting'"
                :disabled="!intervalValidation.valid"
              >
                Complete
              </BaseButton>
            </div>
          </form>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
