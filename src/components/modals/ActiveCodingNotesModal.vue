<script setup>
import { ref, watch, computed } from "vue";
import { Icon } from "@iconify/vue";
import { useCommandPaletteStore } from "@/stores/useCommandPaletteStore";
import { useActiveSessionStore } from "@/stores/useActiveSessionStore";
import { useCodingStore } from "@/stores/useCodingStore";
import BaseButton from "@/components/ui/BaseButton.vue";

const paletteStore = useCommandPaletteStore();
const activeStore = useActiveSessionStore();
const codingStore = useCodingStore();

const isOpen = computed(
  () =>
    paletteStore.isCodingNotesModalOpen && activeStore.activeType === "coding",
);

const notesDraft = ref("");
const isSaving = ref(false);

watch(isOpen, (open) => {
  if (open && activeStore.activeSession) {
    notesDraft.value = activeStore.activeSession.notes || "";
  }
});

async function handleSave() {
  if (!activeStore.activeSession?.id || isSaving.value) return;
  isSaving.value = true;
  try {
    await codingStore.saveNotes({
      codingId: activeStore.activeSession.id,
      notes: notesDraft.value,
    });
    paletteStore.closeCodingNotesModal();
  } finally {
    isSaving.value = false;
  }
}

function handleKeydown(e) {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
    e.preventDefault();
    handleSave();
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
        v-if="isOpen"
        class="fixed inset-0 z-50 bg-black/25 backdrop-blur-[3px] flex items-center justify-center p-5 select-none"
        @mousedown.self="paletteStore.closeCodingNotesModal()"
      >
        <div class="w-full max-w-[520px] calm-modal p-7 sm:p-8">
          <div
            class="pb-5 mb-5 border-b border-hairline/75 flex items-start justify-between gap-4"
          >
            <div>
              <span
                class="text-[12px] font-medium text-primary capitalize block mb-0.5"
              >
                Active scratchpad · {{ activeStore.activeSession?.type }}
              </span>
              <h2
                class="text-[21px] leading-7 font-semibold tracking-[-0.025em] text-text-secondary"
              >
                Session notes
              </h2>
              <p class="text-[12.5px] text-text-primary/75 mt-1">
                {{ activeStore.liveStopwatch }} elapsed ·
                {{ activeStore.formattedStartSummary }}
              </p>
            </div>

            <button
              type="button"
              @click="paletteStore.closeCodingNotesModal()"
              class="w-8 h-8 rounded-full bg-surface-muted/75 hover:bg-surface-muted flex items-center justify-center text-text-primary hover:text-text-secondary transition-colors duration-120"
            >
              <Icon icon="solar:close-circle-linear" class="w-4 h-4" />
            </button>
          </div>

          <form
            @submit.prevent="handleSave"
            @keydown="handleKeydown"
            class="space-y-5"
          >
            <div>
              <div class="flex items-center justify-between mb-1.5">
                <label class="text-[12.5px] font-medium text-text-secondary">
                  Notes &amp; context
                </label>
                <span class="text-[11.5px] text-text-primary/65">
                  Ctrl+S to save
                </span>
              </div>

              <textarea
                v-model="notesDraft"
                rows="7"
                placeholder="Document decisions, progress, or next steps..."
                class="w-full p-3.5 rounded-xl bg-background/70 border border-hairline font-sans text-[13.5px] leading-[1.6] text-text-secondary placeholder:text-text-primary/45 focus:outline-none focus:border-text-secondary/50 focus:bg-surface resize-none"
              />
            </div>

            <div class="flex items-center justify-end gap-3">
              <BaseButton
                type="button"
                variant="surface"
                @click="paletteStore.closeCodingNotesModal()"
              >
                Close
              </BaseButton>
              <BaseButton
                type="submit"
                variant="primary"
                icon="solar:diskette-linear"
                :loading="isSaving"
              >
                Save notes
              </BaseButton>
            </div>
          </form>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
