/** Shared Remote button looks: primary (large) and secondary (compact). */
export const primaryButtonSx = {
  width: "100%",
  padding: "16px",
  fontSize: "16px",
  fontWeight: 700,
  borderRadius: "12px",
  textTransform: "none" as const,
  boxShadow: "0 4px 6px rgba(0, 0, 0, 0.1)",
  transition: "all 0.2s ease",
  "&:hover": {
    transform: "translateY(-2px)",
    boxShadow: "0 6px 12px rgba(0, 0, 0, 0.15)",
  },
  "&:active": {
    transform: "translateY(0px)",
  },
  "&:disabled": {
    opacity: 0.5,
    cursor: "not-allowed",
    transform: "none",
  },
};

export const secondaryButtonSx = {
  ...primaryButtonSx,
  padding: "10px",
  fontSize: "15px",
  borderRadius: "10px",
  boxShadow: "0 2px 4px rgba(0, 0, 0, 0.08)",
};

/** Solid background + darker hover, keeping the lift effect. */
export const filled = (
  base: typeof primaryButtonSx,
  color: string,
  hover: string,
) => ({
  ...base,
  backgroundColor: color,
  "&:hover": { ...base["&:hover"], backgroundColor: hover },
});
