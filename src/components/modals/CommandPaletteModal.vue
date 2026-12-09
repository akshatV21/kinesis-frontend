<script setup>
import {
  ref,
  computed,
  watch,
  nextTick,
  onMounted,
  onBeforeUnmount,
} from "vue";
import { useRouter, useRoute } from "vue-router";
import { Icon } from "@iconify/vue";
import { useCommandPaletteStore } from "@/stores/useCommandPaletteStore";
import { useActiveSessionStore } from "@/stores/useActiveSessionStore";
import { useSleepStore } from "@/stores/useSleepStore";
import { useCodingStore } from "@/stores/useCodingStore";
import { useMovementStore } from "@/stores/useMovementStore";
import { useThemeStore } from "@/stores/useThemeStore";
import { useAuthStore } from "@/stores/useAuthStore";
import { usePageLoaderStore } from "@/stores/usePageLoader";
import { getNowIST } from "@/utils/datetime";
import { useIdeasStore } from "@/stores/useIdeasStore";

const router = useRouter();
const route = useRoute();
const paletteStore = useCommandPaletteStore();
const activeStore = useActiveSessionStore();
const sleepStore = useSleepStore();
const codingStore = useCodingStore();
const movementStore = useMovementStore();
const themeStore = useThemeStore();
const authStore = useAuthStore();
const ideasStore = useIdeasStore();
const loaderStore = usePageLoaderStore();

const searchQuery = ref("");
const highlightedIndex = ref(0);
const confirmAbortInsidePalette = ref(false);
const searchInputRef = ref(null);
const itemRefs = ref([]);

