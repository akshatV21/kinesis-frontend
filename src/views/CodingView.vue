<script setup>
import { ref, computed, watch, onMounted } from "vue";
import { Icon } from "@iconify/vue";
import { usePageLoaderStore } from "@/stores/usePageLoader";
import { useCodingStore } from "@/stores/useCodingStore";
import { useSleepStore } from "@/stores/useSleepStore";
import { useCommandPaletteStore } from "@/stores/useCommandPaletteStore";
import StudioLeftPanel from "@/components/layout/StudioLeftPanel.vue";
import ViewHeader from "@/components/layout/ViewHeader.vue";
import SegmentedControl from "@/components/ui/SegmentedControl.vue";
import BaseSpinner from "@/components/ui/BaseSpinner.vue";
import ScrollToTopButton from "@/components/ui/ScrollToTopButton.vue";
import CodingFilterBar from "@/components/coding/CodingFilterBar.vue";
import CodingSessionRow from "@/components/coding/CodingSessionRow.vue";
import EditCodingModal from "@/components/modals/EditCodingModal.vue";

const loaderStore = usePageLoaderStore();
const codingStore = useCodingStore();
const sleepStore = useSleepStore();
const paletteStore = useCommandPaletteStore();

const typeTab = ref("all");
const typeOptions = [
  { label: "All", value: "all" },
  { label: "Work", value: "work" },
  { label: "Personal", value: "personal" },
];

const showFilterDrawer = ref(false);
const activeFilters = ref({
  from: undefined,
  to: undefined,
  fromDateStr: "",
  toDateStr: "",
  fromMinutes: undefined,
  toMinutes: undefined,
  sort: "desc",
});

const selectedRowId = ref(null);
const sessionToEdit = ref(null);
const isLoadingMore = ref(false);

const activeFilterCount = computed(() => {
  let count = 0;
  if (activeFilters.value.fromDateStr || activeFilters.value.toDateStr) count++;
  if (
    activeFilters.value.fromMinutes != null ||
    activeFilters.value.toMinutes != null
  )
    count++;
  if (activeFilters.value.sort && activeFilters.value.sort !== "desc") count++;
  return count;
});

const completedSessions = computed(() =>
  codingStore.sessions.filter((s) => s.status === "completed"),
);

const isFilteringList = computed(
  () => codingStore.isFetchingList && !isLoadingMore.value,
);

function getQueryDto(cursor = undefined) {
  return {
    limit: 20,
    cursor,
    type: typeTab.value === "all" ? undefined : typeTab.value,
    from: activeFilters.value.from,
    to: activeFilters.value.to,
    fromMinutes: activeFilters.value.fromMinutes,
    toMinutes: activeFilters.value.toMinutes,
    sort: activeFilters.value.sort || "desc",
  };
}

watch(typeTab, async () => {
  await codingStore.fetchList(getQueryDto());
});

async function handleFilterApply() {
  await codingStore.fetchList(getQueryDto());
}

async function handleLoadMore() {
  if (!codingStore.nextCursor || isLoadingMore.value) return;
  isLoadingMore.value = true;
  try {
    await codingStore.fetchList(getQueryDto(codingStore.nextCursor), true);
  } finally {
    isLoadingMore.value = false;
  }
}

async function handleDeleteSession(codingId) {
  await codingStore.deleteSession(codingId);
  if (selectedRowId.value === codingId) selectedRowId.value = null;
}

onMounted(async () => {
  try {
    await Promise.all([
      codingStore.fetchCurrent(),
      sleepStore.fetchCurrent(),
      codingStore.fetchList(getQueryDto()),
    ]);
    if (completedSessions.value.length > 0) {
      selectedRowId.value = completedSessions.value[0].id;
    }
  } finally {
    loaderStore.finishLoading();
  }
});
</script>

