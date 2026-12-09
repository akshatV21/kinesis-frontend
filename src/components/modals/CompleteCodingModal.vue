<script setup>
import { reactive, ref, computed, watch } from "vue";
import { Icon } from "@iconify/vue";
import { useActiveSessionStore } from "@/stores/useActiveSessionStore";
import { useCodingStore } from "@/stores/useCodingStore";
import {
  MIN_CODING_SESSION_MINUTES,
  getNowIST,
  minutesToTimeStr,
  timeStrToMinutes,
  validateSessionInterval,
  formatDuration,
  formatArchivalDate,
} from "@/utils/datetime";
import BaseButton from "@/components/ui/BaseButton.vue";

const activeStore = useActiveSessionStore();
const codingStore = useCodingStore();

const isOpen = computed(() => activeStore.completionModalDomain === "coding");
const activeSession = computed(() => activeStore.activeSession);

const form = reactive({
  toDate: "",
  toTimeStr: "",
  type: "work",
  notes: "",
});

const submitState = ref("idle");
const errorMessage = ref("");

watch(isOpen, (open) => {
  if (open && activeSession.value) {
    const now = getNowIST();
    form.toDate = now.inputDate;
    form.toTimeStr = minutesToTimeStr(now.minutes, false);
    form.type = activeSession.value.type || "work";
    form.notes = activeSession.value.notes || "";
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
    MIN_CODING_SESSION_MINUTES,
  );
});

async function handleConfirm() {
  if (!intervalValidation.value.valid) {
    submitState.value = "error";
    errorMessage.value = intervalValidation.value.error;
    return;
  }

  submitState.value = "submitting";
  errorMessage.value = "";

  try {
    await codingStore.completeSession({
      toDate: form.toDate,
      toMinutes: toMinutesComputed.value,
      type: form.type,
      notes: form.notes,
    });
    activeStore.closeCompletionModal();
  } catch (err) {
    submitState.value = "error";
    errorMessage.value =
      err.code === "InvalidSessionTime"
        ? `Invalid session interval (minimum ${MIN_CODING_SESSION_MINUTES} minutes required)`
        : "Could not complete coding session · Try again";
  } finally {
    if (submitState.value === "submitting") submitState.value = "idle";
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
        @mousedown.self="activeStore.closeCompletionModal()"
      >
        <div class="w-full max-w-[480px] calm-modal p-7 sm:p-8">
          <div
            class="pb-5 mb-5 border-b border-hairline/75 flex items-start justify-between gap-4"
          >
            <div>
              <span class="text-[12px] font-medium text-primary block mb-0.5">
                Complete session · Coding
              </span>
              <h2
                class="text-[21px] leading-7 font-semibold tracking-[-0.025em] text-text-secondary"
              >
                Complete coding session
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
            >
              <Icon icon="solar:close-circle-linear" class="w-4 h-4" />
            </button>
          </div>

          <form @submit.prevent="handleConfirm" class="space-y-4">
            <!-- End Date & Time -->
            <div class="grid grid-cols-2 gap-3.5">
              <div>
                <label
                  class="block text-[12.5px] font-medium text-text-secondary mb-1.5"
                >
                  End date (IST)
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
                  End time (IST)
                </label>
                <input
                  v-model="form.toTimeStr"
                  type="time"
                  required
                  class="w-full h-10 px-3.5 rounded-xl bg-background/70 border border-hairline font-mono text-[12.5px] text-text-secondary focus:outline-none focus:border-text-secondary/50 focus:bg-surface"
                />
              </div>
            </div>

            <!-- Coding Type Selector (Work vs Personal) -->
            <div>
              <label
                class="block text-[12.5px] font-medium text-text-secondary mb-1.5"
              >
                Track
              </label>

              <div class="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  @click="form.type = 'work'"
                  class="h-10 px-4 rounded-full border text-[13px] font-medium flex items-center justify-center gap-2 transition-all duration-150"
                  :class="
                    form.type === 'work'
                      ? 'bg-text-secondary text-surface border-text-secondary shadow-(--shadow-studio-sm)'
                      : 'bg-surface-muted/65 text-text-primary border-transparent hover:text-text-secondary'
                  "
                >
                  <Icon
                    icon="solar:case-minimalistic-linear"
                    class="w-4 h-4"
                  />
                  <span>Work</span>
                </button>

                <button
                  type="button"
                  @click="form.type = 'personal'"
                  class="h-10 px-4 rounded-full border text-[13px] font-medium flex items-center justify-center gap-2 transition-all duration-150"
                  :class="
                    form.type === 'personal'
                      ? 'bg-text-secondary text-surface border-text-secondary shadow-(--shadow-studio-sm)'
                      : 'bg-surface-muted/65 text-text-primary border-transparent hover:text-text-secondary'
                  "
                >
                  <Icon icon="solar:code-circle-linear" class="w-4 h-4" />
                  <span>Personal</span>
                </button>
              </div>
            </div>

            <!-- Session Notes -->
            <div>
              <label
                class="block text-[12.5px] font-medium text-text-secondary mb-1.5"
              >
                Session notes
              </label>
              <textarea
                v-model="form.notes"
                rows="4"
                placeholder="Summary of features shipped, problems solved, or notes for next time..."
                class="w-full p-3.5 rounded-xl bg-background/70 border border-hairline font-sans text-[13.5px] leading-[1.6] text-text-secondary placeholder:text-text-primary/45 focus:outline-none focus:border-text-secondary/50 focus:bg-surface resize-none"
              />
            </div>

            <!-- Validation & Duration Bar -->
            <div
              class="h-10 px-4 rounded-xl border flex items-center justify-between text-[12.5px] font-medium"
              :class="
                !intervalValidation.valid || submitState === 'error'
                  ? 'bg-primary/8 border-primary/35 text-primary'
                  : 'bg-background/75 border-hairline text-text-secondary'
              "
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