const rootCommands = computed(() => {
  const cmds = [];
  const currentYear = getNowIST().year;

  // 1. ACTIVE TELEMETRY CONTROLS (When any session is currently running)
  if (activeStore.hasActiveSession) {
    const activeLabel = activeStore.activeType?.toUpperCase() || "SESSION";

    cmds.push({
      id: "session-complete",
      category: "Active Telemetry",
      label: `Complete Active ${activeLabel} Session`,
      subtitle: `${activeStore.liveStopwatch} elapsed · Open completion console`,
      icon: "solar:stop-circle-linear",
      shortcut: "RET",
      accent: true,
      action: () => {
        paletteStore.closePalette();
        activeStore.openCompletionModal();
      },
    });

    // Full-Screen Focus Mode shortcut (Only shown while a Coding session is active)
    if (activeStore.activeType === "coding") {
      cmds.push({
        id: "coding-active-notes",
        category: "Active Telemetry",
        label: "Enter Coding Focus Mode",
        subtitle: activeStore.activeSession?.notes
          ? "Open split Markdown editor & preview for active session"
          : "Launch distraction-free Markdown scratchpad for current session",
        icon: "solar:document-add-linear",
        shortcut: "C F",
        action: () => {
          paletteStore.closePalette();
          paletteStore.openCodingNotesModal();
        },
      });
    }

    cmds.push({
      id: "session-abort",
      category: "Active Telemetry",
      label: confirmAbortInsidePalette.value
        ? "Confirm Discard: Press Enter Again to Abort Session"
        : `Abort & Discard Active ${activeLabel} Session`,
      subtitle: "Permanently remove currently running timer without logging",
      icon: confirmAbortInsidePalette.value
        ? "solar:danger-triangle-linear"
        : "solar:trash-bin-minimalistic-linear",
      shortcut: "DEL",
      danger: true,
      action: async () => {
        if (!confirmAbortInsidePalette.value) {
          confirmAbortInsidePalette.value = true;
          return;
        }

        const activeId = activeStore.activeSession?.id;
        if (activeStore.activeType === "sleep" && activeId) {
          await sleepStore.deleteSession(activeId);
        } else if (activeStore.activeType === "coding" && activeId) {
          await codingStore.deleteSession(activeId);
        } else if (activeStore.activeType === "movement" && activeId) {
          await movementStore.deleteSession(activeId);
        } else {
          activeStore.clearActive();
        }

        confirmAbortInsidePalette.value = false;
        paletteStore.closePalette();
      },
    });
  } else {
    // 2. START & MANUAL LOG ACTIONS (When system is idle)
    cmds.push(
      {
        id: "sleep-start-now",
        category: "Telemetry Actions",
        label: "Start Sleep Session Now",
        subtitle:
          "Initialize live circadian recovery timer at current IST timestamp",
        icon: "solar:moon-sleep-linear",
        shortcut: "S N",
        accent: true,
        action: async () => {
          paletteStore.closePalette();
          await sleepStore.startSession();
        },
      },
      {
        id: "coding-start-work",
        category: "Telemetry Actions",
        label: "Start Work Coding Session",
        subtitle: "Initialize live engineering timer on WORK track (IST)",
        icon: "solar:case-minimalistic-linear",
        shortcut: "C W",
        accent: true,
        action: async () => {
          paletteStore.closePalette();
          await codingStore.startSession({ type: "work" });
        },
      },
      {
        id: "coding-start-personal",
        category: "Telemetry Actions",
        label: "Start Personal Coding Session",
        subtitle: "Initialize live engineering timer on PERSONAL track (IST)",
        icon: "solar:code-circle-linear",
        shortcut: "C P",
        accent: true,
        action: async () => {
          paletteStore.closePalette();
          await codingStore.startSession({ type: "personal" });
        },
      },
      {
        id: "movement-start-walk",
        category: "Telemetry Actions",
        label: "Start Walk Movement Session",
        subtitle: "Initialize live kinetic timer in WALK mode (IST)",
        icon: "solar:walking-round-linear",
        shortcut: "M W",
        action: async () => {
          paletteStore.closePalette();
          await movementStore.startSession({ mode: "walk" });
        },
      },
      {
        id: "movement-start-run",
        category: "Telemetry Actions",
        label: "Start Run Movement Session",
        subtitle: "Initialize live kinetic timer in RUN mode (IST)",
        icon: "solar:running-round-linear",
        shortcut: "M R",
        action: async () => {
          paletteStore.closePalette();
          await movementStore.startSession({ mode: "run" });
        },
      },
      {
        id: "movement-start-mixed",
        category: "Telemetry Actions",
        label: "Start Mixed Movement Session",
        subtitle: "Initialize live kinetic timer in MIXED mode (IST)",
        icon: "solar:hiking-linear",
        shortcut: "M X",
        accent: true,
        action: async () => {
          paletteStore.closePalette();
          await movementStore.startSession({ mode: "mixed" });
        },
      },
      {
        id: "sleep-log-manual",
        category: "Manual Logging",
        label: "Log Past Sleep Session Manually",
        subtitle:
          "Create a completed retroactive sleep entry with custom timestamps",
        icon: "solar:add-square-linear",
        shortcut: "S L",
        action: () => {
          paletteStore.closePalette();
          paletteStore.openCreateSleepModal();
        },
      },
      {
        id: "coding-log-manual",
        category: "Manual Logging",
        label: "Log Past Coding Session Manually",
        subtitle:
          "Create a completed retroactive coding entry with notes & track",
        icon: "solar:add-square-linear",
        shortcut: "C L",
        action: () => {
          paletteStore.closePalette();
          paletteStore.openCreateCodingModal();
        },
      },
      {
        id: "movement-log-manual",
        category: "Manual Logging",
        label: "Log Past Movement Session Manually",
        subtitle:
          "Create a completed retroactive movement entry with distance & steps",
        icon: "solar:add-square-linear",
        shortcut: "M L",
        action: () => {
          paletteStore.closePalette();
          paletteStore.openCreateMovementModal();
        },
      },
      {
        id: "idea-create-new",
        category: "Concept & Idea Vault",
        label: "Create New Idea in Vault",
        subtitle:
          "Initialize a fresh Markdown concept and open the split editor",
        icon: "solar:lightbulb-minimalistic-linear",
        shortcut: "I N",
        action: async () => {
          paletteStore.closePalette();
          if (!route.path.startsWith("/ideas")) {
            await router.push("/ideas");
          }
          await ideasStore.createIdea();
        },
      },
    );
  }

  // 3. ANALYTICS & SYNC ACTIONS
  cmds.push(
    {
      id: "sleep-year-matrix",
      category: "Archive & Telemetry",
      label: `Inspect ${currentYear} Annual Sleep Matrix`,
      subtitle: "Open full-year 53-week sleep contribution heatmap",
      icon: "solar:calendar-mark-linear",
      shortcut: "S M",
      action: () => {
        paletteStore.closePalette();
        paletteStore.openYearHeatmap("sleep", currentYear);
      },
    },
    {
      id: "coding-year-matrix",
      category: "Archive & Telemetry",
      label: `Inspect ${currentYear} Annual Coding Matrix`,
      subtitle: "Open full-year 53-week engineering contribution heatmap",
      icon: "solar:calendar-mark-linear",
      shortcut: "C M",
      action: () => {
        paletteStore.closePalette();
        paletteStore.openYearHeatmap("coding", currentYear);
      },
    },
    {
      id: "movement-year-matrix",
      category: "Archive & Telemetry",
      label: `Inspect ${currentYear} Annual Movement Matrix`,
      subtitle: "Open full-year 53-week kinetic contribution heatmap",
      icon: "solar:calendar-mark-linear",
      shortcut: "M M",
      action: () => {
        paletteStore.closePalette();
        paletteStore.openYearHeatmap("movement", currentYear);
      },
    },
    {
      id: "sys-sync-state",
      category: "Archive & Telemetry",
      label: "Sync Active Telemetry & Archives",
      subtitle:
        "Re-fetch active sessions and latest records across all modules",
      icon: "solar:refresh-circle-linear",
      shortcut: "S R",
      action: async () => {
        paletteStore.closePalette();
        const listSync = route.path.startsWith("/coding")
          ? codingStore.fetchList()
          : route.path.startsWith("/movement")
            ? movementStore.fetchList()
            : sleepStore.fetchList();

        await Promise.all([
          sleepStore.fetchCurrent(),
          codingStore.fetchCurrent(),
          movementStore.fetchCurrent(),
          listSync,
        ]);
      },
    },
  );

  // 4. NAVIGATION ROUTES
  const routes = [
    {
      id: "nav-dashboard",
      name: "Dashboard Overview",
      path: "/",
      code: "01",
      icon: "solar:widget-2-linear",
    },
    {
      id: "nav-sleep",
      name: "Sleep Architecture",
      path: "/sleep",
      code: "02",
      icon: "solar:moon-sleep-linear",
    },
    {
      id: "nav-coding",
      name: "Engineering & Coding Sessions",
      path: "/coding",
      code: "03",
      icon: "solar:code-square-linear",
    },
    {
      id: "nav-ideas",
      name: "Concept & Idea Vault",
      path: "/ideas",
      code: "04",
      icon: "solar:lightbulb-minimalistic-linear",
    },
    {
      id: "nav-movement",
      name: "Kinetic & Movement Log",
      path: "/movement",
      code: "05",
      icon: "solar:running-round-linear",
    },
  ];

  routes.forEach((r) => {
    const isCurrent = route.path === r.path;
    cmds.push({
      id: r.id,
      category: "Navigation",
      label: `Go to ${r.name}`,
      subtitle: isCurrent
        ? "Currently viewing this module"
        : `Switch view to ${r.path}`,
      icon: r.icon,
      shortcut: `G ${r.code}`,
      disabled: isCurrent,
      action: () => {
        paletteStore.closePalette();
        if (!isCurrent) router.push(r.path);
      },
    });
  });

  // 5. PREFERENCES & SYSTEM
  cmds.push(
    {
      id: "pref-theme-toggle-mode",
      category: "Appearance",
      label: `Switch to ${themeStore.isDark ? "Light" : "Dark"} mode`,
      subtitle: "Toggle between warm light and dark appearance",
      icon: themeStore.isDark ? "solar:sun-2-linear" : "solar:moon-linear",
      shortcut: "T M",
      action: () => {
        themeStore.toggleMode();
        paletteStore.closePalette();
      },
    },
    {
      id: "sys-scroll-top",
      category: "System",
      label: "Scroll page to top",
      subtitle: "Smoothly return viewport to top of current page",
      icon: "solar:arrow-up-linear",
      shortcut: "TOP",
      action: () => {
        paletteStore.closePalette();
        window.scrollTo({ top: 0, behavior: "smooth" });
      },
    },
    {
      id: "sys-logout",
      category: "System",
      label: "Lock workspace & sign out",
      subtitle: "Revoke refresh token and return to sign-in page",
      icon: "solar:logout-2-linear",
      shortcut: "EXIT",
      danger: true,
      action: async () => {
        paletteStore.closePalette();
        loaderStore.startLoading();
        await authStore.logout();
        router.push({ name: "login" });
      },
    },
  );

  return cmds;
});

