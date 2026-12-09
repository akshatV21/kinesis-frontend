<script setup>
import { Icon } from "@iconify/vue";
import { useToastStore } from "@/stores/useToastStore";

const toastStore = useToastStore();

const typeConfig = {
  success: {
    icon: "solar:check-circle-linear",
    iconClass: "text-accent-teal",
    iconBgClass: "bg-accent-teal/12",
    badgeClass: "border-accent-teal/25 bg-accent-teal/10 text-accent-teal",
  },
  error: {
    icon: "solar:danger-circle-linear",
    iconClass: "text-primary",
    iconBgClass: "bg-primary/12",
    badgeClass: "border-primary/25 bg-primary/10 text-primary",
  },
  info: {
    icon: "solar:info-circle-linear",
    iconClass: "text-text-secondary",
    iconBgClass: "bg-surface-muted",
    badgeClass: "border-hairline bg-surface-muted/80 text-text-secondary",
  },
};
</script>

<template>
  <Teleport to="body">
    <div
      class="fixed bottom-6 left-1/2 -translate-x-1/2 z-[60] w-full max-w-[420px] px-4 pointer-events-none flex flex-col items-center gap-2.5 select-none"
      aria-live="polite"
      aria-atomic="false"
    >
      <TransitionGroup
        enter-active-class="transition-all duration-200 ease-[var(--ease-snappy)]"
        enter-from-class="opacity-0 translate-y-3"
        leave-active-class="transition-all duration-150 ease-[var(--ease-snappy)]"
        leave-to-class="opacity-0 translate-y-2"
        move-class="transition-transform duration-200 ease-[var(--ease-snappy)]"
      >
        <div
          v-for="toast in toastStore.toasts"
          :key="toast.id"
          @mouseenter="toastStore.pauseToast(toast.id)"
          @mouseleave="toastStore.resumeToast(toast.id)"
          class="pointer-events-auto w-full rounded-2xl bg-surface/95 backdrop-blur-md border border-hairline shadow-(--shadow-studio) px-4 py-3.5 flex items-center justify-between gap-3"
        >
          <!-- Icon + Title & Subtitle -->
          <div class="flex items-center gap-3 min-w-0">
            <div
              class="w-7 h-7 rounded-full flex items-center justify-center shrink-0"
              :class="(typeConfig[toast.type] || typeConfig.info).iconBgClass"
            >
              <Icon
                :icon="(typeConfig[toast.type] || typeConfig.info).icon"
                class="w-4 h-4"
                :class="(typeConfig[toast.type] || typeConfig.info).iconClass"
              />
            </div>

            <div class="min-w-0">
              <div
                class="text-[13px] leading-[18px] font-medium text-text-secondary truncate"
              >
                {{ toast.title }}
              </div>
              <div
                v-if="toast.message"
                class="text-[12px] leading-[16px] text-text-primary/80 truncate mt-0.5"
              >
                {{ toast.message }}
              </div>
            </div>
          </div>

          <!-- Right: Pill Badge + Close Button -->
          <div class="flex items-center gap-1.5 shrink-0">
            <span
              class="text-[10px] font-medium px-2 py-0.5 rounded-full border"
              :class="(typeConfig[toast.type] || typeConfig.info).badgeClass"
            >
              {{ toast.code }}
            </span>

            <button
              type="button"
              @click="toastStore.removeToast(toast.id)"
              class="w-7 h-7 rounded-full text-text-primary/60 hover:text-text-secondary hover:bg-surface-muted/80 flex items-center justify-center transition-colors duration-120 focus:outline-none"
              aria-label="Close notification"
            >
              <Icon icon="solar:close-circle-linear" class="w-4 h-4" />
            </button>
          </div>
        </div>
      </TransitionGroup>
    </div>
  </Teleport>
</template>
