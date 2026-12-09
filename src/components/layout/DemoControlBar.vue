<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from "vue";
import { useRoute, useRouter } from "vue-router";
import { Icon } from "@iconify/vue";
import { DEMO_PERSONAS, getPersonaByUsername } from "@/demo/config";
import { resetPersonaState } from "@/demo/storage";
import { fastForwardActiveDemoSession } from "@/demo/simulator";
import { useAuthStore } from "@/stores/useAuthStore";
import { useActiveSessionStore } from "@/stores/useActiveSessionStore";
import { useThemeStore } from "@/stores/useThemeStore";
import { useToastStore } from "@/stores/useToastStore";
import { usePageLoaderStore } from "@/stores/usePageLoader";

const route = useRoute();
const router = useRouter();
const authStore = useAuthStore();
const activeStore = useActiveSessionStore();
const themeStore = useThemeStore();
const toastStore = useToastStore();
const loaderStore = usePageLoaderStore();

const isCollapsed = ref(false);
const switcherOpen = ref(false);
const isBusy = ref(false);
const containerRef = ref(null);

const currentPersona = computed(
  () =>
    authStore.activeDemoPersona ||
    getPersonaByUsername(authStore.user?.username) ||
    DEMO_PERSONAS[0],
);

const isMobileRoute = computed(() => Boolean(route.meta.isMobile));

function getOppositeShellRoute() {
  const path = route.path;
  if (isMobileRoute.value) {
    if (path.includes("/sleep")) return "/sleep";
    if (path.includes("/coding")) return "/coding";
    if (path.includes("/movement")) return "/movement";
    if (path.includes("/ideas")) return "/ideas";
    return "/";
  }
  if (path.startsWith("/sleep")) return "/mobile/sleep";
  if (path.startsWith("/coding")) return "/mobile/coding";
  if (path.startsWith("/movement")) return "/mobile/movement";
  if (path.startsWith("/ideas")) return "/mobile/ideas";
  return "/mobile/overview";
}

async function handleSwitchPersona(persona) {
  if (isBusy.value || persona.username === currentPersona.value?.username) {
    switcherOpen.value = false;
    return;
  }

  isBusy.value = true;
  switcherOpen.value = false;
  loaderStore.startLoading();

  try {
    await authStore.login({
      username: persona.username,
      password: persona.password,
    });
    if (persona.themeId) {
      themeStore.commitTheme(persona.themeId);
    }
    toastStore.info(
      `Operator: ${persona.fullName}`,
      `${persona.role} · ${persona.username}`,
      "DEMO",
    );
  } finally {
    isBusy.value = false;
  }
}

function handleFastForward() {
  const username = authStore.user?.username;
  if (!username || !activeStore.hasActiveSession) return;

  const updated = fastForwardActiveDemoSession(username, 30);
  if (updated) {
    activeStore.setActive(updated.domain, updated.session);
    toastStore.success(
      "Timer Fast-Forwarded +30m",
      "Active session now eligible for immediate completion",
      "WARP",
    );
  }
}

function handleResetSandbox() {
  const username = authStore.user?.username;
  if (!username || isBusy.value) return;

  isBusy.value = true;
  loaderStore.startLoading();

  try {
    resetPersonaState(username);
    authStore.bumpSessionRevision();
    toastStore.info(
      "Sandbox Archive Restored",
      `${currentPersona.value.fullName}'s telemetry reset to seeded state`,
      "RESET",
    );
  } finally {
    isBusy.value = false;
  }
}

function handleToggleShell() {
  switcherOpen.value = false;
  router.push(getOppositeShellRoute());
}

function handleClickOutside(e) {
  if (
    switcherOpen.value &&
    containerRef.value &&
    !containerRef.value.contains(e.target)
  ) {
    switcherOpen.value = false;
  }
}

onMounted(() => document.addEventListener("mousedown", handleClickOutside));
onBeforeUnmount(() =>
  document.removeEventListener("mousedown", handleClickOutside),
);
</script>