const displayedItems = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  if (!q) return rootCommands.value;

  return rootCommands.value.filter(
    (cmd) =>
      cmd.label.toLowerCase().includes(q) ||
      cmd.category.toLowerCase().includes(q) ||
      cmd.subtitle.toLowerCase().includes(q),
  );
});

function setItemRef(el, idx) {
  if (el) itemRefs.value[idx] = el;
}

function scrollHighlightedIntoView(block = "nearest") {
  const el = itemRefs.value[highlightedIndex.value];
  if (el && typeof el.scrollIntoView === "function") {
    el.scrollIntoView({ block, inline: "nearest" });
  }
}

watch(
  () => paletteStore.isOpen,
  async (open) => {
    if (open) {
      searchQuery.value = "";
      highlightedIndex.value = 0;
      confirmAbortInsidePalette.value = false;
      itemRefs.value = [];
      await nextTick();
      searchInputRef.value?.focus();
      scrollHighlightedIntoView("nearest");
    } else {
      confirmAbortInsidePalette.value = false;
    }
  },
);

watch(searchQuery, async () => {
  if (!paletteStore.isOpen) return;
  itemRefs.value = [];
  highlightedIndex.value = 0;
  confirmAbortInsidePalette.value = false;

  await nextTick();
  scrollHighlightedIntoView("nearest");
});

