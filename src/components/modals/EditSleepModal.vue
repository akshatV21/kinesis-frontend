<script setup>
import { reactive, ref, watch } from "vue";
import { Icon } from "@iconify/vue";
import { useSleepStore, SLEEP_QUALITIES } from "@/stores/useSleepStore";
import { formatArchivalDate, minutesToTimeStr } from "@/utils/datetime";
import BaseButton from "@/components/ui/BaseButton.vue";

const props = defineProps({
  session: {
    type: Object,
    default: null,
  },
});

const emit = defineEmits(["close"]);

const sleepStore = useSleepStore();
const isSubmitting = ref(false);

const form = reactive({
  quality: "good",
  schedule: "night",
});

watch(
  () => props.session,
  (s) => {
    if (s) {
      form.quality = s.quality || "good";
      form.schedule = s.schedule || "night";
    }
  },
  { immediate: true },
);

const qualityLabels = {
  horrible: { label: "Horrible", index: "01" },
  bad: { label: "Bad", index: "02" },
  fine: { label: "Fine", index: "03" },
  good: { label: "Good", index: "04" },
  great: { label: "Great", index: "05" },
};

async function handleSave() {
  if (!props.session) return;
  isSubmitting.value = true;
  try {
    await sleepStore.updateSession({
      sleepId: props.session.id,
      quality: form.quality,
      schedule: form.schedule,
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
        @click.self="emit('close')"
      >
        <div class="w-full max-w-[440px] calm-modal p-7 sm:p-8">
          <div
            class="pb-5 mb-5 border-b border-hairline/75 flex items-start justify-between gap-4"
          >
            <div>
              <span class="text-[12px] font-medium text-primary block mb-0.5">
                Edit session · Sleep
              </span>
              <h2
                class="text-[21px] leading-7 font-semibold tracking-[-0.025em] text-text-secondary"
              >
                Edit sleep session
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
              class="w-8 h-8 rounded-full bg-surface-muted/75 hover:bg-surface-muted flex items-center justify-center text-text-primary hover:text-text-secondary transition-colors duration-120"
            >
              <Icon icon="solar:close-circle-linear" class="w-4 h-4" />
            </button>
          </div>

          <form @submit.prevent="handleSave" class="space-y-5">
            <!-- Schedule -->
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
            </div>

            <!-- Quality -->
            <div>
              <label
                class="block text-[12.5px] font-medium text-text-secondary mb-1.5"
              >
                Recovery quality
              </label>
              <div class="grid grid-cols-5 gap-1.5">
                <button
                  v-for="q in SLEEP_QUALITIES"
                  :key="q"
                  type="button"
                  @click="form.quality = q"
                  class="py-2.5 px-2 rounded-2xl border flex flex-col items-center gap-0.5 transition-all duration-150"
                  :class="
                    form.quality === q
                      ? 'bg-primary text-surface border-primary shadow-(--shadow-studio-sm)'
                      : 'bg-surface-muted/60 text-text-primary border-transparent hover:text-text-secondary'
                  "
                >
                  <span class="text-[10.5px] font-mono opacity-70">{{
                    qualityLabels[q].index
                  }}</span>
                  <span class="text-[12px] font-medium">{{
                    qualityLabels[q].label
                  }}</span>
                </button>
              </div>
            </div>

            <div class="flex items-center justify-end gap-3 pt-2">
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
