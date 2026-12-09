<script setup>
defineProps({
  options: {
    type: Array,
    required: true,
  },
  modelValue: {
    type: String,
    required: true,
  },
});

defineEmits(["update:modelValue"]);
</script>

<template>
  <div
    class="inline-flex items-center p-1 rounded-full border border-hairline/80 bg-surface-muted/80"
    role="tablist"
  >
    <button
      v-for="option in options"
      :key="option.value"
      type="button"
      role="tab"
      :aria-selected="modelValue === option.value"
      @click="$emit('update:modelValue', option.value)"
      class="px-4 py-1.5 text-[12.5px] leading-4 font-medium rounded-full transition-all duration-150 ease-(--ease-snappy)"
      :class="[
        modelValue === option.value
          ? 'bg-text-secondary text-surface shadow-(--shadow-studio-sm)'
          : 'text-text-primary hover:text-text-secondary',
      ]"
    >
      {{ option.label }}
    </button>
  </div>
</template>
