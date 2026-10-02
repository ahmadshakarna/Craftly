/** Shared visual vocabulary. Keep product colors out of business/domain modules. */
export const theme = {
  colors: {
    primary: "#2563EB",
    primarySoft: "#EFF6FF",
    background: "#F8FAFC",
    surface: "#FFFFFF",
    text: "#0F172A",
    muted: "#64748B",
    border: "#E2E8F0",
    danger: "#DC2626",
    success: "#15803D",
  },
  radius: { field: 16, card: 24 },
  spacing: { page: 20, gap: 12 },
  minimumTouchSize: 48,
} as const;
