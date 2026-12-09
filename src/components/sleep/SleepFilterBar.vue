<script setup>
import { reactive, computed } from "vue";
import { Icon } from "@iconify/vue";
import { SLEEP_QUALITIES } from "@/stores/useSleepStore";
import {
  toISODateOnly,
  timeStrToMinutes,
  minutesToTimeStr,
} from "@/utils/datetime";

const props = defineProps({
  isOpen: {
    type: Boolean,
    default: false,
  },
  modelValue: {
    type: Object,
    required: true,
  },
});

const emit = defineEmits(["update:modelValue", "apply", "reset"]);

// Local draft state for the filter inputs
const local = reactive({
  quality: props.modelValue.quality || "",
  fromDateStr: props.modelValue.fromDateStr || "",
  toDateStr: props.modelValue.toDateStr || "",
  fromTimeStr:
    props.modelValue.fromMinutes != null
      ? minutesToTimeStr(props.modelValue.fromMinutes)
      : "",
  toTimeStr:
    props.modelValue.toMinutes != null
      ? minutesToTimeStr(props.modelValue.toMinutes)
      : "",
  sort: props.modelValue.sort || "desc",
});

const qualityOptions = [
  { label: "All", value: "" },
  ...SLEEP_QUALITIES.map((q) => ({
    label: q.charAt(0).toUpperCase() + q.slice(1),
    value: q,
  })),
];

const hasActiveFilters = computed(() => {
  return Boolean(
    local.quality ||
    local.fromDateStr ||
    local.toDateStr ||
    local.fromTimeStr ||
    local.toTimeStr ||
    local.sort !== "desc",
  );
});

function buildQueryPayload() {
  // Backend requires `from` to be present if `to` is used
  const effectiveFrom = local.fromDateStr
    ? toISODateOnly(local.fromDateStr)
    : local.toDateStr
      ? "1970-01-01T00:00:00.000Z"
      : undefined;

  const effectiveTo = local.toDateStr
    ? toISODateOnly(local.toDateStr)
    : undefined;

  return {
    quality: local.quality || undefined,
    from: effectiveFrom,
    to: effectiveTo,
    fromDateStr: local.fromDateStr,
    toDateStr: local.toDateStr,
    fromMinutes: local.fromTimeStr
      ? timeStrToMinutes(local.fromTimeStr)
      : undefined,
    toMinutes: local.toTimeStr ? timeStrToMinutes(local.toTimeStr) : undefined,
    sort: local.sort,
  };
}

function handleApply() {
  const payload = buildQueryPayload();
  emit("update:modelValue", payload);
  emit("apply", payload);
}

function handleReset() {
  local.quality = "";
  local.fromDateStr = "";
  local.toDateStr = "";
  local.fromTimeStr = "";
  local.toTimeStr = "";
  local.sort = "desc";

  const payload = buildQueryPayload();
  emit("update:modelValue", payload);
  emit("reset", payload);
}
</script>

