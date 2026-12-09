<script setup>
import { ref, onMounted } from "vue";
import { Icon } from "@iconify/vue";
import { useIdeasStore } from "@/stores/useIdeasStore";
import { formatArchivalDate } from "@/utils/datetime";

const ideasStore = useIdeasStore();

const title = ref("");
const content = ref("");
const isSaving = ref(false);

async function handleSave() {
  if ((!title.value.trim() && !content.value.trim()) || isSaving.value) return;
  isSaving.value = true;
  try {
    const created = await ideasStore.createIdea();
    if (created?.id) {
      await ideasStore.updateIdea({
        ideaId: created.id,
        title: title.value.trim() || "No Title Added",
        idea: content.value,
      });
      title.value = "";
      content.value = "";
    }
  } finally {
    isSaving.value = false;
  }
}

onMounted(() => {
  if (ideasStore.ideas.length === 0) {
    ideasStore.fetchList({ limit: 5 });
  }
});
</script>

<template>
  <div class="space-y-5">
    <div class="calm-card p-5 space-y-3.5">
      <div class="flex items-center justify-between">
        <span class="text-[15px] font-semibold text-text-secondary">
          New note
        </span>
        <span
          class="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-surface-muted text-text-primary/75"
          >Markdown</span
        >
      </div>

      <input
        v-model="title"
        type="text"
        placeholder="Note title..."
        class="w-full h-11 px-3.5 rounded-xl bg-background/75 border border-hairline text-[14px] text-text-secondary placeholder:text-text-primary/45 focus:outline-none focus:border-text-secondary/50"
      />

      <textarea
        v-model="content"
        rows="7"
        placeholder="# Write your note..."
        class="w-full p-3.5 rounded-xl bg-background/75 border border-hairline font-sans text-[14px] leading-[1.65] text-text-secondary placeholder:text-text-primary/45 focus:outline-none focus:border-text-secondary/50 resize-none"
      />

      <button
        type="button"
        :disabled="isSaving || (!title.trim() && !content.trim())"
        @click="handleSave"
        class="w-full h-12 rounded-full bg-text-secondary text-surface text-[13.5px] font-medium flex items-center justify-center gap-2 shadow-(--shadow-studio-sm) hover:opacity-90 transition-opacity disabled:opacity-45"
      >
        <Icon icon="solar:diskette-linear" class="w-4 h-4" />
        <span>{{ isSaving ? "Saving..." : "Save note" }}</span>
      </button>
    </div>

    <!-- Minimal Recent Captures List -->
    <div v-if="ideasStore.ideas.length > 0" class="space-y-2">
      <span class="text-[13px] font-semibold text-text-secondary px-1">
        Recent notes
      </span>

      <div class="calm-card divide-y divide-border-hairline/60 overflow-hidden">
        <div
          v-for="item in ideasStore.ideas.slice(0, 5)"
          :key="item.id"
          class="px-4 py-3.5 flex items-center justify-between gap-3"
        >
          <span class="text-[13.5px] font-medium text-text-secondary truncate">
            {{ item.title || "Untitled" }}
          </span>
          <span class="text-[11.5px] tabular-nums text-text-primary/60 shrink-0">
            {{ formatArchivalDate(item.createdAt) }}
          </span>
        </div>
      </div>
    </div>
  </div>
</template>
