<script setup>
import {
  ref,
  computed,
  watch,
  nextTick,
  onMounted,
  onBeforeUnmount,
} from "vue";
import { Icon } from "@iconify/vue";
import { useThemeStore } from "@/stores/useThemeStore";

const themeStore = useThemeStore();

const searchQuery = ref("");
const highlightedIndex = ref(0);
const searchInputRef = ref(null);
const itemRefs = ref([]);

const filteredThemes = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  if (!q) return themeStore.themes;
  return themeStore.themes.filter(
    (t) =>
      t.name.toLowerCase().includes(q) ||
      t.group.toLowerCase().includes(q) ||
      t.mode.toLowerCase().includes(q),
  );
});

function setItemRef(el, idx) {
  if (el) {
    itemRefs.value[idx] = el;
  }
}

function scrollHighlightedIntoView(behavior = "nearest") {
  const el = itemRefs.value[highlightedIndex.value];
  if (el && typeof el.scrollIntoView === "function") {
    el.scrollIntoView({
      block: behavior,
      inline: "nearest",
    });
  }
}

// When selector opens, focus input, highlight active theme, and scroll directly to it
watch(
  () => themeStore.isSelectorOpen,
  async (open) => {
    if (open) {
      searchQuery.value = "";
      itemRefs.value = [];
      const currentIdx = filteredThemes.value.findIndex(
        (t) => t.id === themeStore.activeThemeId,
      );
      highlightedIndex.value = currentIdx !== -1 ? currentIdx : 0;

      await nextTick();
      searchInputRef.value?.focus();
      scrollHighlightedIntoView("center");
    }
  },
);

// When search query changes, reset highlight to 0, scroll to top, and preview first match
watch(searchQuery, async () => {
  if (!themeStore.isSelectorOpen) return;
  itemRefs.value = [];
  highlightedIndex.value = 0;
  if (filteredThemes.value.length > 0) {
    themeStore.previewTheme(filteredThemes.value[0].id);
    await nextTick();
    scrollHighlightedIntoView("nearest");
  }
});

async function moveHighlight(delta) {
  const total = filteredThemes.value.length;
  if (total === 0) return;
  highlightedIndex.value = (highlightedIndex.value + delta + total) % total;
  const target = filteredThemes.value[highlightedIndex.value];
  if (target) {
    themeStore.previewTheme(target.id);
  }
  await nextTick();
  scrollHighlightedIntoView("nearest");
}

function handleHover(index, themeId) {
  highlightedIndex.value = index;
  themeStore.previewTheme(themeId);
}

function handleConfirmHighlighted() {
  const target = filteredThemes.value[highlightedIndex.value];
  if (target) {
    themeStore.commitTheme(target.id);
  }
}

function handleKeydown(e) {
  if (!themeStore.isSelectorOpen) return;

  if (e.key === "ArrowDown") {
    e.preventDefault();
    moveHighlight(1);
  } else if (e.key === "ArrowUp") {
    e.preventDefault();
    moveHighlight(-1);
  } else if (e.key === "Enter") {
    e.preventDefault();
    handleConfirmHighlighted();
  } else if (e.key === "Escape") {
    e.preventDefault();
    themeStore.closeSelector();
  }
}

onMounted(() => window.addEventListener("keydown", handleKeydown));
onBeforeUnmount(() => window.removeEventListener("keydown", handleKeydown));
</script>

<template>
  <Teleport to="body">
    <Transition
      enter-active-class="transition-opacity duration-120 ease-[var(--ease-snappy)]"
      enter-from-class="opacity-0"
      leave-active-class="transition-opacity duration-100 ease-[var(--ease-snappy)]"
      leave-to-class="opacity-0"
    >
      <div
        v-if="themeStore.isSelectorOpen"
        class="fixed inset-0 z-50 bg-black/25 backdrop-blur-[3px] flex items-start justify-center pt-[11vh] px-4 select-none"
        @mousedown.self="themeStore.closeSelector()"
      >
        <div class="w-full max-w-[460px] calm-modal overflow-hidden">
          <!-- Top Search Header -->
          <div
            class="px-5 py-4 border-b border-hairline/75 flex items-center gap-3 bg-surface"
          >
            <Icon
              icon="solar:pallete-2-linear"
              class="w-4 h-4 text-primary shrink-0"
            />
            <input
              ref="searchInputRef"
              v-model="searchQuery"
              type="text"
              placeholder="Choose appearance (Up/Down to preview, Enter to apply)"
              class="w-full bg-transparent text-[13.5px] text-text-secondary placeholder:text-text-primary/50 focus:outline-none"
            />
            <span
              class="rounded-full px-2.5 py-0.5 text-[11px] font-medium bg-surface-muted text-text-primary shrink-0"
            >
              Esc
            </span>
          </div>

          <!-- Theme List -->
          <div class="p-2 space-y-1" role="listbox">
            <div
              v-if="filteredThemes.length === 0"
              class="py-8 text-center text-[13px] text-text-primary/70"
            >
              No matching appearance found
            </div>

            <div
              v-for="(theme, idx) in filteredThemes"
              :key="theme.id"
              :ref="(el) => setItemRef(el, idx)"
              role="option"
              :aria-selected="highlightedIndex === idx"
              @mouseenter="handleHover(idx, theme.id)"
              @click="themeStore.commitTheme(theme.id)"
              class="px-3.5 py-3 rounded-xl flex items-center justify-between gap-4 transition-colors duration-100 clickable"
              :class="[
                highlightedIndex === idx
                  ? 'bg-surface-muted/90 text-text-secondary'
                  : 'bg-transparent text-text-primary hover:text-text-secondary',
              ]"
            >
              <!-- Left: Theme Swatch Dots + Name -->
              <div class="flex items-center gap-3 min-w-0">
                <div
                  class="flex items-center -space-x-1 p-1.5 rounded-full border border-hairline/80 shrink-0"
                  :style="{ backgroundColor: theme.colors['--theme-bg'] }"
                >
                  <span
                    class="w-3 h-3 rounded-full border border-black/15"
                    :style="{
                      backgroundColor: theme.colors['--theme-surface'],
                    }"
                  />
                  <span
                    class="w-3 h-3 rounded-full border border-black/15"
                    :style="{
                      backgroundColor: theme.colors['--theme-primary'],
                    }"
                  />
                  <span
                    class="w-3 h-3 rounded-full border border-black/15"
                    :style="{
                      backgroundColor: theme.colors['--theme-text-secondary'],
                    }"
                  />
                </div>

                <div class="min-w-0">
                  <div
                    class="text-[13.5px] font-medium leading-tight text-text-secondary truncate"
                  >
                    {{ theme.name }}
                  </div>
                  <div class="text-[11.5px] text-text-primary/70 mt-0.5">
                    {{ theme.group }}
                  </div>
                </div>
              </div>

              <!-- Right: Saved Indicator / Mode Badge -->
              <div class="flex items-center gap-2 shrink-0">
                <span
                  v-if="theme.id === themeStore.activeThemeId"
                  class="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-primary/12 text-primary"
                >
                  Active
                </span>
                <span
                  class="text-[11.5px] font-medium capitalize text-text-primary/65 w-10 text-right"
                >
                  {{ theme.mode }}
                </span>
              </div>
            </div>
          </div>

          <!-- Bottom Hint Bar -->
          <div
            class="px-5 py-3 border-t border-hairline/75 bg-background/50 flex items-center justify-between text-[11.5px] text-text-primary/70"
          >
            <span>Live preview active</span>
            <span>Enter or click to confirm · Esc to cancel</span>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
