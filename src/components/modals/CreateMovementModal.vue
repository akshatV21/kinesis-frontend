<script setup>
import { reactive, ref, computed, watch } from "vue";
import { Icon } from "@iconify/vue";
import { useMovementStore } from "@/stores/useMovementStore";
import {
  MIN_GO_SESSION_MINUTES,
  getNowIST,
  timeStrToMinutes,
  validateSessionInterval,
  formatDuration,
  formatPace,
} from "@/utils/datetime";
import BaseButton from "@/components/ui/BaseButton.vue";

const props = defineProps({
  open: { type: Boolean, default: false },
});

const emit = defineEmits(["close"]);
const movementStore = useMovementStore();

const form = reactive({
  fromDate: "",
  fromTimeStr: "06:30",
  toDate: "",
  toTimeStr: "07:15",
  mode: "walk",
  distanceInput: "",
  distanceUnit: "m",
  steps: "",
});

const submitState = ref("idle");
const errorMessage = ref("");

const modeOptions = [
  { value: "walk", label: "Walk" },
  { value: "run", label: "Run" },
  { value: "mixed", label: "Mixed" },
];

watch(
  () => props.open,
  (isOpen) => {
    if (isOpen) {
      const now = getNowIST();
      form.fromDate = now.inputDate;
      form.toDate = now.inputDate;
      form.fromTimeStr = "06:30";
      form.toTimeStr = "07:15";
      form.mode = "walk";
      form.distanceInput = "";
      form.distanceUnit = "m";
      form.steps = "";
      submitState.value = "idle";
      errorMessage.value = "";
    }
  },
);

const fromMinutesComputed = computed(() => timeStrToMinutes(form.fromTimeStr));
const toMinutesComputed = computed(() => timeStrToMinutes(form.toTimeStr));

const distanceInMeters = computed(() => {
  if (form.distanceInput === "" || form.distanceInput == null) return undefined;
  const num = Number(form.distanceInput);
  if (Number.isNaN(num) || num <= 0) return undefined;
  return form.distanceUnit === "km" ? Math.round(num * 1000) : num;
});

const intervalValidation = computed(() =>
  validateSessionInterval(
    form.fromDate,
    fromMinutesComputed.value,
    form.toDate,
    toMinutesComputed.value,
    MIN_GO_SESSION_MINUTES,
  ),
);

const livePace = computed(() => {
  if (!intervalValidation.value.valid || !distanceInMeters.value) return null;
  return formatPace(
    distanceInMeters.value,
    intervalValidation.value.durationMinutes,
  );
});

async function handleCreate() {
  if (!intervalValidation.value.valid) return;
  submitState.value = "submitting";
  errorMessage.value = "";

  try {
    await movementStore.createSession({
      fromDate: form.fromDate,
      toDate: form.toDate,
      fromMinutes: fromMinutesComputed.value,
      toMinutes: toMinutesComputed.value,
      mode: form.mode,
      distance: distanceInMeters.value,
      steps: form.steps !== "" ? Number(form.steps) : undefined,
    });
    emit("close");
  } catch (err) {
    submitState.value = "error";
    errorMessage.value =
      err.code === "GoSessionAlreadyActive" ||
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
                Manual entry · Movement
              </span>
              <h2
                class="text-[21px] leading-7 font-semibold tracking-[-0.025em] text-text-secondary"
              >
                Log movement session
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

            <!-- Mode -->
            <div class="grid grid-cols-3 gap-2">
              <button
                v-for="m in modeOptions"
                :key="m.value"
                type="button"
                @click="form.mode = m.value"
                class="h-10 px-3 rounded-full border text-[13px] font-medium transition-all duration-150"
                :class="
                  form.mode === m.value
                    ? 'bg-text-secondary text-surface border-text-secondary shadow-(--shadow-studio-sm)'
                    : 'bg-surface-muted/65 text-text-primary border-transparent hover:text-text-secondary'
                "
              >
                {{ m.label }}
              </button>
            </div>

            <!-- Distance & Steps -->
            <div class="grid grid-cols-2 gap-3.5">
              <div>
                <div class="flex items-center justify-between mb-1.5">
                  <label class="text-[12.5px] font-medium text-text-secondary"
                    >Distance</label
                  >
                  <div
                    class="inline-flex p-0.5 rounded-full bg-surface-muted border border-hairline text-[11px] font-medium"
                  >
                    <button
                      type="button"
                      @click="form.distanceUnit = 'm'"
                      class="px-2 py-0.5 rounded-full transition-colors"
                      :class="
                        form.distanceUnit === 'm'
                          ? 'bg-text-secondary text-surface'
                          : 'text-text-primary'
                      "
                    >
                      m
                    </button>
                    <button
                      type="button"
                      @click="form.distanceUnit = 'km'"
                      class="px-2 py-0.5 rounded-full transition-colors"
                      :class="
                        form.distanceUnit === 'km'
                          ? 'bg-text-secondary text-surface'
                          : 'text-text-primary'
                      "
                    >
                      km
                    </button>
                  </div>
                </div>
                <input
                  v-model="form.distanceInput"
                  type="number"
                  min="0"
                  :step="form.distanceUnit === 'km' ? '0.01' : '1'"
                  :placeholder="
                    form.distanceUnit === 'km' ? 'e.g. 5.0' : 'e.g. 5000'
                  "
                  class="w-full h-10 px-3.5 rounded-xl bg-background/70 border border-hairline font-mono text-[12.5px] text-text-secondary placeholder:text-text-primary/40 focus:outline-none focus:border-text-secondary/50 focus:bg-surface"
                />
              </div>
              <div>
                <div class="flex items-center justify-between mb-1.5">
                  <label class="text-[12.5px] font-medium text-text-secondary"
                    >Steps</label
                  >
                  <span class="text-[11px] text-text-primary/60">Optional</span>
                </div>
                <input
                  v-model="form.steps"
                  type="number"
                  min="0"
                  step="1"
                  placeholder="e.g. 6200"
                  class="w-full h-10 px-3.5 rounded-xl bg-background/70 border border-hairline font-mono text-[12.5px] text-text-secondary placeholder:text-text-primary/40 focus:outline-none focus:border-text-secondary/50 focus:bg-surface"
                />
              </div>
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
                      : livePace
                        ? `Avg pace · ${livePace}`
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
