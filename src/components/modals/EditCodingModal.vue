<script setup>
import { ref, watch } from "vue";
import { Icon } from "@iconify/vue";
import { useCodingStore } from "@/stores/useCodingStore";
import { formatArchivalDate, minutesToTimeStr } from "@/utils/datetime";
import BaseButton from "@/components/ui/BaseButton.vue";

const props = defineProps({
  session: { type: Object, default: null },
});

const emit = defineEmits(["close"]);
const codingStore = useCodingStore();
const isSubmitting = ref(false);
const selectedType = ref("work");

watch(
  () => props.session,
  (s) => {
    if (s) selectedType.value = s.type || "work";
  },
  { immediate: true },
);

async function handleSave() {
  if (!props.session) return;
  isSubmitting.value = true;
  try {
    await codingStore.updateSession({
      sessionId: props.session.id,
      type: selectedType.value,
      notes: props.session.notes ?? "",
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
        <div class="w-full max-w-[420px] calm-modal p-7 sm:p-8">
          <div
            class="pb-5 mb-5 border-b border-hairline/75 flex items-start justify-between gap-4"
          >
            <div>
              <span class="text-[12px] font-medium text-primary block mb-0.5">
                Edit session · Coding
              </span>
              <h2
                class="text-[21px] leading-7 font-semibold tracking-[-0.025em] text-text-secondary"
              >
                Change coding track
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

          <form @submit.prevent="handleSave" class="space-y-6">
            <div class="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                @click="selectedType = 'work'"
                class="h-10 px-4 rounded-full border text-[13px] font-medium flex items-center justify-center gap-2 transition-all duration-150"
                :class="
                  selectedType === 'work'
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
                @click="selectedType = 'personal'"
                class="h-10 px-4 rounded-full border text-[13px] font-medium flex items-center justify-center gap-2 transition-all duration-150"
                :class="
                  selectedType === 'personal'
                    ? 'bg-text-secondary text-surface border-text-secondary shadow-(--shadow-studio-sm)'
                    : 'bg-surface-muted/65 text-text-primary border-transparent hover:text-text-secondary'
                "
              >
                <Icon icon="solar:code-circle-linear" class="w-4 h-4" />
                <span>Personal</span>
              </button>
            </div>

            <div class="flex items-center justify-end gap-3">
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
