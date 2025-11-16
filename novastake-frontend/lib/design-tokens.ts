// Design tokens based on deterministic seed generation
// Seed: 02d04198de6f0335fa40a34fe408171137673197eb33355fc1e0f257b673dca9
// Design System: Ant Design, Color Scheme: 紫色系, Layout: 网格式

export const designTokens = {
  colors: {
    primary: {
      light: "#722ed1",
      DEFAULT: "#722ed1",
      dark: "#9254de",
    },
    secondary: {
      light: "#8b5cf6",
      DEFAULT: "#8b5cf6",
      dark: "#a78bfa",
    },
    background: {
      light: "#ffffff",
      dark: "#0f172a",
    },
    text: {
      light: "#1e293b",
      dark: "#f1f5f9",
    },
    success: "#52c41a",
    warning: "#faad14",
    error: "#f5222d",
    info: "#1890ff",
  },
  spacing: {
    compact: {
      xs: "0.25rem",
      sm: "0.5rem",
      md: "1rem",
      lg: "1.5rem",
      xl: "2rem",
    },
    comfortable: {
      xs: "0.5rem",
      sm: "1rem",
      md: "1.5rem",
      lg: "2rem",
      xl: "3rem",
    },
  },
  typography: {
    fontFamily: {
      sans: ["Inter", "system-ui", "sans-serif"],
      mono: ["JetBrains Mono", "monospace"],
    },
    fontSize: {
      xs: "0.75rem",
      sm: "0.875rem",
      base: "1rem",
      lg: "1.125rem",
      xl: "1.25rem",
      "2xl": "1.5rem",
      "3xl": "1.875rem",
    },
  },
  breakpoints: {
    sm: "640px",
    md: "768px",
    lg: "1024px",
    xl: "1280px",
    "2xl": "1536px",
  },
  borderRadius: {
    sm: "0.25rem",
    md: "0.5rem",
    lg: "0.75rem",
    xl: "1rem",
  },
  shadows: {
    sm: "0 1px 2px 0 rgba(0, 0, 0, 0.05)",
    md: "0 4px 6px -1px rgba(0, 0, 0, 0.1)",
    lg: "0 10px 15px -3px rgba(0, 0, 0, 0.1)",
  },
} as const;

export type DesignTokens = typeof designTokens;

