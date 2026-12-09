<script setup>
import { reactive, ref, computed, watch } from "vue";
import { Icon } from "@iconify/vue";
import { useSleepStore, SLEEP_QUALITIES } from "@/stores/useSleepStore";
import {
  getNowIST,
  timeStrToMinutes,
  validateSessionInterval,
  formatDuration,
} from "@/utils/datetime";
import BaseButton from "@/components/ui/BaseButton.vue";

const props = defineProps({
  open: {
    type: Boolean,
    default: false,
  },
});

const emit = defineEmits(["close"]);
const sleepStore = useSleepStore();

const form = reactive({
  fromDate: "",
  fromTimeStr: "23:30",
  toDate: "",
  toTimeStr: "07:30",
  quality: "good",
  schedule: "night",
});

const submitState = ref("idle");
const errorMessage = ref("");

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) {
      const now = getNowIST();
      form.toDate = now.inputDate;
      form.fromDate = now.inputDate;
      form.fromTimeStr = "23:00";
      form.toTimeStr = "07:00";
      form.quality = "good";
      form.schedule = "night";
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
  ),
);

const qualityLabels = {
  horrible: { label: "Horrible", index: "01" },
  bad: { label: "Bad", index: "02" },
  fine: { label: "Fine", index: "03" },
  good: { label: "Good", index: "04" },
  great: { label: "Great", index: "05" },
};

async function handleCreate() {
  if (!intervalValidation.value.valid) return;
  submitState.value = "submitting";
  errorMessage.value = "";

  try {
    await sleepStore.createSession({
      fromDate: form.fromDate,
      toDate: form.toDate,
      fromMinutes: fromMinutesComputed.value,
      toMinutes: toMinutesComputed.value,
      quality: form.quality,
      schedule: form.schedule,
    });
    emit("close");
  } catch (err) {
    submitState.value = "error";
    errorMessage.value =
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
        @click.self="emit('close')"
      >
        <div class="w-full max-w-[480px] calm-modal p-7 sm:p-8">
          <div
            class="pb-5 mb-5 border-b border-hairline/75 flex items-start justify-between gap-4"
          >
            <div>
              <span class="text-[12px] font-medium text-primary block mb-0.5">
                Manual entry · Sleep
              </span>
              <h2
                class="text-[21px] leading-7 font-semibold tracking-[-0.025em] text-text-secondary"
              >
                Log sleep session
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
                >
                  Sleep date (IST)
                </label>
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
                >
                  Sleep time (IST)
                </label>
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

            <!-- Schedule -->
            <div class="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                @click="form.schedule = 'night'"
                class="h-10 px-4 rounded-full border text-[13px] font-medium flex items-center justify-center gap-2 transition-all duration-150"
                :class="
                  form.schedule === 'night'
                    ? 'bg-text-secondary text-surface border-text-secondary shadow-(--shadow-studio-sm)'
                    : 'bg-surface-muted/65 text-text-primary border-transparent hover:text-text-secondary'
                "
              >
                <Icon icon="solar:moon-stars-linear" class="w-4 h-4" />
                <span>Night</span>
              </button>
              <button
                type="button"
                @click="form.schedule = 'day'"
                class="h-10 px-4 rounded-full border text-[13px] font-medium flex items-center justify-center gap-2 transition-all duration-150"
                :class="
                  form.schedule === 'day'
                    ? 'bg-text-secondary text-surface border-text-secondary shadow-(--shadow-studio-sm)'
                    : 'bg-surface-muted/65 text-text-primary border-transparent hover:text-text-secondary'
                "
              >
                <Icon icon="solar:sun-2-linear" class="w-4 h-4" />
                <span>Day</span>
              </button>
            </div>

            <!-- Quality -->
            <div class="grid grid-cols-5 gap-1.5">
              <button
                v-for="q in SLEEP_QUALITIES"
                :key="q"
                type="button"
                @click="form.quality = q"
                class="py-2.5 px-1.5 rounded-2xl border flex flex-col items-center gap-0.5 transition-all duration-150"
                :class="
                  form.quality === q
                    ? 'bg-primary text-surface border-primary shadow-(--shadow-studio-sm)'
                    : 'bg-surface-muted/60 text-text-primary border-transparent hover:text-text-secondary'
                "
              >
                <span class="text-[10px] font-mono opacity-70">{{
                  qualityLabels[q].index
                }}</span>
                <span class="text-[11.5px] font-medium">{{
                  qualityLabels[q].label
                }}</span>
              </button>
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
                @click="emit('close')"
              >
                Cancel
              </BaseButton>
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
