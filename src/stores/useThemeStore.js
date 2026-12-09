import { defineStore } from "pinia";
import { ref, computed } from "vue";
import {
  THEMES,
  DEFAULT_THEME_ID,
  THEME_STORAGE_KEY,
} from "@/constants/themes";

function normalizeThemeId(id) {
  if (typeof id === "string" && (id === "dark" || id.endsWith("-dark"))) {
    return "dark";
  }
  return DEFAULT_THEME_ID;
}

export const useThemeStore = defineStore("theme", () => {
  const savedId = localStorage.getItem(THEME_STORAGE_KEY);
  const initialId = savedId ? normalizeThemeId(savedId) : DEFAULT_THEME_ID;

  const activeThemeId = ref(initialId);
  const previewThemeId = ref(null);
  const isSelectorOpen = ref(false);

  const currentAppliedId = computed(
    () => previewThemeId.value || activeThemeId.value,
  );

  const activeTheme = computed(
    () => THEMES.find((t) => t.id === activeThemeId.value) || THEMES[0],
  );

  const isDark = computed(() => activeThemeId.value === "dark");

  function applyThemeToDOM(themeId) {
    const normalizedId = normalizeThemeId(themeId);
    const theme = THEMES.find((t) => t.id === normalizedId) || THEMES[0];
    const root = document.documentElement;

    Object.entries(theme.colors).forEach(([cssVar, value]) => {
      root.style.setProperty(cssVar, value);
    });

    root.style.setProperty("color-scheme", theme.mode);
    root.setAttribute("data-theme", theme.id);
    root.setAttribute("data-mode", theme.mode);
  }

  function initTheme() {
    applyThemeToDOM(activeThemeId.value);
  }

  // Live preview without saving to localStorage
  function previewTheme(themeId) {
    const normalizedId = normalizeThemeId(themeId);
    previewThemeId.value = normalizedId;
    applyThemeToDOM(normalizedId);
  }

  // Confirmed selection via Enter or Click -> persists to localStorage
  function commitTheme(themeId) {
    const rawTarget = themeId || previewThemeId.value || activeThemeId.value;
    const targetId = normalizeThemeId(rawTarget);

    activeThemeId.value = targetId;
    previewThemeId.value = null;
    localStorage.setItem(THEME_STORAGE_KEY, targetId);
    applyThemeToDOM(targetId);
    isSelectorOpen.value = false;
  }

  function toggleMode() {
    const nextId = activeThemeId.value === "dark" ? "light" : "dark";
    commitTheme(nextId);
  }

  function openSelector() {
    previewThemeId.value = activeThemeId.value;
    isSelectorOpen.value = true;
  }

  // Cancels preview and restores the committed theme
  function closeSelector() {
    if (previewThemeId.value && previewThemeId.value !== activeThemeId.value) {
      applyThemeToDOM(activeThemeId.value);
    }
    previewThemeId.value = null;
    isSelectorOpen.value = false;
  }

  return {
    themes: THEMES,
    activeThemeId,
    previewThemeId,
    currentAppliedId,
    activeTheme,
    isDark,
    isSelectorOpen,
    initTheme,
    previewTheme,
    commitTheme,
    toggleMode,
    openSelector,
    closeSelector,
  };
});
