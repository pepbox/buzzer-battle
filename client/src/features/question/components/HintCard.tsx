import React from "react";
import { Box, SxProps, Theme, Typography } from "@mui/material";
import SmartMedia from "../../../components/ui/SmartMedia";
import type { QuestionData } from "./Question";

interface HintCardProps {
  hint?: QuestionData["hint"];
  sx?: SxProps<Theme>;
}

/** "Hint Revealed" panel. Renders nothing when there is no hint content. */
const HintCard: React.FC<HintCardProps> = ({ hint, sx }) => {
  if (!hint?.text && !hint?.media?.length) return null;

  return (
    <Box
      sx={[
        {
          width: "100%",
          p: 2,
          borderRadius: "14px",
          backgroundColor: "#FFF8E1",
          boxShadow: "0px 2px 8px rgba(0,0,0,0.05)",
          display: "flex",
          flexDirection: "column",
          alignItems: "flex-start",
          gap: 1,
          boxSizing: "border-box",
        },
        ...(Array.isArray(sx) ? sx : sx ? [sx] : []),
      ]}
    >
      <Typography
        variant="subtitle2"
        sx={{ color: "#B78103", fontWeight: 700, textTransform: "uppercase", display: "flex", alignItems: "center", gap: 0.5 }}
      >
        💡 Hint Revealed
      </Typography>
      {hint.text && (
        <Typography variant="body2" sx={{ color: "#5D4037", textAlign: "left", width: "100%" }}>
          {hint.text}
        </Typography>
      )}
      {hint.media && hint.media.map((media, index) => (
        <SmartMedia
          key={`hint-media-${index}`}
          media={media}
          alt={media.name || `Hint media ${index + 1}`}
          sx={{
            width: "100%",
            maxHeight: "180px",
            objectFit: "contain",
            borderRadius: "8px",
            mt: 1,
          }}
          audioSx={{ width: "100%", mt: 1 }}
          iframeSx={{ minHeight: 180, mt: 1 }}
        />
      ))}
    </Box>
  );
};

export default HintCard;