async function moveHighlight(delta) {
  const total = displayedItems.value.length;
  if (total === 0) return;
  highlightedIndex.value = (highlightedIndex.value + delta + total) % total;
  confirmAbortInsidePalette.value = false;

  await nextTick();
  scrollHighlightedIntoView("nearest");
}

function handleRowHover(idx) {
  highlightedIndex.value = idx;
}

function handleExecuteItem(item) {
  if (!item || item.disabled) return;
  item.action();
}

function handleGlobalKeydown(e) {
  if (route.meta.hideHeader) return;

  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
    e.preventDefault();
    if (paletteStore.isOpen) {
      paletteStore.closePalette();
    } else {
      paletteStore.openPalette();
    }
    return;
  }

  if (!paletteStore.isOpen) return;

  if (e.key === "ArrowDown") {
    e.preventDefault();
    moveHighlight(1);
  } else if (e.key === "ArrowUp") {
    e.preventDefault();
    moveHighlight(-1);
  } else if (e.key === "Enter") {
    e.preventDefault();
    const current = displayedItems.value[highlightedIndex.value];
    handleExecuteItem(current);
  } else if (e.key === "Escape") {
    e.preventDefault();
    paletteStore.closePalette();
  }
}

onMounted(() => window.addEventListener("keydown", handleGlobalKeydown));
onBeforeUnmount(() =>
  window.removeEventListener("keydown", handleGlobalKeydown),
);
</script>

