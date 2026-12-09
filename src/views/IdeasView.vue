<script setup>
import { ref, reactive, computed, watch, nextTick, onMounted } from "vue";
import { Icon } from "@iconify/vue";
import { usePageLoaderStore } from "@/stores/usePageLoader";
import { useIdeasStore } from "@/stores/useIdeasStore";
import { formatArchivalDate } from "@/utils/datetime";
import SegmentedControl from "@/components/ui/SegmentedControl.vue";
import MarkdownEditor from "@/components/ui/MarkdownEditor.vue";
import BaseSpinner from "@/components/ui/BaseSpinner.vue";
import IdeaListItem from "@/components/Ideas/IdeaListItem.vue";

const loaderStore = usePageLoaderStore();
const ideasStore = useIdeasStore();

// Local search over loaded ideas
const searchQuery = ref("");
const titleInputRef = ref(null);

// Right-pane editor state
const viewMode = ref("split");
const viewOptions = [
  { label: "Write", value: "write" },
  { label: "Split", value: "split" },
  { label: "Preview", value: "preview" },
];

const draft = reactive({
  title: "",
  idea: "",
});

const isSaving = ref(false);
const isLoadingMore = ref(false);
const confirmDelete = ref(false);

const activeIdea = computed(() => ideasStore.activeIdea);

const filteredIdeas = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  if (!q) return ideasStore.ideas;
  return ideasStore.ideas.filter(
    (item) =>
      (item.title || "").toLowerCase().includes(q) ||
      (item.idea || "").toLowerCase().includes(q),
  );
});

const isDirty = computed(() => {
  if (!activeIdea.value) return false;
  return (
    draft.title !== (activeIdea.value.title || "") ||
    draft.idea !== (activeIdea.value.idea || "")
  );
});

// Sync local draft whenever the selected idea changes
watch(
  activeIdea,
  (nextIdea) => {
    confirmDelete.value = false;
    if (nextIdea) {
      draft.title = nextIdea.title || "";
      draft.idea = nextIdea.idea || "";
    } else {
      draft.title = "";
      draft.idea = "";
    }
  },
  { immediate: true },
);

async function handleSave({ silent = false } = {}) {
  if (!activeIdea.value || isSaving.value) return;
  if (!isDirty.value && silent) return;

  isSaving.value = true;
  try {
    await ideasStore.updateIdea(
      {
        ideaId: activeIdea.value.id,
        title: draft.title,
        idea: draft.idea,
      },
      { silent },
    );
  } finally {
    isSaving.value = false;
  }
}

async function handleSelectIdea(nextId) {
  if (nextId === ideasStore.activeIdeaId) return;

  // Auto-save unsaved edits cleanly before switching notes
  if (isDirty.value && activeIdea.value) {
    await handleSave({ silent: true });
  }
  ideasStore.selectIdea(nextId);
}

async function handleCreateNew() {
  if (isDirty.value && activeIdea.value) {
    await handleSave({ silent: true });
  }

  const created = await ideasStore.createIdea();
  if (created) {
    await nextTick();
    titleInputRef.value?.focus();
    titleInputRef.value?.select();
  }
}

async function handleDeleteActive() {
  if (!activeIdea.value) return;
  if (!confirmDelete.value) {
    confirmDelete.value = true;
    setTimeout(() => {
      confirmDelete.value = false;
    }, 3500);
    return;
  }

  const targetId = activeIdea.value.id;
  confirmDelete.value = false;
  await ideasStore.deleteIdea(targetId);
}

async function handleLoadMore() {
  if (!ideasStore.nextCursor || isLoadingMore.value) return;
  isLoadingMore.value = true;
  try {
    await ideasStore.fetchList(
      { limit: 10, cursor: ideasStore.nextCursor },
      true,
    );
  } finally {
    isLoadingMore.value = false;
  }
}

onMounted(async () => {
  try {
    await ideasStore.fetchList({ limit: 10 });
  } finally {
    loaderStore.finishLoading();
  }
});
</script>

