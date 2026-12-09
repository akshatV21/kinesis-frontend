<script setup>
import { ref, onMounted, onBeforeUnmount } from "vue";
import { Icon } from "@iconify/vue";

const props = defineProps({
  threshold: {
    type: Number,
    default: 360,
  },
});

const isVisible = ref(false);

function handleScroll() {
  isVisible.value = window.scrollY > props.threshold;
}

function scrollToTop() {
  window.scrollTo({
    top: 0,
    behavior: "smooth",
  });
}

onMounted(() => {
  window.addEventListener("scroll", handleScroll, { passive: true });
  handleScroll();
});

onBeforeUnmount(() => {
  window.removeEventListener("scroll", handleScroll);
});
</script>

<template>
  <Transition
    enter-active-class="transition-all duration-150 ease-[var(--ease-snappy)]"
    enter-from-class="opacity-0 translate-y-2"
    leave-active-class="transition-all duration-120 ease-[var(--ease-snappy)]"
    leave-to-class="opacity-0 translate-y-2"
  >
    <button
      v-if="isVisible"
      type="button"
      @click="scrollToTop"
      class="fixed bottom-22 right-8 lg:right-12 z-30 w-10 h-10 rounded-full bg-surface/95 backdrop-blur-md border border-hairline shadow-(--shadow-studio) inline-flex items-center justify-center text-text-secondary hover:bg-text-secondary hover:text-surface hover:border-text-secondary transition-all duration-150 select-none focus:outline-none"
      title="Return to top"
      aria-label="Scroll to top"
    >
      <Icon icon="solar:arrow-up-linear" class="w-4 h-4" />
    </button>
  </Transition>
</template>
