<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from "vue";
import { Icon } from "@iconify/vue";
import {
  formatArchivalDate,
  minutesToTimeStr,
  calculateSessionDuration,
  formatDuration,
} from "@/utils/datetime";

const props = defineProps({
  session: { type: Object, required: true },
  index: { type: Number, required: true },
  selected: { type: Boolean, default: false },
});

const emit = defineEmits(["select", "edit-notes", "edit-type", "delete"]);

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

const timeWindowLabel = computed(() => {
  const start = minutesToTimeStr(props.session.fromMinutes);
  const end = minutesToTimeStr(props.session.toMinutes);
  const crossDay = props.session.fromDate !== props.session.toDate;
  return `${start} → ${end} IST${crossDay ? " (+1d)" : ""}`;
});

const hasNotes = computed(() =>
  Boolean(props.session.notes && props.session.notes.trim().length > 0),
);

const typeConfig = computed(() => {
  if (props.session.type === "personal") {
    return {
      label: "Personal",
      icon: "solar:code-circle-linear",
      dot: "bg-accent-teal",
      badge: "border-accent-teal/25 text-accent-teal bg-accent-teal/10",
    };
  }
  return {
    label: "Work",
    icon: "solar:case-minimalistic-linear",
    dot: "bg-primary",
    badge: "border-hairline text-text-secondary bg-surface-muted/80",
  };
});

function toggleMenu() {
  menuOpen.value = !menuOpen.value;
  if (!menuOpen.value) confirmDelete.value = false;
}

function handleEditNotes() {
  menuOpen.value = false;
  emit("edit-notes", props.session);
}

function handleEditType() {
  menuOpen.value = false;
  emit("edit-type", props.session);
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
    class="group relative px-4 py-3.5 rounded-2xl border grid grid-cols-[36px_1fr_115px_180px_68px_36px] items-center gap-4 transition-all duration-150 ease-(--ease-snappy) clickable select-none"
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

    <!-- Col 2: Icon Tile + Date & IST Window -->
    <div class="flex items-center gap-3.5 min-w-0">
      <div
        class="w-10 h-10 rounded-full bg-surface-muted/80 text-text-secondary flex items-center justify-center shrink-0"
      >
        <Icon :icon="typeConfig.icon" class="w-4 h-4" />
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

    <!-- Col 3: Track Type Badge -->
    <div>
      <span
        class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[11.5px] font-medium"
        :class="typeConfig.badge"
      >
        <span class="w-1.5 h-1.5 rounded-full" :class="typeConfig.dot" />
        <span>{{ typeConfig.label }}</span>
      </span>
    </div>

    <!-- Col 4: Notes Preview (Clicking directly opens the full-screen Markdown editor) -->
    <div class="min-w-0" @click.stop="handleEditNotes">
      <button
        type="button"
        class="w-full text-left flex items-center gap-1.5 text-[12.5px] truncate transition-colors duration-120"
        :class="
          hasNotes
            ? 'text-text-primary hover:text-text-secondary'
            : 'text-text-primary/45 hover:text-text-primary/80'
        "
        :title="
          hasNotes ? 'Open notes in Markdown editor' : 'Add Markdown notes'
        "
      >
        <Icon
          icon="solar:document-text-linear"
          class="w-4 h-4 shrink-0 opacity-75"
        />
        <span class="truncate">{{
          hasNotes ? session.notes : "Add notes..."
        }}</span>
      </button>
    </div>

    <!-- Col 5: Duration -->
    <div
      class="font-mono tabular-nums text-[13px] font-medium text-text-secondary text-right"
    >
      {{ formattedDuration }}
    </div>

    <!-- Col 6: Action Menu -->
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
            @click="handleEditNotes"
            class="w-full px-3 py-2 rounded-xl text-left text-[12.5px] font-medium text-text-secondary hover:bg-surface-muted/70 flex items-center gap-2 transition-colors duration-100"
          >
            <Icon
              icon="solar:document-text-linear"
              class="w-4 h-4 text-text-primary"
            />
            <span>Edit notes</span>
          </button>

          <button
            type="button"
            @click="handleEditType"
            class="w-full px-3 py-2 rounded-xl text-left text-[12.5px] font-medium text-text-secondary hover:bg-surface-muted/70 flex items-center gap-2 transition-colors duration-100"
          >
            <Icon
              icon="solar:tag-horizontal-linear"
              class="w-4 h-4 text-text-primary"
            />
            <span>Change track</span>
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
