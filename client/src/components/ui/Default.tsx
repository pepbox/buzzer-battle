import React from "react";
import { Box, Typography, Container, Paper } from "@mui/material";
import { BrandLogo } from "./SessionBranding";
import { GAME_NAME } from "../../utils/branding";

const Default: React.FC = () => {
  return (
    <Box
      minHeight="100vh"
      display="flex"
      flexDirection="column"
      justifyContent="center"
      alignItems="center"
      bgcolor="#f5f6fa"
    >
      <Container maxWidth="sm">
        <Paper elevation={3} sx={{ p: 4, textAlign: "center" }}>
          <BrandLogo sx={{ height: 120, mx: "auto", mb: 2 }} />
          <Typography variant="h3" component="h1" gutterBottom color="primary">
            Welcome to {GAME_NAME}
          </Typography>
          <Typography variant="body1" color="text.secondary">
            Please obtain the correct link from your admin to start playing.
          </Typography>
        </Paper>
      </Container>
    </Box>
  );
};

export default Default;
