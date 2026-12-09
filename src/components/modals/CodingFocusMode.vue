<script setup>
import { ref, computed, watch } from "vue";
import { Icon } from "@iconify/vue";
import { useCommandPaletteStore } from "@/stores/useCommandPaletteStore";
import { useActiveSessionStore } from "@/stores/useActiveSessionStore";
import { useCodingStore } from "@/stores/useCodingStore";
import { formatArchivalDate, minutesToTimeStr } from "@/utils/datetime";
import SegmentedControl from "@/components/ui/SegmentedControl.vue";
import MarkdownEditor from "@/components/ui/MarkdownEditor.vue";

const paletteStore = useCommandPaletteStore();
const activeStore = useActiveSessionStore();
const codingStore = useCodingStore();

const isArchiveMode = computed(() => Boolean(paletteStore.codingNotesSession));

const targetSession = computed(() => {
  if (paletteStore.codingNotesSession) return paletteStore.codingNotesSession;
  if (activeStore.activeType === "coding") return activeStore.activeSession;
  return null;
});

const isOpen = computed(() => {
  return paletteStore.isCodingNotesModalOpen && Boolean(targetSession.value);
});

const notesDraft = ref("");
const savedSnapshot = ref("");
const isSaving = ref(false);
const confirmDiscardExit = ref(false);

const viewMode = ref("split");
const viewOptions = [
  { label: "Write", value: "write" },
  { label: "Split", value: "split" },
  { label: "Preview", value: "preview" },
];

const isDirty = computed(() => notesDraft.value !== savedSnapshot.value);

watch(isOpen, (open) => {
  if (open && targetSession.value) {
    const initial = targetSession.value.notes || "";
    notesDraft.value = initial;
    savedSnapshot.value = initial;
    confirmDiscardExit.value = false;
  }
});

async function handleSave() {
  if (!targetSession.value?.id || isSaving.value) return;
  isSaving.value = true;
  try {
    if (isArchiveMode.value) {
      await codingStore.updateSession({
        sessionId: targetSession.value.id,
        type: targetSession.value.type,
        notes: notesDraft.value,
      });
    } else {
      await codingStore.saveNotes({
        codingId: targetSession.value.id,
        notes: notesDraft.value,
      });
    }
    savedSnapshot.value = notesDraft.value;
    confirmDiscardExit.value = false;
  } finally {
    isSaving.value = false;
  }
}

async function handleCompleteFromFocus() {
  if (isArchiveMode.value) return;
  if (isDirty.value && targetSession.value?.id) {
    await handleSave();
  }
  paletteStore.closeCodingNotesModal();
  activeStore.openCompletionModal();
}

