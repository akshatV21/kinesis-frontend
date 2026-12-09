import { defineStore } from "pinia";
import { ref } from "vue";

const MAX_VISIBLE_TOASTS = 4;
const DEFAULT_DURATION_MS = 3800;

export const useToastStore = defineStore("toast", () => {
  const toasts = ref([]);
  const timers = new Map();

  function removeToast(id) {
    if (timers.has(id)) {
      clearTimeout(timers.get(id).timeoutId);
      timers.delete(id);
    }
    toasts.value = toasts.value.filter((t) => t.id !== id);
  }

  function startTimer(id, duration) {
    if (duration <= 0) return;
    const startedAt = performance.now();
    const timeoutId = setTimeout(() => {
      removeToast(id);
    }, duration);

    timers.set(id, { timeoutId, startedAt, remaining: duration });
  }

  function pauseToast(id) {
    const record = timers.get(id);
    if (!record) return;
    clearTimeout(record.timeoutId);
    const elapsed = performance.now() - record.startedAt;
    record.remaining = Math.max(800, record.remaining - elapsed);
  }

  function resumeToast(id) {
    const record = timers.get(id);
    if (!record) return;
    startTimer(id, record.remaining);
  }

  function addToast({
    type = "success",
    title,
    message = "",
    code = "",
    duration = DEFAULT_DURATION_MS,
  }) {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

    const newToast = {
      id,
      type, // 'success' | 'error' | 'info'
      title,
      message,
      code: code || (type === "error" ? "ERR" : type === "info" ? "SYS" : "OK"),
    };

    // Add to end so newest toast sits at the bottom of the stack
    toasts.value.push(newToast);

    // Cap visible stack size so screen never overflows
    if (toasts.value.length > MAX_VISIBLE_TOASTS) {
      const oldest = toasts.value[0];
      if (oldest) removeToast(oldest.id);
    }

    startTimer(id, duration);
    return id;
  }

  function success(title, message = "", code = "OK") {
    return addToast({ type: "success", title, message, code });
  }

  function error(title, message = "", code = "ERR") {
    return addToast({ type: "error", title, message, code, duration: 5000 });
  }

  function info(title, message = "", code = "SYS") {
    return addToast({ type: "info", title, message, code });
  }

  return {
    toasts,
    addToast,
    removeToast,
    pauseToast,
    resumeToast,
    success,
    error,
    info,
  };
});
