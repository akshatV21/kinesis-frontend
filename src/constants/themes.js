export const THEMES = [
  {
    id: "light",
    name: "Light",
    group: "Appearance",
    mode: "light",
    colors: {
      "--theme-bg": "#F5F3EE",
      "--theme-surface": "#FFFFFF",
      "--theme-surface-muted": "#EFECE5",
      "--theme-primary": "#C26B46",
      "--theme-secondary": "#6F6C65",
      "--theme-tertiary": "#B8863B",
      "--theme-text-primary": "#6F6C65",
      "--theme-text-secondary": "#1D1C1A",
      "--theme-border-hairline": "#E6E2D9",
      "--theme-accent-teal": "#4A8B6F",
      "--theme-selection-bg": "rgba(194, 107, 70, 0.16)",
      "--theme-selection-text": "#1D1C1A",
      "--theme-shadow":
        "0px 10px 30px -8px rgba(29, 28, 26, 0.08), 0px 2px 8px -2px rgba(29, 28, 26, 0.04)",
      "--theme-shadow-sm":
        "0px 1px 3px 0px rgba(29, 28, 26, 0.04), 0px 1px 2px -1px rgba(29, 28, 26, 0.03)",
      "--theme-shell-gradient":
        "linear-gradient(to bottom right, rgba(230, 226, 217, 0.9), rgba(230, 226, 217, 0.6))",
    },
  },
  {
    id: "dark",
    name: "Dark",
    group: "Appearance",
    mode: "dark",
    colors: {
      "--theme-bg": "#151412",
      "--theme-surface": "#1E1D1A",
      "--theme-surface-muted": "#282622",
      "--theme-primary": "#DF8A64",
      "--theme-secondary": "#A39F97",
      "--theme-tertiary": "#DFAD60",
      "--theme-text-primary": "#A39F97",
      "--theme-text-secondary": "#F4F2EC",
      "--theme-border-hairline": "#2E2C27",
      "--theme-accent-teal": "#6CB393",
      "--theme-selection-bg": "rgba(223, 138, 100, 0.24)",
      "--theme-selection-text": "#F4F2EC",
      "--theme-shadow":
        "0px 12px 32px -6px rgba(0, 0, 0, 0.5), 0px 2px 8px -2px rgba(0, 0, 0, 0.35)",
      "--theme-shadow-sm": "0px 2px 6px 0px rgba(0, 0, 0, 0.35)",
      "--theme-shell-gradient":
        "linear-gradient(to bottom right, rgba(58, 55, 49, 0.9), rgba(45, 43, 39, 0.6))",
    },
  },
];

export const DEFAULT_THEME_ID = "light";
export const THEME_STORAGE_KEY = "kinesis:color-theme";