<template>
  <div
    class="min-h-[calc(100vh-5rem)] w-full flex flex-col lg:flex-row lg:items-start"
  >
    <!-- Sticky Left Zone -->
    <StudioLeftPanel page-domain="coding" />

    <!-- Right Zone: Coding Session History Ledger -->
    <section class="flex-1 flex flex-col min-w-0 min-h-[calc(100vh-5rem)]">
      <ViewHeader
        title="Coding"
        :subtitle="`${completedSessions.length} logged deep-work sessions`"
      >
        <template #actions>
          <SegmentedControl v-model="typeTab" :options="typeOptions" />

          <button
            type="button"
            @click="showFilterDrawer = !showFilterDrawer"
            class="h-9 px-3.5 rounded-full border inline-flex items-center gap-2 text-[12.5px] font-medium transition-all duration-150 ease-snappy"
            :class="[
              showFilterDrawer || activeFilterCount > 0
                ? 'bg-surface border-primary/40 text-text-secondary shadow-(--shadow-studio-sm)'
                : 'bg-surface border-hairline text-text-primary hover:text-text-secondary hover:bg-surface-muted/60',
            ]"
          >
            <Icon
              icon="solar:tuning-2-linear"
              class="w-3.5 h-3.5"
              :class="activeFilterCount > 0 ? 'text-primary' : ''"
            />
            <span>Filter</span>
            <span
              v-if="activeFilterCount > 0"
              class="w-5 h-5 rounded-full bg-primary text-surface text-[11px] font-semibold inline-flex items-center justify-center tabular-nums"
            >
              {{ activeFilterCount }}
            </span>
          </button>

          <button
            type="button"
            @click="paletteStore.openCreateCodingModal()"
            class="h-9 px-4 rounded-full bg-text-secondary text-surface shadow-(--shadow-studio-sm) inline-flex items-center gap-1.5 text-[12.5px] font-medium hover:opacity-90 transition-opacity duration-150 ease-snappy"
          >
            <Icon icon="solar:add-square-linear" class="w-4 h-4" />
            <span>Log entry</span>
          </button>
        </template>
      </ViewHeader>

      <CodingFilterBar
        v-model="activeFilters"
        :is-open="showFilterDrawer"
        @apply="handleFilterApply"
        @reset="handleFilterApply"
      />

      <!-- Column Header Strip -->
      <div
        class="w-full border-b border-hairline/75 px-10 lg:px-14 py-3.5 grid grid-cols-[36px_1fr_115px_180px_68px_36px] items-center gap-4 text-[12px] font-medium text-text-primary/70"
      >
        <span class="pl-4">#</span>
        <span>Session</span>
        <span>Track</span>
        <span>Notes</span>
        <span class="text-right">Duration</span>
        <span />
      </div>

      <!-- Ledger Rows with 250ms Weighted Spinner -->
      <div class="flex-1 px-6 lg:px-10 py-6 flex flex-col justify-between">
        <Transition
          mode="out-in"
          enter-active-class="transition-opacity duration-150 ease-[var(--ease-snappy)]"
          enter-from-class="opacity-0"
          leave-active-class="transition-opacity duration-100 ease-[var(--ease-snappy)]"
          leave-to-class="opacity-0"
        >
          <div
            v-if="isFilteringList"
            key="loading"
            class="flex-1 flex items-center justify-center py-28"
          >
            <BaseSpinner size="md" />
          </div>

          <div
            v-else-if="completedSessions.length === 0"
            key="empty"
            class="flex-1 flex flex-col items-center justify-center py-24 text-center"
          >
            <div
              class="w-12 h-12 rounded-full bg-surface-muted flex items-center justify-center mb-3.5 text-text-primary/70"
            >
              <Icon icon="solar:code-square-linear" class="w-5 h-5" />
            </div>
            <p class="text-[15px] font-medium text-text-secondary">
              No coding sessions found
            </p>
            <p class="text-[13px] text-text-primary/75 mt-1">
              Start a live session on the left or log a past entry.
            </p>
          </div>

          <div v-else key="list" class="flex-1 flex flex-col justify-between">
            <div class="space-y-1.5">
              <CodingSessionRow
                v-for="(session, idx) in completedSessions"
                :key="session.id"
                :session="session"
                :index="idx"
                :selected="selectedRowId === session.id"
                @select="selectedRowId = $event"
                @edit-notes="paletteStore.openCodingNotesModal($event)"
                @edit-type="sessionToEdit = $event"
                @delete="handleDeleteSession"
              />
            </div>

            <div
              class="mt-8 pt-5 border-t border-hairline/75 px-4 flex items-center justify-between"
            >
              <span class="text-[12.5px] text-text-primary/75 tabular-nums">
                Showing {{ completedSessions.length }}
                {{ completedSessions.length === 1 ? "record" : "records" }}
              </span>

              <button
                v-if="codingStore.nextCursor"
                type="button"
                :disabled="isLoadingMore"
                @click="handleLoadMore"
                class="h-9 px-4 rounded-full bg-surface border border-hairline shadow-(--shadow-studio-sm) inline-flex items-center gap-2 text-[12.5px] font-medium text-text-secondary hover:bg-surface-muted/70 transition-all duration-150 disabled:opacity-50"
              >
                <BaseSpinner v-if="isLoadingMore" size="sm" />
                <Icon
                  v-else
                  icon="solar:alt-arrow-down-linear"
                  class="w-4 h-4"
                />
                <span>{{
                  isLoadingMore ? "Loading..." : "Load older"
                }}</span>
              </button>

              <span v-else class="text-[12px] text-text-primary/55">
                All records loaded
              </span>
            </div>
          </div>
        </Transition>
      </div>

      <ScrollToTopButton :threshold="360" />
    </section>

    <EditCodingModal :session="sessionToEdit" @close="sessionToEdit = null" />
  </div>
</template>
