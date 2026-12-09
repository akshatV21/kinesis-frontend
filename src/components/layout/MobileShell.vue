<script setup>
import { ref, onMounted } from "vue";
import { useRoute, useRouter } from "vue-router";
import { Icon } from "@iconify/vue";
import { useActiveSessionStore } from "@/stores/useActiveSessionStore";
import { useSleepStore } from "@/stores/useSleepStore";
import { useCodingStore } from "@/stores/useCodingStore";
import { useMovementStore } from "@/stores/useMovementStore";
import { useThemeStore } from "@/stores/useThemeStore";
import { useAuthStore } from "@/stores/useAuthStore";
import { usePageLoaderStore } from "@/stores/usePageLoader";
import { minutesToTimeStr } from "@/utils/datetime";

const route = useRoute();
const router = useRouter();
const activeStore = useActiveSessionStore();
const sleepStore = useSleepStore();
const codingStore = useCodingStore();
const movementStore = useMovementStore();
const themeStore = useThemeStore();
const authStore = useAuthStore();
const loaderStore = usePageLoaderStore();

const isSyncing = ref(false);

const navItems = [
  { label: "Overview", to: "/mobile/overview", icon: "solar:widget-2-linear" },
  { label: "Sleep", to: "/mobile/sleep", icon: "solar:moon-sleep-linear" },
  { label: "Coding", to: "/mobile/coding", icon: "solar:code-square-linear" },
  { label: "Move", to: "/mobile/movement", icon: "solar:running-round-linear" },
  {
    label: "Ideas",
    to: "/mobile/ideas",
    icon: "solar:lightbulb-minimalistic-linear",
  },
];

const isActive = (path) => route.path === path;

async function syncAllActive() {
  if (isSyncing.value) return;
  isSyncing.value = true;
  try {
    await Promise.allSettled([
      sleepStore.fetchCurrent(),
      codingStore.fetchCurrent(),
      movementStore.fetchCurrent(),
    ]);
  } finally {
    isSyncing.value = false;
  }
}

async function handleLogout() {
  loaderStore.startLoading();
  await authStore.logout();
  router.push({ name: "login" });
}

onMounted(async () => {
  await syncAllActive();
  loaderStore.finishLoading();
});
</script>

<template>
  <div
    class="min-h-[100dvh] w-full bg-background text-text-primary flex flex-col select-none"
  >
    <!-- Compact Mobile Header -->
    <header
      class="sticky top-0 z-30 h-14 w-full bg-background/90 backdrop-blur-md border-b border-hairline/80 px-4 flex items-center justify-between"
    >
      <div class="flex items-center gap-2">
        <span
          class="w-2 h-2 rounded-full shrink-0"
          :class="
            activeStore.hasActiveSession
              ? 'bg-primary animate-pulse'
              : 'bg-accent-teal'
          "
        />
        <span
          class="text-[15px] font-semibold tracking-[-0.02em] text-text-secondary"
        >
          Kinesis
        </span>
        <span class="font-mono tabular-nums text-[12px] text-text-primary/70">
          · {{ minutesToTimeStr(activeStore.nowIST.minutes) }} IST
        </span>
      </div>

      <div class="flex items-center gap-1.5">
        <button
          type="button"
          :disabled="isSyncing"
          @click="syncAllActive"
          class="w-9 h-9 rounded-full bg-surface border border-hairline shadow-(--shadow-studio-sm) flex items-center justify-center text-text-primary hover:text-text-secondary transition-colors"
          aria-label="Sync active session"
        >
          <Icon
            icon="solar:refresh-linear"
            class="w-4 h-4"
            :class="isSyncing ? 'animate-spin text-primary' : ''"
          />
        </button>

        <button
          type="button"
          @click="themeStore.toggleMode()"
          class="w-9 h-9 rounded-full bg-surface border border-hairline shadow-(--shadow-studio-sm) flex items-center justify-center text-text-primary hover:text-text-secondary transition-colors"
          aria-label="Toggle light or dark mode"
        >
          <Icon
            :icon="themeStore.isDark ? 'solar:moon-linear' : 'solar:sun-2-linear'"
            class="w-4 h-4"
          />
        </button>

        <button
          type="button"
          @click="handleLogout"
          class="w-9 h-9 rounded-full bg-surface border border-hairline shadow-(--shadow-studio-sm) flex items-center justify-center text-primary transition-colors"
          aria-label="Log out"
        >
          <Icon icon="solar:logout-2-linear" class="w-4 h-4" />
        </button>
      </div>
    </header>

    <!-- Focused Mobile Content Canvas -->
    <main class="flex-1 w-full max-w-md mx-auto px-4 pt-5 pb-24 flex flex-col">
      <RouterView />
    </main>

    <!-- Fixed Bottom Pill Navigation Dock -->
    <nav
      class="fixed bottom-0 inset-x-0 z-30 bg-surface/95 backdrop-blur-md border-t border-hairline/80 px-3 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
      aria-label="Mobile Navigation"
    >
      <div class="max-w-md mx-auto grid grid-cols-5 gap-1">
        <RouterLink
          v-for="item in navItems"
          :key="item.to"
          :to="item.to"
          class="relative py-2 rounded-2xl flex flex-col items-center justify-center gap-0.5 transition-all duration-150"
          :class="
            isActive(item.to)
              ? 'bg-text-secondary text-surface shadow-(--shadow-studio-sm)'
              : 'text-text-primary/75 hover:text-text-secondary'
          "
        >
          <Icon :icon="item.icon" class="w-4 h-4" />
          <span class="text-[10.5px] font-medium">
            {{ item.label }}
          </span>
        </RouterLink>
      </div>
    </nav>
  </div>
</template>
