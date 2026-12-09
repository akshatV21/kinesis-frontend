<script setup>
import { onMounted, computed } from "vue";
import { useRoute } from "vue-router";
import { useAuthStore } from "@/stores/useAuthStore";
import { useThemeStore } from "@/stores/useThemeStore";
import { useCommandPaletteStore } from "@/stores/useCommandPaletteStore";
import { useSleepStore } from "@/stores/useSleepStore";
import { useCodingStore } from "@/stores/useCodingStore";
import { useMovementStore } from "@/stores/useMovementStore";
import { IS_DEMO_MODE } from "@/demo/config";
import AppHeader from "@/components/layout/AppHeader.vue";
import DemoControlBar from "@/components/layout/DemoControlBar.vue";
import PageLoaderOverlay from "@/components/layout/PageLoaderOverlay.vue";
import CompleteSleepModal from "@/components/modals/CompleteSleepModal.vue";
import CompleteCodingModal from "@/components/modals/CompleteCodingModal.vue";
import CompleteMovementModal from "@/components/modals/CompleteMovementModal.vue";
import CodingFocusMode from "@/components/modals/CodingFocusMode.vue";
import CreateSleepModal from "@/components/modals/CreateSleepModal.vue";
import CreateCodingModal from "@/components/modals/CreateCodingModal.vue";
import CreateMovementModal from "@/components/modals/CreateMovementModal.vue";
import DomainYearHeatmapModal from "@/components/modals/DomainYearHeatmapModal.vue";
import ThemeSelectorModal from "@/components/modals/ThemeSelectorModal.vue";
import CommandPaletteModal from "@/components/modals/CommandPaletteModal.vue";
import ToastContainer from "@/components/ui/ToastContainer.vue";
import ActiveCodingNotesModal from "./components/modals/ActiveCodingNotesModal.vue";

const route = useRoute();
const authStore = useAuthStore();
const themeStore = useThemeStore();
const paletteStore = useCommandPaletteStore();
const sleepStore = useSleepStore();
const codingStore = useCodingStore();
const movementStore = useMovementStore();

const routerViewKey = computed(() =>
  IS_DEMO_MODE && authStore.isAuthenticated
    ? `${authStore.user?.username || "demo"}:${authStore.sessionRevision}`
    : "default",
);

const activeHeatmapStats = computed(() => {
  const domain = paletteStore.yearHeatmapModal.domain;
  if (domain === "coding") return codingStore.tablesByYear;
  if (domain === "movement") return movementStore.minutesTablesByYear;
  return sleepStore.tablesByYear;
});

function handleGlobalHeatmapYearRequest(yr) {
  const domain = paletteStore.yearHeatmapModal.domain;
  if (domain === "coding") {
    codingStore.fetchTable(yr);
  } else if (domain === "movement") {
    movementStore.fetchTable(yr);
  } else {
    sleepStore.fetchTable(yr);
  }
}

themeStore.initTheme();

onMounted(() => {
  themeStore.initTheme();
});
</script>

<!-- Inside src/App.vue <template> -->
<template>
  <div
    class="min-h-screen w-full bg-background text-text-primary flex flex-col"
  >
    <PageLoaderOverlay />

    <!-- Hide desktop header on Login and /mobile/* routes -->
    <AppHeader v-if="!route.meta.hideHeader" />

    <main class="flex-1 w-full">
      <RouterView :key="routerViewKey" />
    </main>

    <!-- Keep global completion modals mounted on all authenticated routes (desktop & mobile) -->
    <template v-if="!route.meta.isOpen">
      <CommandPaletteModal v-if="!route.meta.isMobile" />
      <CodingFocusMode />

      <CompleteSleepModal />
      <CompleteCodingModal />
      <CompleteMovementModal />

      <CreateSleepModal
        :open="paletteStore.isCreateSleepModalOpen"
        @close="paletteStore.closeCreateSleepModal()"
      />
      <CreateCodingModal
        :open="paletteStore.isCreateCodingModalOpen"
        @close="paletteStore.closeCreateCodingModal()"
      />
      <CreateMovementModal
        :open="paletteStore.isCreateMovementModalOpen"
        @close="paletteStore.closeCreateMovementModal()"
      />

      <DomainYearHeatmapModal
        :open="paletteStore.yearHeatmapModal.open"
        :domain="paletteStore.yearHeatmapModal.domain"
        :initial-year="paletteStore.yearHeatmapModal.year"
        :stats-by-year="activeHeatmapStats"
        @request-year="handleGlobalHeatmapYearRequest"
        @close="paletteStore.closeYearHeatmap()"
      />

      <DemoControlBar v-if="IS_DEMO_MODE && authStore.isAuthenticated" />
    </template>

    <ThemeSelectorModal />
    <ToastContainer />
  </div>
</template>
