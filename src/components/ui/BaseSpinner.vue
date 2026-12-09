<script setup>
defineProps({
  size: {
    type: String,
    default: "md", // 'sm' | 'md' | 'lg'
  },
  label: {
    type: String,
    default: "",
  },
});

const sizeClasses = {
  sm: "w-4 h-4",
  md: "w-7 h-7",
  lg: "w-10 h-10",
};
</script>

<template>
  <div
    class="inline-flex flex-col items-center justify-center gap-3"
    role="status"
    aria-live="polite"
  >
    <svg
      :class="[sizeClasses[size] || sizeClasses.md, 'animate-spin']"
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <!-- Subtle Hairline Track -->
      <circle
        cx="12"
        cy="12"
        r="9.5"
        stroke="currentColor"
        stroke-width="2"
        class="text-border-hairline/70"
      />
      <!-- Charcoal Rotating Arc -->
      <path
        d="M21.5 12C21.5 6.75329 17.2467 2.5 12 2.5"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        class="text-text-secondary"
      />
    </svg>

    <span
      v-if="label"
      class="text-[12.5px] font-medium text-text-primary/80"
    >
      {{ label }}
    </span>
  </div>
</template>