<template>
  <Teleport to="body">
    <Transition
      enter-active-class="transition-opacity duration-150 ease-(--ease-snappy)"
      enter-from-class="opacity-0"
      leave-active-class="transition-opacity duration-120 ease-(--ease-snappy)"
      leave-to-class="opacity-0"
    >
      <div
        v-if="paletteStore.isOpen"
        class="fixed inset-0 z-50 bg-black/25 backdrop-blur-[3px] flex items-start justify-center pt-[11vh] px-4 select-none"
        @mousedown.self="paletteStore.closePalette()"
      >
        <div class="w-full max-w-[560px] calm-modal overflow-hidden">
          <!-- Top Search Bar -->
          <div
            class="px-5 py-4 border-b border-hairline/75 flex items-center gap-3 bg-surface"
          >
            <Icon
              icon="solar:command-linear"
              class="w-4 h-4 text-primary shrink-0"
            />

            <input
              ref="searchInputRef"
              v-model="searchQuery"
              type="text"
              placeholder="Type a command or search views..."
              class="w-full bg-transparent text-[14px] text-text-secondary placeholder:text-text-primary/50 focus:outline-none"
            />

            <span
              class="rounded-full px-2.5 py-0.5 text-[11px] font-medium bg-surface-muted text-text-primary shrink-0"
            >
              Esc
            </span>
          </div>

          <!-- Scrollable Command List -->
          <div
            class="max-h-[380px] overflow-y-auto p-2 space-y-0.5 scroll-smooth"
            role="listbox"
          >
            <div
              v-if="displayedItems.length === 0"
              class="py-10 text-center text-[13px] text-text-primary/70"
            >
              No matching commands found
            </div>

            <template v-for="(item, idx) in displayedItems" :key="item.id">
              <div
                v-if="
                  idx === 0 ||
                  item.category !== displayedItems[idx - 1].category
                "
                class="px-3 pt-2.5 pb-1 text-[11.5px] font-semibold text-text-primary/65 flex items-center justify-between"
              >
                <span>{{ item.category }}</span>
              </div>

              <div
                :ref="(el) => setItemRef(el, idx)"
                role="option"
                :aria-selected="highlightedIndex === idx"
                :aria-disabled="item.disabled"
                @mouseenter="handleRowHover(idx)"
                @click="handleExecuteItem(item)"
                class="px-3 py-2.5 rounded-xl flex items-center justify-between gap-4 transition-colors duration-100"
                :class="[
                  item.disabled
                    ? 'opacity-45 cursor-not-allowed!'
                    : 'clickable',
                  highlightedIndex === idx
                    ? 'bg-surface-muted/90 text-text-secondary'
                    : 'bg-transparent text-text-primary hover:text-text-secondary',
                ]"
              >
                <div class="flex items-center gap-3 min-w-0">
                  <div
                    class="w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition-colors duration-100"
                    :class="[
                      item.danger
                        ? 'bg-primary/12 text-primary'
                        : item.accent
                          ? 'bg-primary text-surface'
                          : 'bg-surface border border-hairline text-text-secondary',
                    ]"
                  >
                    <Icon :icon="item.icon" class="w-4 h-4" />
                  </div>

                  <div class="min-w-0">
                    <div
                      class="text-[13.5px] font-medium leading-tight truncate"
                      :class="
                        item.danger ? 'text-primary' : 'text-text-secondary'
                      "
                    >
                      {{ item.label }}
                    </div>
                    <div
                      class="text-[12px] text-text-primary/70 truncate mt-0.5"
                    >
                      {{ item.subtitle }}
                    </div>
                  </div>
                </div>

                <div class="flex items-center gap-1.5 shrink-0">
                  <kbd
                    v-if="item.shortcut"
                    class="rounded-lg bg-surface-muted/80 px-2 py-0.5 text-[11px] font-mono text-text-primary/75"
                  >
                    {{ item.shortcut }}
                  </kbd>
                </div>
              </div>
            </template>
          </div>

          <!-- Bottom Footer -->
          <div
            class="px-5 py-3 border-t border-hairline/75 bg-background/50 flex items-center justify-between text-[11.5px] text-text-primary/70"
          >
            <div class="flex items-center gap-3">
              <span>↑↓ Navigate</span>
              <span>↵ Run</span>
              <span>Esc Close</span>
            </div>
            <span class="font-mono">Ctrl+K</span>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
