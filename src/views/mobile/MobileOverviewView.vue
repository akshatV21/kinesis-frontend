<script setup>
import { ref, computed } from "vue";
import { Icon } from "@iconify/vue";
import { DOMAIN_META } from "@/constants/domains";
import { useActiveSessionStore } from "@/stores/useActiveSessionStore";
import { useSleepStore } from "@/stores/useSleepStore";
import { useCodingStore } from "@/stores/useCodingStore";
import { useMovementStore } from "@/stores/useMovementStore";
import { useIdeasStore } from "@/stores/useIdeasStore";
import { useCommandPaletteStore } from "@/stores/useCommandPaletteStore";

const activeStore = useActiveSessionStore();
const sleepStore = useSleepStore();
const codingStore = useCodingStore();
const movementStore = useMovementStore();
const ideasStore = useIdeasStore();
const paletteStore = useCommandPaletteStore();

const codingType = ref("work");
const movementMode = ref("walk");
const isBusy = ref(false);
const confirmDiscard = ref(false);

// Inline Quick Idea state
const quickIdeaTitle = ref("");
const quickIdeaBody = ref("");
const isSavingIdea = ref(false);

const activeMeta = computed(() =>
  activeStore.activeType ? DOMAIN_META[activeStore.activeType] : null,
);

const progressPercent = computed(() => {
  if (!activeStore.hasActiveSession || !activeMeta.value) return 0;
  return Math.min(
    100,
    Math.round(
      (activeStore.elapsedMinutes / activeMeta.value.targetMinutes) * 100,
    ),
  );
});

async function handleStart(domain) {
  if (isBusy.value || activeStore.hasActiveSession) return;
  isBusy.value = true;
  try {
    if (domain === "sleep") await sleepStore.startSession();
    if (domain === "coding")
      await codingStore.startSession({ type: codingType.value });
    if (domain === "movement")
      await movementStore.startSession({ mode: movementMode.value });
  } finally {
    isBusy.value = false;
  }
}

async function handleDiscard() {
  if (!activeStore.hasActiveSession) return;
  if (!confirmDiscard.value) {
    confirmDiscard.value = true;
    setTimeout(() => (confirmDiscard.value = false), 3000);
    return;
  }

  isBusy.value = true;
  try {
    const id = activeStore.activeSession?.id;
    if (activeStore.activeType === "sleep" && id)
      await sleepStore.deleteSession(id);
    else if (activeStore.activeType === "coding" && id)
      await codingStore.deleteSession(id);
    else if (activeStore.activeType === "movement" && id)
      await movementStore.deleteSession(id);
    else activeStore.clearActive();
  } finally {
    confirmDiscard.value = false;
    isBusy.value = false;
  }
}

async function handleQuickIdeaSave() {
  if (
    (!quickIdeaTitle.value.trim() && !quickIdeaBody.value.trim()) ||
    isSavingIdea.value
  )
    return;
  isSavingIdea.value = true;
  try {
    const created = await ideasStore.createIdea();
    if (created?.id) {
      await ideasStore.updateIdea({
        ideaId: created.id,
        title: quickIdeaTitle.value.trim() || "Quick Mobile Capture",
        idea: quickIdeaBody.value,
      });
      quickIdeaTitle.value = "";
      quickIdeaBody.value = "";
    }
  } finally {
    isSavingIdea.value = false;
  }
}
</script>

