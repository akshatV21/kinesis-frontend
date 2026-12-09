<script setup>
defineProps({
  label: {
    type: String,
    required: true,
  },
  active: {
    type: Boolean,
    default: false,
  },
});
</script>

<template>
  <span
    class="inline-flex items-center px-2.5 py-0.5 text-[11.5px] font-medium rounded-full border transition-colors duration-150 ease-(--ease-snappy)"
    :class="[
      active
        ? 'border-primary/25 bg-primary/10 text-primary'
        : 'border-hairline bg-surface-muted/70 text-text-primary',
    ]"
  >
    {{ label }}
  </span>
</template>