<template>
  <!-- Warm Two-Pane Notebook Workspace -->
  <div
    class="h-[calc(100vh-5rem)] w-full p-4 lg:p-6 flex flex-col lg:flex-row gap-5 overflow-hidden bg-background"
  >
    <!-- LEFT ZONE: Pages Index Card -->
    <aside
      class="w-full lg:w-[320px] xl:w-[350px] shrink-0 h-full calm-card flex flex-col overflow-hidden"
    >
      <!-- Sidebar Header -->
      <div
        class="px-5 py-4 border-b border-hairline/75 flex items-center justify-between gap-3 shrink-0 select-none"
      >
        <div>
          <h1
            class="text-[17px] leading-[22px] font-semibold tracking-[-0.02em] text-text-secondary"
          >
            Pages
          </h1>
          <p class="text-[12px] text-text-primary/70 mt-0.5 tabular-nums">
            {{ ideasStore.ideas.length }}
            {{ ideasStore.ideas.length === 1 ? "note" : "notes" }}
          </p>
        </div>

        <button
          type="button"
          :disabled="ideasStore.isCreating"
          @click="handleCreateNew"
          class="h-8 px-3.5 rounded-full bg-text-secondary text-surface shadow-(--shadow-studio-sm) inline-flex items-center gap-1.5 text-[12.5px] font-medium hover:opacity-90 transition-opacity duration-150 disabled:opacity-50"
        >
          <BaseSpinner v-if="ideasStore.isCreating" size="sm" />
          <Icon v-else icon="solar:add-square-linear" class="w-4 h-4" />
          <span>New</span>
        </button>
      </div>

      <!-- Quick Filter Search Bar -->
      <div class="px-4 py-3 border-b border-hairline/70 shrink-0">
        <div
          class="relative flex items-center h-9 rounded-full bg-background/75 border border-hairline px-3.5 focus-within:border-text-secondary/45 focus-within:bg-surface transition-colors duration-150"
        >
          <Icon
            icon="solar:magnifer-linear"
            class="w-4 h-4 text-text-primary/60 shrink-0 mr-2"
          />
          <input
            v-model="searchQuery"
            type="text"
            placeholder="Search notes..."
            class="w-full bg-transparent text-[13px] text-text-secondary placeholder:text-text-primary/45 focus:outline-none"
          />
          <button
            v-if="searchQuery"
            type="button"
            @click="searchQuery = ''"
            class="text-text-primary/50 hover:text-text-secondary"
          >
            <Icon icon="solar:close-circle-linear" class="w-4 h-4" />
          </button>
        </div>
      </div>

      <!-- Scrollable Ideas List -->
      <div class="flex-1 overflow-y-auto p-3 space-y-1.5">
        <div
          v-if="filteredIdeas.length === 0"
          class="py-16 px-4 text-center select-none"
        >
          <p class="text-[14px] font-medium text-text-secondary">
            {{ searchQuery ? "No matching notes" : "No notes yet" }}
          </p>
          <p class="text-[12.5px] text-text-primary/70 mt-1">
            {{
              searchQuery
                ? "Try a different keyword."
                : "Click New to start your first note."
            }}
          </p>
        </div>

        <IdeaListItem
          v-for="(item, idx) in filteredIdeas"
          :key="item.id"
          :item="item"
          :index="idx"
          :selected="ideasStore.activeIdeaId === item.id"
          @select="handleSelectIdea"
          @delete="ideasStore.deleteIdea($event)"
        />
        <!-- Cursor Pagination Trigger -->
        <div
          v-if="ideasStore.nextCursor && !searchQuery"
          class="pt-3 pb-1 px-1"
        >
          <button
            type="button"
            :disabled="isLoadingMore"
            @click="handleLoadMore"
            class="w-full h-9 rounded-full bg-surface-muted/80 hover:bg-surface-muted inline-flex items-center justify-center gap-2 text-[12.5px] font-medium text-text-secondary transition-colors duration-150 disabled:opacity-50"
          >
            <BaseSpinner v-if="isLoadingMore" size="sm" />
            <Icon
              v-else
              icon="solar:alt-arrow-down-linear"
              class="w-4 h-4"
            />
            <span>{{ isLoadingMore ? "Loading..." : "Load older notes" }}</span>
          </button>
        </div>
      </div>
    </aside>

    <!-- RIGHT ZONE: Editorial Document Sheet -->
    <section
      class="flex-1 flex flex-col min-w-0 h-full calm-card overflow-hidden"
    >
      <template v-if="activeIdea">
        <!-- Top Idea Workspace Bar -->
        <div
          class="h-16 shrink-0 border-b border-hairline/75 bg-surface px-6 lg:px-8 flex items-center justify-between gap-4"
        >
          <!-- Left: Inline Editable Title + Created Date -->
          <div class="flex-1 min-w-0 flex flex-col justify-center">
            <input
              ref="titleInputRef"
              v-model="draft.title"
              type="text"
              placeholder="Untitled"
              @keydown.ctrl.s.prevent="handleSave()"
              @keydown.meta.s.prevent="handleSave()"
              class="w-full bg-transparent text-[20px] leading-[26px] font-semibold tracking-[-0.02em] text-text-secondary placeholder:text-text-primary/35 focus:outline-none truncate"
            />
            <span class="text-[11.5px] text-text-primary/65 mt-0.5 select-none">
              Created {{ formatArchivalDate(activeIdea.createdAt) }}
            </span>
          </div>

          <!-- Center: Write | Split | Preview Toggle -->
          <div class="shrink-0">
            <SegmentedControl v-model="viewMode" :options="viewOptions" />
          </div>

          <!-- Right: Sync Indicator + Save + Delete -->
          <div class="shrink-0 flex items-center gap-2 select-none">
            <span
              class="hidden xl:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11.5px] font-medium bg-surface-muted/70"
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
              @click="handleSave()"
              class="h-9 px-4 rounded-full border inline-flex items-center gap-1.5 text-[12.5px] font-medium transition-all duration-150 ease-(--ease-snappy) disabled:opacity-45"
              :class="
                isDirty
                  ? 'bg-text-secondary text-surface border-text-secondary hover:opacity-90 shadow-(--shadow-studio-sm)'
                  : 'bg-surface text-text-primary border-hairline'
              "
              title="Save note (Ctrl+S)"
            >
              <Icon icon="solar:diskette-linear" class="w-4 h-4" />
              <span>{{ isSaving ? "Saving..." : "Save" }}</span>
            </button>

            <button
              type="button"
              @click="handleDeleteActive"
              class="h-9 px-3 rounded-full border inline-flex items-center gap-1.5 text-[12.5px] font-medium transition-colors duration-150"
              :class="
                confirmDelete
                  ? 'bg-primary text-surface border-primary shadow-(--shadow-studio-sm)'
                  : 'bg-surface border-hairline text-text-primary hover:text-primary hover:border-primary/40'
              "
              :title="
                confirmDelete
                  ? 'Click again to confirm deletion'
                  : 'Delete note'
              "
            >
              <Icon
                :icon="
                  confirmDelete
                    ? 'solar:danger-triangle-linear'
                    : 'solar:trash-bin-minimalistic-linear'
                "
                class="w-4 h-4"
              />
              <span v-if="confirmDelete">Confirm?</span>
            </button>
          </div>
        </div>

        <!-- 2-Pane Split Markdown Editor & Preview -->
        <div class="flex-1 min-h-0 w-full">
          <MarkdownEditor
            v-model="draft.idea"
            :view-mode="viewMode"
            placeholder="# Start writing&#10;&#10;Capture notes, outlines, thoughts, or references..."
            @save="handleSave()"
          />
        </div>
      </template>

      <!-- Empty Workspace State -->
      <div
        v-else
        class="flex-1 flex flex-col items-center justify-center p-10 text-center select-none"
      >
        <div
          class="w-12 h-12 rounded-full bg-surface-muted flex items-center justify-center mb-4 text-text-primary/70"
        >
          <Icon icon="solar:lightbulb-minimalistic-linear" class="w-5 h-5" />
        </div>
        <h2 class="text-[17px] font-semibold text-text-secondary">
          No note selected
        </h2>
        <p class="text-[13px] text-text-primary/75 mt-1 max-w-[300px]">
          Select a page from the sidebar or create a new Markdown note.
        </p>
        <button
          type="button"
          @click="handleCreateNew"
          class="mt-5 h-10 px-5 rounded-full bg-text-secondary text-surface shadow-(--shadow-studio-sm) inline-flex items-center gap-2 text-[13px] font-medium hover:opacity-90 transition-opacity duration-150"
        >
          <Icon icon="solar:add-square-linear" class="w-4 h-4" />
          <span>Create new note</span>
        </button>
      </div>
    </section>
  </div>
</template>
