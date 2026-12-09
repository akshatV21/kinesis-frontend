import { defineStore } from "pinia";
import { ref } from "vue";

const MIN_DISPLAY_MS = 500;

export const usePageLoaderStore = defineStore("pageLoader", () => {
  // True by default so initial page load shows the overlay immediately
  const isLoading = ref(true);
  const startedAt = ref(performance.now());
  let hideTimeoutId = null;

  function startLoading() {
    if (hideTimeoutId) {
      clearTimeout(hideTimeoutId);
      hideTimeoutId = null;
    }
    startedAt.value = performance.now();
    isLoading.value = true;
  }

  function finishLoading() {
    const elapsed = performance.now() - startedAt.value;
    const remaining = Math.max(0, MIN_DISPLAY_MS - elapsed);

    if (hideTimeoutId) clearTimeout(hideTimeoutId);

    hideTimeoutId = setTimeout(() => {
      isLoading.value = false;
      hideTimeoutId = null;
    }, remaining);
  }

  return {
    isLoading,
    startLoading,
    finishLoading,
  };
});
