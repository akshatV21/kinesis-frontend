<script setup>
import { usePageLoaderStore } from "@/stores/usePageLoader";
import BaseSpinner from "@/components/ui/BaseSpinner.vue";

const loaderStore = usePageLoaderStore();
</script>

<template>
  <Transition
    enter-active-class="transition-opacity duration-75 ease-[var(--ease-snappy)]"
    enter-from-class="opacity-0"
    leave-active-class="transition-opacity duration-200 ease-[var(--ease-snappy)]"
    leave-to-class="opacity-0"
  >
    <div
      v-if="loaderStore.isLoading"
      class="fixed inset-0 z-50 w-screen h-screen bg-background/95 backdrop-blur-[2px] flex items-center justify-center select-none"
    >
      <BaseSpinner size="md" />
    </div>
  </Transition>
</template>