<template>
  <Teleport to="body">
    <div
      ref="containerRef"
      class="fixed z-40 select-none transition-all duration-150 ease-(--ease-snappy)"
      :class="isMobileRoute ? 'bottom-20 right-3' : 'bottom-5 right-5 lg:right-8'"
    >
      <!-- Persona Switcher Popover (Opens Upward) -->
      <Transition
        enter-active-class="transition-all duration-150 ease-(--ease-snappy)"
        enter-from-class="opacity-0 translate-y-2"
        leave-active-class="transition-all duration-100 ease-(--ease-snappy)"
        leave-to-class="opacity-0 translate-y-2"
      >
        <div
          v-if="switcherOpen"
          class="mb-2.5 w-[310px] sm:w-[340px] rounded-[22px] bg-surface/95 backdrop-blur-md border border-hairline shadow-(--shadow-studio) p-2.5"
        >
          <div
            class="px-2.5 py-2 border-b border-hairline/70 flex items-center justify-between"
          >
            <span class="text-[12.5px] font-semibold text-text-secondary">
              Switch demo profile
            </span>
            <span
              class="text-[11px] font-medium px-2 py-0.5 rounded-full bg-surface-muted text-text-primary/75"
            >
              5 profiles
            </span>
          </div>

          <div class="mt-1.5 space-y-1">
            <button
              v-for="persona in DEMO_PERSONAS"
              :key="persona.username"
              type="button"
              :disabled="isBusy"
              @click="handleSwitchPersona(persona)"
              class="w-full px-3 py-2.5 rounded-xl border text-left transition-all duration-150 flex items-start justify-between gap-2.5"
              :class="
                persona.username === currentPersona.username
                  ? 'bg-surface-muted/80 border-hairline shadow-(--shadow-studio-sm)'
                  : 'bg-transparent border-transparent hover:bg-surface-muted/50'
              "
            >
              <div class="min-w-0">
                <div class="flex items-center gap-2">
                  <span
                    class="text-[13px] font-medium text-text-secondary truncate"
                  >
                    {{ persona.fullName }}
                  </span>
                  <span
                    class="text-[10px] font-medium px-2 py-0.5 rounded-full border shrink-0"
                    :class="
                      persona.username === currentPersona.username
                        ? 'bg-primary/12 border-primary/30 text-primary'
                        : 'bg-surface border-hairline text-text-primary/75'
                    "
                  >
                    {{ persona.badge }}
                  </span>
                </div>
                <div
                  class="text-[11.5px] text-text-primary/70 truncate mt-0.5"
                >
                  {{ persona.username }} · {{ persona.role }}
                </div>
              </div>

              <Icon
                v-if="persona.username === currentPersona.username"
                icon="solar:check-circle-linear"
                class="w-4 h-4 text-primary shrink-0 mt-0.5"
              />
            </button>
          </div>
        </div>
      </Transition>

      <!-- Compact Collapsed Pill -->
      <button
        v-if="isCollapsed"
        type="button"
        @click="isCollapsed = false"
        class="h-10 px-4 rounded-full bg-surface/95 backdrop-blur-md border border-hairline shadow-(--shadow-studio) flex items-center gap-2 text-[12.5px] font-medium text-text-secondary hover:bg-surface-muted/60 transition-colors"
        title="Expand demo sandbox controls"
      >
        <span class="w-2 h-2 rounded-full bg-accent-teal animate-pulse" />
        <span>Demo · {{ currentPersona.username }}</span>
        <Icon icon="solar:alt-arrow-up-linear" class="w-3.5 h-3.5 opacity-70" />
      </button>

      <!-- Expanded Warm Sandbox Pill Dock -->
      <div
        v-else
        class="rounded-full bg-surface/95 backdrop-blur-md border border-hairline shadow-(--shadow-studio) px-2 py-1.5 flex items-center gap-1.5"
      >
        <!-- Operator Switcher Trigger -->
        <button
          type="button"
          @click="switcherOpen = !switcherOpen"
          class="h-8 px-3 rounded-full bg-surface-muted/80 hover:bg-surface-muted inline-flex items-center gap-2 transition-colors"
          title="Switch simulated demo operator"
        >
          <span class="w-2 h-2 rounded-full bg-accent-teal shrink-0" />
          <span
            class="text-[12px] font-medium text-text-secondary max-w-[115px] truncate"
          >
            {{ currentPersona.username }}
          </span>
          <Icon
            icon="solar:alt-arrow-up-linear"
            class="w-3.5 h-3.5 text-text-primary/70 transition-transform duration-120"
            :class="switcherOpen ? 'rotate-180 text-primary' : ''"
          />
        </button>

        <!-- Fast-Forward Active Timer (+30m) -->
        <button
          v-if="activeStore.hasActiveSession"
          type="button"
          @click="handleFastForward"
          class="h-8 px-3 rounded-full bg-primary/12 text-primary hover:bg-primary hover:text-surface inline-flex items-center gap-1 text-[12px] font-medium transition-colors"
          title="Fast-forward active timer by +30m to test immediate completion"
        >
          <Icon icon="solar:fast-forward-linear" class="w-3.5 h-3.5" />
          <span>+30m</span>
        </button>

        <!-- Desktop / Mobile Shell Toggle -->
        <button
          type="button"
          @click="handleToggleShell"
          class="h-8 px-3 rounded-full bg-surface-muted/60 text-text-primary hover:text-text-secondary hover:bg-surface-muted inline-flex items-center gap-1.5 text-[12px] font-medium transition-colors"
          :title="
            isMobileRoute
              ? 'Switch to Desktop Console'
              : 'Preview Dedicated Mobile Shell'
          "
        >
          <Icon
            :icon="
              isMobileRoute
                ? 'solar:monitor-linear'
                : 'solar:smartphone-linear'
            "
            class="w-3.5 h-3.5"
          />
          <span class="hidden sm:inline">{{
            isMobileRoute ? "Desktop" : "Mobile"
          }}</span>
        </button>

        <!-- Reset Sandbox -->
        <button
          type="button"
          :disabled="isBusy"
          @click="handleResetSandbox"
          class="h-8 w-8 rounded-full bg-surface-muted/60 text-text-primary hover:text-primary hover:bg-primary/10 inline-flex items-center justify-center transition-colors disabled:opacity-50"
          title="Reset current operator's sandbox data"
        >
          <Icon icon="solar:restart-linear" class="w-3.5 h-3.5" />
        </button>

        <!-- Collapse Bar -->
        <button
          type="button"
          @click="
            switcherOpen = false;
            isCollapsed = true;
          "
          class="h-8 w-8 rounded-full text-text-primary/65 hover:text-text-secondary hover:bg-surface-muted/60 inline-flex items-center justify-center transition-colors"
          title="Minimize demo bar"
        >
          <Icon
            icon="solar:minimize-square-minimalistic-linear"
            class="w-3.5 h-3.5"
          />
        </button>
      </div>
    </div>
  </Teleport>
</template>