<template>
  <div class="space-y-5">
    <!-- SECTION 1: ACTIVE SESSION DECK (When Running) -->
    <section
      v-if="activeStore.hasActiveSession"
      class="calm-card p-5 space-y-4"
    >
      <div class="flex items-start justify-between gap-3">
        <div>
          <span
            class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-primary/10 text-primary text-[11.5px] font-medium capitalize"
          >
            <span class="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
            <span>Live · {{ activeStore.activeType }}</span>
          </span>
          <h1
            class="text-[19px] leading-[24px] font-semibold text-text-secondary mt-2"
          >
            {{ activeMeta?.activeTitle }}
          </h1>
          <p class="text-[12px] text-text-primary/75 mt-0.5">
            {{ activeStore.formattedStartSummary }}
          </p>
        </div>
        <div
          class="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-primary shrink-0"
        >
          <Icon
            :icon="activeMeta?.icon || 'solar:clock-circle-linear'"
            class="w-5 h-5"
          />
        </div>
      </div>

      <!-- Big Mobile Stopwatch Readout -->
      <div
        class="py-4 px-4 rounded-2xl bg-background/80 border border-hairline/80 text-center"
      >
        <div
          class="font-mono tabular-nums text-[32px] font-semibold leading-none tracking-tight text-primary"
        >
          {{ activeStore.liveStopwatch }}
        </div>
        <div
          class="mt-3.5 h-1.5 w-full rounded-full bg-surface-muted overflow-hidden"
        >
          <div
            class="h-full rounded-full bg-primary transition-all duration-300"
            :style="{ width: `${Math.max(4, progressPercent)}%` }"
          />
        </div>
      </div>

      <!-- Thumb-Friendly Complete / Focus / Discard Controls -->
      <div class="space-y-2.5">
        <button
          type="button"
          :disabled="isBusy"
          @click="activeStore.openCompletionModal()"
          class="w-full h-12 rounded-full bg-primary text-surface shadow-(--shadow-studio-sm) flex items-center justify-center gap-2 text-[13.5px] font-medium hover:opacity-90 transition-opacity"
        >
          <Icon icon="solar:stop-linear" class="w-4 h-4" />
          <span>Stop &amp; complete</span>
        </button>

        <div
          class="grid gap-2"
          :class="
            activeStore.activeType === 'coding' ? 'grid-cols-2' : 'grid-cols-1'
          "
        >
          <button
            v-if="activeStore.activeType === 'coding'"
            type="button"
            @click="paletteStore.openCodingNotesModal()"
            class="h-10 rounded-full bg-surface-muted/80 border border-hairline text-text-secondary flex items-center justify-center gap-1.5 text-[12.5px] font-medium"
          >
            <Icon icon="solar:document-add-linear" class="w-4 h-4" />
            <span>Notes</span>
          </button>

          <button
            type="button"
            :disabled="isBusy"
            @click="handleDiscard"
            class="h-10 rounded-full border flex items-center justify-center gap-1.5 text-[12.5px] font-medium transition-colors"
            :class="
              confirmDiscard
                ? 'bg-primary text-surface border-primary'
                : 'bg-background/70 border-hairline text-primary'
            "
          >
            <Icon
              :icon="
                confirmDiscard
                  ? 'solar:danger-triangle-linear'
                  : 'solar:trash-bin-minimalistic-linear'
              "
              class="w-4 h-4"
            />
            <span>{{
              confirmDiscard ? "Tap again to abort" : "Discard session"
            }}</span>
          </button>
        </div>
      </div>
    </section>

    <!-- SECTION 1 (ALT): QUICK START ACTION DECK (When Idle) -->
    <section v-else class="space-y-3">
      <div class="flex items-center justify-between px-1">
        <span class="text-[13px] font-semibold text-text-secondary">
          Start a session
        </span>
        <span
          class="px-2.5 py-0.5 rounded-full bg-accent-teal/12 text-accent-teal text-[11px] font-medium"
        >
          Ready
        </span>
      </div>

      <!-- 1. SLEEP START CARD -->
      <div class="calm-card p-4 flex items-center justify-between gap-3">
        <div class="flex items-center gap-3 min-w-0">
          <div
            class="w-11 h-11 rounded-full bg-accent-teal/12 flex items-center justify-center text-accent-teal shrink-0"
          >
            <Icon icon="solar:moon-sleep-linear" class="w-5 h-5" />
          </div>
          <div class="min-w-0">
            <div class="text-[15px] font-semibold text-text-secondary">
              Sleep
            </div>
            <div class="text-[12px] text-text-primary/70 truncate">
              Rest &amp; recovery
            </div>
          </div>
        </div>

        <button
          type="button"
          :disabled="isBusy"
          @click="handleStart('sleep')"
          class="h-10 px-4 rounded-full bg-text-secondary text-surface text-[13px] font-medium inline-flex items-center gap-1.5 hover:opacity-90 transition-opacity shrink-0 disabled:opacity-50"
        >
          <Icon icon="solar:play-linear" class="w-3.5 h-3.5" />
          <span>Start</span>
        </button>
      </div>

      <!-- 2. MOVEMENT START CARD (Walk | Run | Mixed) -->
      <div class="calm-card p-4 space-y-3">
        <div class="flex items-center justify-between gap-3">
          <div class="flex items-center gap-3 min-w-0">
            <div
              class="w-11 h-11 rounded-full bg-tertiary/12 flex items-center justify-center text-tertiary shrink-0"
            >
              <Icon icon="solar:running-round-linear" class="w-5 h-5" />
            </div>
            <div class="min-w-0">
              <div class="text-[15px] font-semibold text-text-secondary">
                Movement
              </div>
              <div class="text-[12px] text-text-primary/70 capitalize">
                {{ movementMode }} mode
              </div>
            </div>
          </div>

          <button
            type="button"
            :disabled="isBusy"
            @click="handleStart('movement')"
            class="h-10 px-4 rounded-full bg-text-secondary text-surface text-[13px] font-medium inline-flex items-center gap-1.5 hover:opacity-90 transition-opacity shrink-0 disabled:opacity-50"
          >
            <Icon icon="solar:play-linear" class="w-3.5 h-3.5" />
            <span>Start</span>
          </button>
        </div>

        <div class="grid grid-cols-3 gap-1.5">
          <button
            v-for="m in ['walk', 'run', 'mixed']"
            :key="m"
            type="button"
            @click="movementMode = m"
            class="h-8 rounded-full text-[12px] font-medium capitalize transition-colors"
            :class="
              movementMode === m
                ? 'bg-text-secondary text-surface shadow-(--shadow-studio-sm)'
                : 'bg-surface-muted/75 text-text-primary hover:text-text-secondary'
            "
          >
            {{ m }}
          </button>
        </div>
      </div>

      <!-- 3. CODING START CARD (Work | Personal) -->
      <div class="calm-card p-4 space-y-3">
        <div class="flex items-center justify-between gap-3">
          <div class="flex items-center gap-3 min-w-0">
            <div
              class="w-11 h-11 rounded-full bg-primary/12 flex items-center justify-center text-primary shrink-0"
            >
              <Icon icon="solar:code-square-linear" class="w-5 h-5" />
            </div>
            <div class="min-w-0">
              <div class="text-[15px] font-semibold text-text-secondary">
                Coding
              </div>
              <div class="text-[12px] text-text-primary/70 capitalize">
                {{ codingType }} track
              </div>
            </div>
          </div>

          <button
            type="button"
            :disabled="isBusy"
            @click="handleStart('coding')"
            class="h-10 px-4 rounded-full bg-text-secondary text-surface text-[13px] font-medium inline-flex items-center gap-1.5 hover:opacity-90 transition-opacity shrink-0 disabled:opacity-50"
          >
            <Icon icon="solar:play-linear" class="w-3.5 h-3.5" />
            <span>Start</span>
          </button>
        </div>

        <div class="grid grid-cols-2 gap-1.5">
          <button
            v-for="t in ['work', 'personal']"
            :key="t"
            type="button"
            @click="codingType = t"
            class="h-8 rounded-full text-[12px] font-medium capitalize transition-colors"
            :class="
              codingType === t
                ? 'bg-text-secondary text-surface shadow-(--shadow-studio-sm)'
                : 'bg-surface-muted/75 text-text-primary hover:text-text-secondary'
            "
          >
            {{ t }}
          </button>
        </div>
      </div>
    </section>

    <!-- SECTION 2: QUICK IDEA CAPTURE -->
    <section class="calm-card p-5 space-y-3">
      <div class="flex items-center justify-between">
        <span
          class="text-[14px] font-semibold text-text-secondary flex items-center gap-2"
        >
          <Icon
            icon="solar:lightbulb-minimalistic-linear"
            class="w-4 h-4 text-primary"
          />
          <span>Quick note</span>
        </span>
        <span
          class="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-surface-muted text-text-primary/75"
          >Markdown</span
        >
      </div>

      <input
        v-model="quickIdeaTitle"
        type="text"
        placeholder="Note title..."
        class="w-full h-10 px-3.5 rounded-xl bg-background/75 border border-hairline text-[13.5px] text-text-secondary placeholder:text-text-primary/45 focus:outline-none focus:border-text-secondary/50"
      />

      <textarea
        v-model="quickIdeaBody"
        rows="3"
        placeholder="Jot down a thought in Markdown..."
        class="w-full p-3.5 rounded-xl bg-background/75 border border-hairline font-sans text-[13.5px] leading-[1.6] text-text-secondary placeholder:text-text-primary/45 focus:outline-none focus:border-text-secondary/50 resize-none"
      />

      <button
        type="button"
        :disabled="
          isSavingIdea || (!quickIdeaTitle.trim() && !quickIdeaBody.trim())
        "
        @click="handleQuickIdeaSave"
        class="w-full h-11 rounded-full bg-text-secondary text-surface text-[13px] font-medium flex items-center justify-center gap-2 hover:opacity-90 transition-opacity disabled:opacity-45"
      >
        <Icon icon="solar:diskette-linear" class="w-4 h-4" />
        <span>{{ isSavingIdea ? "Saving..." : "Save note" }}</span>
      </button>
    </section>
  </div>
</template>
