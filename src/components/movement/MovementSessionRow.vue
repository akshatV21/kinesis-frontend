<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from "vue";
import { Icon } from "@iconify/vue";
import {
  formatArchivalDate,
  minutesToTimeStr,
  calculateSessionDuration,
  formatDuration,
  formatDistance,
  formatSteps,
  formatPace,
} from "@/utils/datetime";

const props = defineProps({
  session: { type: Object, required: true },
  index: { type: Number, required: true },
  selected: { type: Boolean, default: false },
});

const emit = defineEmits(["select", "edit", "delete"]);

const menuOpen = ref(false);
const confirmDelete = ref(false);
const menuRef = ref(null);

const formattedIndex = computed(() => String(props.index + 1).padStart(2, "0"));

const durationMinutes = computed(() =>
  calculateSessionDuration(
    props.session.fromDate,
    props.session.fromMinutes,
    props.session.toDate,
    props.session.toMinutes,
  ),
);

const formattedDuration = computed(() =>
  formatDuration(durationMinutes.value, "clock"),
);
const paceLabel = computed(() =>
  formatPace(props.session.distance, durationMinutes.value),
);

const timeWindowLabel = computed(() => {
  const start = minutesToTimeStr(props.session.fromMinutes);
  const end = minutesToTimeStr(props.session.toMinutes);
  const crossDay = props.session.fromDate !== props.session.toDate;
  return `${start} → ${end} IST${crossDay ? " (+1d)" : ""}`;
});

const modeConfig = computed(() => {
  const map = {
    run: {
      label: "Run",
      icon: "solar:running-round-linear",
      dot: "bg-primary",
      badge: "border-primary/25 text-primary bg-primary/10",
    },
    mixed: {
      label: "Mixed",
      icon: "solar:hiking-linear",
      dot: "bg-tertiary",
      badge: "border-tertiary/25 text-tertiary bg-tertiary/10",
    },
    walk: {
      label: "Walk",
      icon: "solar:walking-round-linear",
      dot: "bg-accent-teal",
      badge: "border-accent-teal/25 text-accent-teal bg-accent-teal/10",
    },
  };
  return map[props.session.mode] || map.walk;
});

function toggleMenu() {
  menuOpen.value = !menuOpen.value;
  if (!menuOpen.value) confirmDelete.value = false;
}

function handleEdit() {
  menuOpen.value = false;
  emit("edit", props.session);
}

function handleDelete() {
  if (!confirmDelete.value) {
    confirmDelete.value = true;
    return;
  }
  menuOpen.value = false;
  confirmDelete.value = false;
  emit("delete", props.session.id);
}

function handleClickOutside(e) {
  if (menuOpen.value && menuRef.value && !menuRef.value.contains(e.target)) {
    menuOpen.value = false;
    confirmDelete.value = false;
  }
}

onMounted(() => document.addEventListener("mousedown", handleClickOutside));
onBeforeUnmount(() =>
  document.removeEventListener("mousedown", handleClickOutside),
);
</script>

