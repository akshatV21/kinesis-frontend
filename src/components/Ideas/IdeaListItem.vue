<script setup>
import { ref, computed } from "vue";
import { Icon } from "@iconify/vue";
import { formatArchivalDate } from "@/utils/datetime";

const props = defineProps({
  item: {
    type: Object,
    required: true,
  },
  index: {
    type: Number,
    required: true,
  },
  selected: {
    type: Boolean,
    default: false,
  },
});

const emit = defineEmits(["select", "delete"]);

const confirmDelete = ref(false);
let resetTimer = null;

const formattedIndex = computed(() => String(props.index + 1).padStart(2, "0"));

const snippet = computed(() => {
  const raw = (props.item.idea || "")
    .replace(/[#>*`~_\-\[\]]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return raw || "Empty draft...";
});

function handleDeleteClick() {
  if (!confirmDelete.value) {
    confirmDelete.value = true;
    if (resetTimer) clearTimeout(resetTimer);
    resetTimer = setTimeout(() => {
      confirmDelete.value = false;
    }, 3000);
    return;
  }

  if (resetTimer) clearTimeout(resetTimer);
  confirmDelete.value = false;
  emit("delete", props.item.id);
}
</script>

<template>
  <div
    @click="emit('select', item.id)"
    class="group relative px-3.5 py-3 rounded-2xl border transition-all duration-150 ease-(--ease-snappy) clickable select-none"
    :class="[
      selected
        ? 'bg-text-secondary text-surface border-text-secondary shadow-(--shadow-studio-sm)'
        : 'bg-transparent border-transparent hover:bg-surface-muted/65',
      item._syncing ? 'opacity-60' : 'opacity-100',
    ]"
  >
    <div class="flex items-start justify-between gap-2.5">
      <div class="flex items-start gap-2.5 min-w-0">
        <!-- Index / Active Marker -->
        <div class="pt-0.5 w-5 shrink-0 flex items-center">
          <Icon
            v-if="selected"
            icon="solar:document-text-linear"
            class="w-3.5 h-3.5 text-surface/80"
          />
          <span
            v-else
            class="font-mono tabular-nums text-[11px] text-text-primary/60 group-hover:text-text-secondary transition-colors"
          >
            {{ formattedIndex }}
          </span>
        </div>

        <!-- Title & Preview Snippet -->
        <div class="min-w-0">
          <div
            class="text-[13.5px] leading-[18px] font-medium truncate"
            :class="selected ? 'text-surface' : 'text-text-secondary'"
          >
            {{ item.title || "Untitled" }}
          </div>
          <div
            class="text-[12px] leading-[16px] truncate mt-0.5"
            :class="selected ? 'text-surface/75' : 'text-text-primary/75'"
          >
            {{ snippet }}
          </div>
        </div>
      </div>

      <!-- Right Slot: Date normally, Delete Shortcut on Hover / Confirm -->
      <div
        class="shrink-0 flex items-center justify-end min-w-[68px] pt-0.5"
        @click.stop
      >
        <span
          class="text-[11px] tabular-nums transition-opacity duration-100"
          :class="[
            confirmDelete ? 'hidden' : 'group-hover:hidden',
            selected ? 'text-surface/65' : 'text-text-primary/55',
          ]"
        >
          {{ formatArchivalDate(item.createdAt) }}
        </span>

        <button
          type="button"
          @click="handleDeleteClick"
          class="h-7 rounded-full items-center justify-center gap-1 transition-all duration-120"
          :class="[
            confirmDelete
              ? 'inline-flex px-2.5 bg-primary text-surface shadow-(--shadow-studio-sm)'
              : selected
                ? 'hidden group-hover:inline-flex w-7 bg-surface/15 text-surface/85 hover:bg-primary hover:text-surface'
                : 'hidden group-hover:inline-flex w-7 bg-surface border border-hairline text-text-primary/75 hover:text-primary hover:border-primary/50',
          ]"
          :title="
            confirmDelete ? 'Click again to confirm deletion' : 'Delete note'
          "
        >
          <Icon
            :icon="
              confirmDelete
                ? 'solar:danger-triangle-linear'
                : 'solar:trash-bin-minimalistic-linear'
            "
            class="w-3.5 h-3.5"
          />
          <span v-if="confirmDelete" class="text-[11px] font-medium">
            Delete?
          </span>
        </button>
      </div>
    </div>
  </div>
</template>