function handleExit() {
  if (isDirty.value && !confirmDiscardExit.value) {
    confirmDiscardExit.value = true;
    setTimeout(() => {
      confirmDiscardExit.value = false;
    }, 3500);
    return;
  }
  confirmDiscardExit.value = false;
  paletteStore.closeCodingNotesModal();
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
        v-if="isOpen && targetSession"
        class="fixed inset-0 z-[45] w-screen h-screen bg-background text-text-primary flex flex-col overflow-hidden"
      >
        <!-- TOP FULL-BLEED FOCUS BAR -->
        <header
          class="h-16 w-full shrink-0 bg-surface/95 backdrop-blur-md border-b border-hairline/75 px-6 lg:px-8 grid grid-cols-[1fr_auto_1fr] items-center gap-4 select-none"
        >
          <!-- Left: Live Session OR Archived Session Info -->
          <div class="justify-self-start flex items-center gap-3 min-w-0">
            <span
              class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-surface-muted/80 text-[12px] font-medium text-text-secondary capitalize"
            >
              <span
                class="w-2 h-2 rounded-full shrink-0"
                :class="
                  isArchiveMode ? 'bg-accent-teal' : 'bg-primary animate-pulse'
                "
              />
              <span>
                {{ isArchiveMode ? "Archive" : "Focus" }} ·
                {{ targetSession.type || "coding" }}
              </span>
            </span>

            <template v-if="!isArchiveMode">
              <span
                class="font-mono tabular-nums text-[13.5px] font-medium text-primary tracking-tight"
              >
                {{ activeStore.liveStopwatch }}
              </span>
              <span
                class="hidden xl:inline text-[12px] text-text-primary/70 truncate"
              >
                {{ activeStore.formattedStartSummary }}
              </span>
            </template>

            <template v-else>
              <span class="text-[13px] font-medium text-text-secondary truncate">
                {{
                  formatArchivalDate(
                    targetSession.toDate || targetSession.fromDate,
                  )
                }}
              </span>
              <span
                class="hidden xl:inline font-mono tabular-nums text-[12px] text-text-primary/70 truncate"
              >
                {{ minutesToTimeStr(targetSession.fromMinutes) }} →
                {{ minutesToTimeStr(targetSession.toMinutes) }} IST
              </span>
            </template>
          </div>

          <!-- Center: Write | Split | Preview Toggle -->
          <div class="justify-self-center">
            <SegmentedControl v-model="viewMode" :options="viewOptions" />
          </div>

          <!-- Right: Sync State + Save + Complete (Live only) + Exit -->
          <div class="justify-self-end flex items-center gap-2">
            <span
              class="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-surface-muted/70 text-[11.5px] font-medium"
              :class="isDirty ? 'text-tertiary' : 'text-text-primary/75'"
            >
              <span
                class="w-1.5 h-1.5 rounded-full"
                :class="isDirty ? 'bg-tertiary' : 'bg-accent-teal'"
              />
              <span>{{ isDirty ? "Unsaved" : "Saved" }}</span>
            </span>

            <button
              type="button"
              :disabled="isSaving || !isDirty"
              @click="handleSave"
              class="h-9 px-4 rounded-full border inline-flex items-center gap-1.5 text-[12.5px] font-medium transition-all duration-150 ease-(--ease-snappy) disabled:opacity-45"
              :class="
                isDirty
                  ? 'bg-text-secondary text-surface border-text-secondary hover:opacity-90 shadow-(--shadow-studio-sm)'
                  : 'bg-surface text-text-primary border-hairline'
              "
              title="Save notes (Ctrl+S)"
            >
              <Icon icon="solar:diskette-linear" class="w-4 h-4" />
              <span>{{ isSaving ? "Saving..." : "Save" }}</span>
            </button>

            <button
              v-if="!isArchiveMode"
              type="button"
              @click="handleCompleteFromFocus"
              class="h-9 px-4 rounded-full bg-primary text-surface shadow-(--shadow-studio-sm) inline-flex items-center gap-1.5 text-[12.5px] font-medium hover:opacity-90 transition-opacity duration-150"
              title="Complete & log coding session"
            >
              <Icon icon="solar:stop-linear" class="w-3.5 h-3.5" />
              <span>Complete</span>
            </button>

            <button
              type="button"
              @click="handleExit"
              class="h-9 px-3.5 rounded-full border inline-flex items-center gap-1.5 text-[12.5px] font-medium transition-colors duration-150"
              :class="
                confirmDiscardExit
                  ? 'bg-primary/10 border-primary/40 text-primary'
                  : 'bg-surface border-hairline text-text-primary hover:text-text-secondary hover:bg-surface-muted/60'
              "
            >
              <Icon
                icon="solar:minimize-square-minimalistic-linear"
                class="w-4 h-4"
              />
              <span>{{ confirmDiscardExit ? "Unsaved · Exit?" : "Exit" }}</span>
            </button>
          </div>
        </header>

        <!-- MAIN 50/50 SPLIT MARKDOWN WORKSPACE -->
        <div class="flex-1 min-h-0 w-full">
          <MarkdownEditor
            v-model="notesDraft"
            :view-mode="viewMode"
            @save="handleSave"
          />
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