<template>
  <div
    @click="emit('select', session.id)"
    class="group relative px-4 py-3.5 rounded-2xl border grid grid-cols-[36px_1fr_105px_125px_95px_64px_36px] items-center gap-4 transition-all duration-150 ease-(--ease-snappy) clickable select-none"
    :class="[
      selected || menuOpen
        ? 'bg-surface border-hairline shadow-(--shadow-studio-sm)'
        : 'bg-transparent border-transparent hover:bg-surface/80 hover:border-hairline/70',
      session._syncing ? 'opacity-60' : 'opacity-100',
    ]"
  >
    <!-- Col 1: Index -->
    <div class="flex items-center">
      <Icon
        v-if="selected"
        icon="solar:soundwave-linear"
        class="w-4 h-4 text-primary"
      />
      <span
        v-else
        class="font-mono tabular-nums text-[12px] text-text-primary/70 group-hover:text-text-secondary"
      >
        {{ formattedIndex }}
      </span>
    </div>

    <!-- Col 2: Icon Tile + Date & Window -->
    <div class="flex items-center gap-3.5 min-w-0">
      <div
        class="w-10 h-10 rounded-full bg-surface-muted/80 text-text-secondary flex items-center justify-center shrink-0"
      >
        <Icon :icon="modeConfig.icon" class="w-4 h-4" />
      </div>

      <div class="min-w-0">
        <div
          class="text-[14px] leading-[19px] font-medium text-text-secondary truncate"
        >
          {{ formatArchivalDate(session.toDate || session.fromDate) }}
        </div>
        <div
          class="font-mono tabular-nums text-[11.5px] leading-[16px] text-text-primary/75 truncate mt-0.5"
        >
          {{ timeWindowLabel }}
        </div>
      </div>
    </div>

    <!-- Col 3: Mode Badge -->
    <div>
      <span
        class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[11.5px] font-medium"
        :class="modeConfig.badge"
      >
        <span class="w-1.5 h-1.5 rounded-full" :class="modeConfig.dot" />
        <span>{{ modeConfig.label }}</span>
      </span>
    </div>

    <!-- Col 4: Distance & Computed Pace -->
    <div class="min-w-0">
      <div
        class="font-mono tabular-nums text-[12.5px] font-medium text-text-secondary truncate"
      >
        {{ formatDistance(session.distance) }}
      </div>
      <div
        v-if="paceLabel"
        class="font-mono tabular-nums text-[11px] text-text-primary/65 truncate"
      >
        {{ paceLabel }}
      </div>
    </div>

    <!-- Col 5: Steps -->
    <div class="font-mono tabular-nums text-[12.5px] text-text-primary/90 truncate">
      {{ formatSteps(session.steps) }}
    </div>

    <!-- Col 6: Duration -->
    <div
      class="font-mono tabular-nums text-[13px] font-medium text-text-secondary text-right"
    >
      {{ formattedDuration }}
    </div>

    <!-- Col 7: Action Menu -->
    <div ref="menuRef" class="relative flex justify-end" @click.stop>
      <button
        type="button"
        @click="toggleMenu"
        class="w-8 h-8 rounded-full border flex items-center justify-center transition-all duration-120"
        :class="
          menuOpen
            ? 'bg-surface-muted border-hairline text-text-secondary opacity-100'
            : 'border-transparent text-text-primary/60 opacity-0 group-hover:opacity-100 focus:opacity-100 hover:bg-surface-muted hover:text-text-secondary'
        "
        aria-label="Session actions"
      >
        <Icon icon="solar:menu-dots-linear" class="w-4 h-4" />
      </button>

      <Transition
        enter-active-class="transition-all duration-150 ease-(--ease-snappy)"
        enter-from-class="opacity-0 -translate-y-1"
        leave-active-class="transition-all duration-100 ease-(--ease-snappy)"
        leave-to-class="opacity-0 -translate-y-1"
      >
        <div
          v-if="menuOpen"
          class="absolute right-0 top-9 z-30 w-44 p-1.5 rounded-2xl bg-surface border border-hairline shadow-(--shadow-studio) flex flex-col gap-0.5"
        >
          <button
            type="button"
            @click="handleEdit"
            class="w-full px-3 py-2 rounded-xl text-left text-[12.5px] font-medium text-text-secondary hover:bg-surface-muted/70 flex items-center gap-2 transition-colors duration-100"
          >
            <Icon
              icon="solar:pen-new-square-linear"
              class="w-4 h-4 text-text-primary"
            />
            <span>Edit session</span>
          </button>

          <div class="h-px w-full bg-border-hairline/60 my-0.5" />

          <button
            type="button"
            @click="handleDelete"
            class="w-full px-3 py-2 rounded-xl text-left text-[12.5px] font-medium flex items-center gap-2 transition-colors duration-100"
            :class="
              confirmDelete
                ? 'bg-primary text-surface'
                : 'text-primary hover:bg-primary/[0.08]'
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
            <span>{{
              confirmDelete ? "Confirm delete?" : "Delete session"
            }}</span>
          </button>
        </div>
      </Transition>
    </div>
  </div>
</template>
