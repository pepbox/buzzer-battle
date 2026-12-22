import React, { useState } from "react";
import { Box, SxProps, Theme, Typography } from "@mui/material";
import { DEFAULT_LOGO, GAME_NAME } from "../../utils/branding";

interface BrandLogoProps {
  /** Company logo; the Spotlight logo is used when empty or when it can't load. */
  src?: string;
  sx?: SxProps<Theme>;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ src, sx }) => {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const useCompanyLogo = Boolean(src) && src !== failedSrc;

  return (
    <Box
      component="img"
      src={useCompanyLogo ? src : DEFAULT_LOGO}
      alt={useCompanyLogo ? "Company logo" : `${GAME_NAME} logo`}
      onError={() => {
        if (useCompanyLogo && src) setFailedSrc(src);
      }}
      sx={[
        { display: "block", objectFit: "contain", borderRadius: "8px" },
        ...(Array.isArray(sx) ? sx : sx ? [sx] : []),
      ]}
    />
  );
};

type Variant = "login" | "header" | "presenter";

const LOGO_SX: Record<Variant, SxProps<Theme>> = {
  login: { height: 72, maxWidth: "80%" },
  header: {
    height: 44,
    maxWidth: "45%",
    flexShrink: 0,
    // Short phones: leave the room to the buzzer / wheel
    "@media (max-height: 640px)": { height: 32 },
  },
  presenter: { height: 56, maxWidth: 240, flexShrink: 0 },
};

const NAME_SX: Record<Variant, SxProps<Theme>> = {
  login: { fontSize: "18px", color: "black", textAlign: "center", overflowWrap: "anywhere" },
  header: { fontSize: "15px", letterSpacing: "1px", color: "black", textTransform: "uppercase" },
  presenter: { fontSize: "28px", letterSpacing: "2px", color: "#fff", textTransform: "uppercase" },
};

interface SessionBrandingProps {
  variant: Variant;
  companyName?: string;
  companyLogo?: string;
  /** Session still loading: keep the space, so the default logo doesn't flash first. */
  loading?: boolean;
}

/** Centered logo + name. Login stacks them; the game header and presenter use one row. */
const SessionBranding: React.FC<SessionBrandingProps> = ({
  variant,
  companyName,
  companyLogo,
  loading = false,
}) => {
  const stacked = variant === "login";
  // A company logo without a name stands alone. The login title already says "Spotlight".
  const name = companyName?.trim() || (companyLogo || stacked ? "" : GAME_NAME);

  return (
    <Box
      sx={{
        display: "flex",
        flexDirection: stacked ? "column" : "row",
        alignItems: "center",
        justifyContent: "center",
        gap: stacked ? 1 : 1.5,
        width: "100%",
        minWidth: 0,
        visibility: loading ? "hidden" : "visible",
      }}
    >
      <BrandLogo src={companyLogo} sx={LOGO_SX[variant]} />
      {name && (
        <Typography
          title={name}
          noWrap={!stacked}
          sx={[
            { fontWeight: 800, minWidth: 0, maxWidth: "100%" },
            NAME_SX[variant] as object,
          ]}
        >
          {name}
        </Typography>
      )}
    </Box>
  );
};

export default SessionBranding;
