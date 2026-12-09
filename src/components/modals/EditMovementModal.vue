<script setup>
import { reactive, ref, computed, watch } from "vue";
import { Icon } from "@iconify/vue";
import { useMovementStore } from "@/stores/useMovementStore";
import { formatArchivalDate, minutesToTimeStr } from "@/utils/datetime";
import BaseButton from "@/components/ui/BaseButton.vue";

const props = defineProps({
  session: { type: Object, default: null },
});

const emit = defineEmits(["close"]);
const movementStore = useMovementStore();
const isSubmitting = ref(false);

const form = reactive({
  mode: "walk",
  distanceInput: "",
  distanceUnit: "m",
  steps: "",
});

const modeOptions = [
  { value: "walk", label: "Walk" },
  { value: "run", label: "Run" },
  { value: "mixed", label: "Mixed" },
];

watch(
  () => props.session,
  (s) => {
    if (s) {
      form.mode = s.mode || "walk";
      if (s.distance != null && s.distance >= 1000) {
        form.distanceUnit = "km";
        form.distanceInput = Number((s.distance / 1000).toFixed(2));
      } else {
        form.distanceUnit = "m";
        form.distanceInput = s.distance ?? "";
      }
      form.steps = s.steps ?? "";
    }
  },
  { immediate: true },
);

const distanceInMeters = computed(() => {
  if (form.distanceInput === "" || form.distanceInput == null) return null;
  const num = Number(form.distanceInput);
  if (Number.isNaN(num) || num <= 0) return null;
  return form.distanceUnit === "km" ? Math.round(num * 1000) : num;
});

async function handleSave() {
  if (!props.session) return;
  isSubmitting.value = true;
  try {
    await movementStore.updateSession({
      goId: props.session.id,
      mode: form.mode,
      distance: distanceInMeters.value,
      steps: form.steps !== "" ? Number(form.steps) : null,
    });
    emit("close");
  } finally {
    isSubmitting.value = false;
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
        v-if="session"
        class="fixed inset-0 z-50 bg-black/25 backdrop-blur-[3px] flex items-center justify-center p-5 select-none"
        @mousedown.self="emit('close')"
      >
        <div class="w-full max-w-[440px] calm-modal p-7 sm:p-8">
          <div
            class="pb-5 mb-5 border-b border-hairline/75 flex items-start justify-between gap-4"
          >
            <div>
              <span class="text-[12px] font-medium text-primary block mb-0.5">
                Edit session · Movement
              </span>
              <h2
                class="text-[21px] leading-7 font-semibold tracking-[-0.025em] text-text-secondary"
              >
                Edit movement session
              </h2>
              <p
                class="text-[12.5px] font-mono tabular-nums text-text-primary/75 mt-1"
              >
                {{ formatArchivalDate(session.toDate || session.fromDate) }} ·
                {{ minutesToTimeStr(session.fromMinutes) }} →
                {{ minutesToTimeStr(session.toMinutes) }} IST
              </p>
            </div>

            <button
              type="button"
              @click="emit('close')"
              class="w-8 h-8 rounded-full bg-surface-muted/75 hover:bg-surface-muted flex items-center justify-center text-text-primary hover:text-text-secondary transition-colors"
            >
              <Icon icon="solar:close-circle-linear" class="w-4 h-4" />
            </button>
          </div>

          <form @submit.prevent="handleSave" class="space-y-5">
            <div>
              <label
                class="block text-[12.5px] font-medium text-text-secondary mb-1.5"
              >
                Mode
              </label>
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
            </div>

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
                  class="w-full h-10 px-3.5 rounded-xl bg-background/70 border border-hairline font-mono text-[12.5px] text-text-secondary focus:outline-none focus:border-text-secondary/50 focus:bg-surface"
                />
              </div>
              <div>
                <label
                  class="block text-[12.5px] font-medium text-text-secondary mb-1.5"
                  >Steps</label
                >
                <input
                  v-model="form.steps"
                  type="number"
                  min="0"
                  step="1"
                  class="w-full h-10 px-3.5 rounded-xl bg-background/70 border border-hairline font-mono text-[12.5px] text-text-secondary focus:outline-none focus:border-text-secondary/50 focus:bg-surface"
                />
              </div>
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
                :loading="isSubmitting"
              >
                Save changes
              </BaseButton>
            </div>
          </form>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
