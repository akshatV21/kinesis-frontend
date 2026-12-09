<script setup>
import { Icon } from "@iconify/vue";
import BaseSpinner from "@/components/ui/BaseSpinner.vue";

defineProps({
  type: {
    type: String,
    default: "button",
  },
  variant: {
    type: String,
    default: "primary", // 'primary' | 'surface' | 'ghost'
  },
  loading: {
    type: Boolean,
    default: false,
  },
  success: {
    type: Boolean,
    default: false,
  },
  disabled: {
    type: Boolean,
    default: false,
  },
  fullWidth: {
    type: Boolean,
    default: false,
  },
  icon: {
    type: String,
    default: "",
  },
});
</script>

<template>
  <button
    :type="type"
    :disabled="disabled || loading || success"
    class="relative inline-grid items-center justify-items-center h-10 px-5 rounded-full text-[13px] font-medium border transition-all duration-150 ease-(--ease-snappy) select-none focus:outline-none"
    :class="[
      fullWidth ? 'w-full' : '',
      success
        ? 'bg-accent-teal text-surface border-accent-teal shadow-(--shadow-studio-sm)'
        : variant === 'primary'
          ? 'bg-text-secondary text-surface border-text-secondary hover:opacity-90 shadow-(--shadow-studio-sm) disabled:opacity-55 disabled:hover:opacity-55'
          : variant === 'surface'
            ? 'bg-surface text-text-secondary border-hairline hover:bg-surface-muted/70 shadow-(--shadow-studio-sm) disabled:opacity-50'
            : 'bg-transparent text-text-primary border-transparent hover:text-text-secondary hover:bg-surface-muted/60 disabled:opacity-50',
    ]"
  >
    <!-- Default Content Layer (Maintains width even when invisible) -->
    <span
      class="col-start-1 row-start-1 inline-flex items-center gap-2 transition-opacity duration-120"
      :class="
        loading || success ? 'opacity-0 pointer-events-none' : 'opacity-100'
      "
    >
      <Icon v-if="icon" :icon="icon" class="w-4 h-4" />
      <slot />
    </span>

    <!-- Loading Layer -->
    <span
      v-if="loading"
      class="col-start-1 row-start-1 inline-flex items-center gap-2 text-surface"
    >
      <BaseSpinner
        size="sm"
        class="[&_circle]:text-surface/30 [&_path]:text-surface"
      />
      <span class="text-[12.5px] font-medium">
        <slot name="loading">Authenticating</slot>
      </span>
    </span>

    <!-- Success Layer -->
    <span
      v-else-if="success"
      class="col-start-1 row-start-1 inline-flex items-center gap-2 text-surface"
    >
      <Icon icon="solar:check-circle-linear" class="w-4 h-4" />
      <span class="text-[12.5px] font-medium">
        <slot name="success">Access Granted</slot>
      </span>
    </span>
  </button>
</template>
