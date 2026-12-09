<script setup>
import { reactive, ref, computed, watch } from "vue";
import { Icon } from "@iconify/vue";
import { useCodingStore } from "@/stores/useCodingStore";
import {
  MIN_CODING_SESSION_MINUTES,
  getNowIST,
  timeStrToMinutes,
  validateSessionInterval,
  formatDuration,
} from "@/utils/datetime";
import BaseButton from "@/components/ui/BaseButton.vue";

const props = defineProps({
  open: { type: Boolean, default: false },
});

const emit = defineEmits(["close"]);
const codingStore = useCodingStore();

const form = reactive({
  fromDate: "",
  fromTimeStr: "10:00",
  toDate: "",
  toTimeStr: "12:00",
  type: "work",
  notes: "",
});

const submitState = ref("idle");
const errorMessage = ref("");

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) {
      const now = getNowIST();
      form.fromDate = now.inputDate;
      form.toDate = now.inputDate;
      form.fromTimeStr = "10:00";
      form.toTimeStr = "12:00";
      form.type = "work";
      form.notes = "";
      submitState.value = "idle";
      errorMessage.value = "";
    }
  },
);

const fromMinutesComputed = computed(() => timeStrToMinutes(form.fromTimeStr));
const toMinutesComputed = computed(() => timeStrToMinutes(form.toTimeStr));

const intervalValidation = computed(() =>
  validateSessionInterval(
    form.fromDate,
    fromMinutesComputed.value,
    form.toDate,
    toMinutesComputed.value,
    MIN_CODING_SESSION_MINUTES,
  ),
);

async function handleCreate() {
  if (!intervalValidation.value.valid) return;
  submitState.value = "submitting";
  errorMessage.value = "";

  try {
    await codingStore.createSession({
      fromDate: form.fromDate,
      toDate: form.toDate,
      fromMinutes: fromMinutesComputed.value,
      toMinutes: toMinutesComputed.value,
      type: form.type,
      notes: form.notes,
    });
    emit("close");
  } catch (err) {
    submitState.value = "error";
    errorMessage.value =
      err.code === "CodingSessionAlreadyActive" ||
      err.code === "SessionAlreadyActive"
        ? "Complete or abort active session before logging manually"
        : "Could not create session · Check timestamps";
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
        v-if="open"
        class="fixed inset-0 z-50 bg-black/25 backdrop-blur-[3px] flex items-center justify-center p-5 select-none"
        @mousedown.self="emit('close')"
      >
        <div class="w-full max-w-[480px] calm-modal p-7 sm:p-8">
          <div
            class="pb-5 mb-5 border-b border-hairline/75 flex items-start justify-between gap-4"
          >
            <div>
              <span class="text-[12px] font-medium text-primary block mb-0.5">
                Manual entry · Coding
              </span>
              <h2
                class="text-[21px] leading-7 font-semibold tracking-[-0.025em] text-text-secondary"
              >
                Log coding session
              </h2>
            </div>

            <button
              type="button"
              @click="emit('close')"
              class="w-8 h-8 rounded-full bg-surface-muted/75 hover:bg-surface-muted flex items-center justify-center text-text-primary hover:text-text-secondary transition-colors"
            >
              <Icon icon="solar:close-circle-linear" class="w-4 h-4" />
            </button>
          </div>

          <form @submit.prevent="handleCreate" class="space-y-4">
            <div class="grid grid-cols-2 gap-3.5">
              <div>
                <label
                  class="block text-[12.5px] font-medium text-text-secondary mb-1.5"
                  >Start date (IST)</label
                >
                <input
                  v-model="form.fromDate"
                  type="date"
                  required
                  class="w-full h-10 px-3.5 rounded-xl bg-background/70 border border-hairline font-mono text-[12.5px] text-text-secondary focus:outline-none focus:border-text-secondary/50 focus:bg-surface"
                />
              </div>
              <div>
                <label
                  class="block text-[12.5px] font-medium text-text-secondary mb-1.5"
                  >Start time (IST)</label
                >
                <input
                  v-model="form.fromTimeStr"
                  type="time"
                  required
                  class="w-full h-10 px-3.5 rounded-xl bg-background/70 border border-hairline font-mono text-[12.5px] text-text-secondary focus:outline-none focus:border-text-secondary/50 focus:bg-surface"
                />
              </div>
            </div>

            <div class="grid grid-cols-2 gap-3.5">
              <div>
                <label
                  class="block text-[12.5px] font-medium text-text-secondary mb-1.5"
                  >End date (IST)</label
                >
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
                  >End time (IST)</label
                >
                <input
                  v-model="form.toTimeStr"
                  type="time"
                  required
                  class="w-full h-10 px-3.5 rounded-xl bg-background/70 border border-hairline font-mono text-[12.5px] text-text-secondary focus:outline-none focus:border-text-secondary/50 focus:bg-surface"
                />
              </div>
            </div>

            <!-- Track -->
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

            <!-- Notes -->
            <div>
              <label
                class="block text-[12.5px] font-medium text-text-secondary mb-1.5"
              >
                Session notes
              </label>
              <textarea
                v-model="form.notes"
                rows="3"
                placeholder="Optional notes, commits, or milestones..."
                class="w-full p-3.5 rounded-xl bg-background/70 border border-hairline font-sans text-[13.5px] leading-[1.6] text-text-secondary placeholder:text-text-primary/45 focus:outline-none focus:border-text-secondary/50 focus:bg-surface resize-none"
              />
            </div>

            <!-- Validation Bar -->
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
              <span class="font-mono tabular-nums font-semibold shrink-0">{{
                intervalValidation.valid
                  ? formatDuration(
                      intervalValidation.durationMinutes,
                      "compact",
                    )
                  : "--h --m"
              }}</span>
            </div>

            <div class="flex items-center justify-end gap-3 pt-1">
              <BaseButton
                type="button"
                variant="surface"
                @click="emit('close')"
                >Cancel</BaseButton
              >
              <BaseButton
                type="submit"
                variant="primary"
                :loading="submitState === 'submitting'"
                :disabled="!intervalValidation.valid"
              >
                Save entry
              </BaseButton>
            </div>
          </form>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
