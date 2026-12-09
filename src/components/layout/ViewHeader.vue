<script setup>
defineProps({
  title: {
    type: String,
    required: true,
  },
  subtitle: {
    type: String,
    required: true,
  },
});
</script>

<template>
  <div
    class="w-full border-b border-hairline/80 px-6 lg:px-10 py-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
  >
    <div class="space-y-1">
      <h1
        class="text-[24px] leading-[30px] font-semibold tracking-[-0.025em] text-text-secondary"
      >
        {{ title }}
      </h1>
      <p class="text-[13.5px] leading-[20px] text-text-primary/85">
        {{ subtitle }}
      </p>
    </div>

    <div v-if="$slots.actions" class="flex items-center gap-3">
      <slot name="actions" />
    </div>
  </div>
</template>