<template>
  <div
    class="grid transition-all duration-200 ease-(--ease-snappy) border-b"
    :class="
      isOpen
        ? 'grid-rows-[1fr] opacity-100 border-hairline/80 bg-surface/75'
        : 'grid-rows-[0fr] opacity-0 border-transparent pointer-events-none'
    "
  >
    <div class="overflow-hidden">
      <div class="px-6 lg:px-10 py-6 space-y-5">
        <!-- Row 1: Quality Pills & Sort Direction -->
        <div class="flex flex-wrap items-center justify-between gap-4">
          <div class="space-y-2">
            <span class="block text-[12px] font-medium text-text-secondary">
              Recovery quality
            </span>
            <div class="inline-flex flex-wrap items-center gap-1.5">
              <button
                v-for="opt in qualityOptions"
                :key="opt.value"
                type="button"
                @click="
                  local.quality = opt.value;
                  handleApply();
                "
                class="h-8 px-3.5 rounded-full border text-[12.5px] font-medium transition-all duration-150 ease-(--ease-snappy)"
                :class="[
                  local.quality === opt.value
                    ? 'bg-text-secondary text-surface border-text-secondary shadow-(--shadow-studio-sm)'
                    : 'bg-surface border-hairline text-text-primary hover:text-text-secondary hover:bg-surface-muted/60',
                ]"
              >
                {{ opt.label }}
              </button>
            </div>
          </div>

          <!-- Sort Order Toggle -->
          <div class="space-y-2">
            <span class="block text-[12px] font-medium text-text-secondary">
              Sort order
            </span>
            <div
              class="inline-flex items-center p-1 rounded-full border border-hairline/80 bg-surface-muted/80"
            >
              <button
                type="button"
                @click="
                  local.sort = 'desc';
                  handleApply();
                "
                class="h-7 px-3 rounded-full text-[12px] font-medium flex items-center gap-1.5 transition-all duration-150"
                :class="
                  local.sort === 'desc'
                    ? 'bg-text-secondary text-surface shadow-(--shadow-studio-sm)'
                    : 'text-text-primary hover:text-text-secondary'
                "
              >
                <Icon
                  icon="solar:sort-from-top-to-bottom-linear"
                  class="w-3.5 h-3.5"
                />
                <span>Newest</span>
              </button>
              <button
                type="button"
                @click="
                  local.sort = 'asc';
                  handleApply();
                "
                class="h-7 px-3 rounded-full text-[12px] font-medium flex items-center gap-1.5 transition-all duration-150"
                :class="
                  local.sort === 'asc'
                    ? 'bg-text-secondary text-surface shadow-(--shadow-studio-sm)'
                    : 'text-text-primary hover:text-text-secondary'
                "
              >
                <Icon
                  icon="solar:sort-from-bottom-to-top-linear"
                  class="w-3.5 h-3.5"
                />
                <span>Oldest</span>
              </button>
            </div>
          </div>
        </div>

        <!-- Row 2: Date Range & Minutes-from-Midnight Bounds -->
        <div
          class="pt-4 border-t border-hairline/70 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end"
        >
          <div>
            <label
              class="block text-[12px] font-medium text-text-secondary mb-1.5"
            >
              From date
            </label>
            <input
              v-model="local.fromDateStr"
              type="date"
              class="w-full h-9 px-3 rounded-xl bg-surface border border-hairline font-mono text-[12px] text-text-secondary focus:outline-none focus:border-text-secondary/50"
            />
          </div>

          <div>
            <label
              class="block text-[12px] font-medium text-text-secondary mb-1.5"
            >
              To date
            </label>
            <input
              v-model="local.toDateStr"
              type="date"
              class="w-full h-9 px-3 rounded-xl bg-surface border border-hairline font-mono text-[12px] text-text-secondary focus:outline-none focus:border-text-secondary/50"
            />
          </div>

          <div>
            <label
              class="block text-[12px] font-medium text-text-secondary mb-1.5"
            >
              Slept after (IST)
            </label>
            <input
              v-model="local.fromTimeStr"
              type="time"
              class="w-full h-9 px-3 rounded-xl bg-surface border border-hairline font-mono text-[12px] text-text-secondary focus:outline-none focus:border-text-secondary/50"
            />
          </div>

          <div>
            <label
              class="block text-[12px] font-medium text-text-secondary mb-1.5"
            >
              Woke before (IST)
            </label>
            <input
              v-model="local.toTimeStr"
              type="time"
              class="w-full h-9 px-3 rounded-xl bg-surface border border-hairline font-mono text-[12px] text-text-secondary focus:outline-none focus:border-text-secondary/50"
            />
          </div>

          <!-- Filter Actions -->
          <div class="flex items-center justify-end gap-2">
            <button
              v-if="hasActiveFilters"
              type="button"
              @click="handleReset"
              class="h-9 px-3.5 rounded-full border border-hairline bg-surface text-[12.5px] font-medium text-text-primary hover:text-primary hover:border-primary/40 transition-colors duration-150"
            >
              Reset
            </button>

            <button
              type="button"
              @click="handleApply"
              class="h-9 px-4 rounded-full bg-text-secondary text-surface text-[12.5px] font-medium hover:opacity-90 transition-opacity duration-150 shadow-(--shadow-studio-sm)"
            >
              Apply
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
