<script setup>
import { ref, onMounted, onBeforeUnmount } from "vue";
import { Icon } from "@iconify/vue";
import { useRoute, useRouter } from "vue-router";
import { useAuthStore } from "@/stores/useAuthStore";
import { usePageLoaderStore } from "@/stores/usePageLoader";
import { useThemeStore } from "@/stores/useThemeStore";
import { useCommandPaletteStore } from "@/stores/useCommandPaletteStore";

const route = useRoute();
const router = useRouter();
const authStore = useAuthStore();
const loaderStore = usePageLoaderStore();
const themeStore = useThemeStore();
const paletteStore = useCommandPaletteStore();

const isLoggingOut = ref(false);
const menuOpen = ref(false);
const menuContainerRef = ref(null);

const navLinks = [
  { name: "Dashboard", to: "/" },
  { name: "Sleep", to: "/sleep" },
  { name: "Coding", to: "/coding" },
  { name: "Ideas", to: "/ideas" },
  { name: "Movement", to: "/movement" },
];

const isActive = (path) => {
  if (path === "/") return route.path === "/";
  return route.path.startsWith(path);
};

async function handleLogout() {
  if (isLoggingOut.value) return;
  menuOpen.value = false;
  isLoggingOut.value = true;

  loaderStore.startLoading();
  await authStore.logout();
  isLoggingOut.value = false;

  router.push({ name: "login" });
}

function handleClickOutside(e) {
  if (
    menuOpen.value &&
    menuContainerRef.value &&
    !menuContainerRef.value.contains(e.target)
  ) {
    menuOpen.value = false;
  }
}

onMounted(() => document.addEventListener("mousedown", handleClickOutside));
onBeforeUnmount(() =>
  document.removeEventListener("mousedown", handleClickOutside),
);
</script>

<template>
  <header
    class="sticky top-0 z-40 h-20 w-full bg-background/90 backdrop-blur-md border-b border-hairline/75 px-6 lg:px-10 grid grid-cols-[1fr_auto_1fr] items-center select-none"
  >
    <!-- Left Column: Warm Editorial Brand Lockup -->
    <div class="justify-self-start flex items-center">
      <RouterLink
        to="/"
        class="flex items-center gap-3 group focus:outline-none"
      >
        <div
          class="w-8 h-8 rounded-full bg-text-secondary text-surface flex items-center justify-center shadow-(--shadow-studio-sm)"
        >
          <Icon
            icon="solar:music-library-2-linear"
            class="w-4 h-4"
          />
        </div>

        <span
          class="text-[15.5px] font-semibold tracking-[-0.025em] text-text-secondary transition-opacity duration-150 group-hover:opacity-80"
        >
          Kinesis
        </span>
      </RouterLink>
    </div>

    <!-- Center Column: Pill Navigation Tabs -->
    <nav
      class="justify-self-center flex items-center gap-1.5"
      aria-label="Primary Navigation"
    >
      <RouterLink
        v-for="link in navLinks"
        :key="link.to"
        :to="link.to"
        class="px-4 py-2 rounded-full text-[13.5px] font-medium transition-all duration-150 ease-(--ease-snappy)"
        :class="[
          isActive(link.to)
            ? 'bg-text-secondary text-surface shadow-(--shadow-studio-sm)'
            : 'text-text-primary hover:text-text-secondary hover:bg-surface-muted/75',
        ]"
      >
        {{ link.name }}
      </RouterLink>
    </nav>

    <!-- Right Column: Search, Direct Light/Dark Toggle & System Menu -->
    <div
      ref="menuContainerRef"
      class="justify-self-end relative flex items-center gap-2"
    >
      <button
        type="button"
        @click="paletteStore.openPalette()"
        class="h-9 px-3.5 rounded-full bg-surface border border-hairline shadow-(--shadow-studio-sm) inline-flex items-center gap-2 text-text-primary hover:text-text-secondary hover:border-text-secondary/35 transition-all duration-150 ease-(--ease-snappy) focus:outline-none"
        title="Open Command Palette (Ctrl+K)"
      >
        <Icon
          icon="solar:magnifer-linear"
          class="w-3.5 h-3.5 text-text-primary/80"
        />
        <span class="text-[12px] font-medium text-text-secondary">
          Search
        </span>
        <kbd
          class="hidden xl:inline text-[11px] font-mono text-text-primary/65 bg-surface-muted/80 px-1.5 py-0.5 rounded-md"
        >
          Ctrl K
        </kbd>
      </button>

      <button
        type="button"
        @click="themeStore.toggleMode()"
        class="h-9 px-3.5 rounded-full bg-surface border border-hairline shadow-(--shadow-studio-sm) inline-flex items-center gap-1.5 text-[12.5px] font-medium text-text-secondary hover:bg-surface-muted/70 transition-all duration-150 ease-(--ease-snappy) focus:outline-none"
        :title="themeStore.isDark ? 'Switch to Light mode' : 'Switch to Dark mode'"
      >
        <Icon
          :icon="themeStore.isDark ? 'solar:moon-linear' : 'solar:sun-2-linear'"
          class="w-4 h-4 text-text-primary"
        />
        <span>{{ themeStore.isDark ? "Dark" : "Light" }}</span>
      </button>

      <button
        type="button"
        @click="menuOpen = !menuOpen"
        class="inline-flex items-center justify-center w-9 h-9 rounded-full bg-surface border shadow-(--shadow-studio-sm) transition-all duration-150 ease-(--ease-snappy) focus:outline-none"
        :class="[
          menuOpen
            ? 'border-text-secondary/50 text-text-secondary bg-surface-muted/70'
            : 'border-hairline text-text-primary hover:text-text-secondary hover:bg-surface-muted/50',
        ]"
        aria-label="System menu"
        :aria-expanded="menuOpen"
      >
        <Icon icon="solar:menu-dots-linear" class="w-4 h-4" />
      </button>

      <!-- Dropdown Panel -->
      <Transition
        enter-active-class="transition-all duration-150 ease-(--ease-snappy)"
        enter-from-class="opacity-0 -translate-y-1"
        leave-active-class="transition-all duration-100 ease-(--ease-snappy)"
        leave-to-class="opacity-0 -translate-y-1"
      >
        <div
          v-if="menuOpen"
          class="absolute right-0 top-11 z-50 w-52 p-1.5 rounded-2xl bg-surface border border-hairline shadow-(--shadow-studio) flex flex-col gap-0.5"
          role="menu"
        >
          <!-- Current Workspace Status Header -->
          <div class="px-3 py-2 flex items-center justify-between">
            <span class="text-[11.5px] font-medium text-text-primary/75">
              Workspace
            </span>
            <span
              class="text-[11px] font-medium px-2 py-0.5 rounded-full bg-surface-muted text-text-secondary"
            >
              {{ themeStore.isDark ? "Dark" : "Light" }}
            </span>
          </div>

          <div class="h-px w-full bg-border-hairline/70 my-0.5" />

          <!-- Sign Out / Lock Action -->
          <button
            type="button"
            role="menuitem"
            :disabled="isLoggingOut"
            @click="handleLogout"
            class="w-full px-3 py-2 rounded-xl text-left text-[13px] font-medium text-primary hover:bg-primary/[0.08] flex items-center justify-between transition-colors duration-120 disabled:opacity-50"
          >
            <span class="flex items-center gap-2.5">
              <Icon icon="solar:logout-2-linear" class="w-4 h-4" />
              <span>Lock workspace</span>
            </span>
          </button>
        </div>
      </Transition>
    </div>
  </header>
</template>
