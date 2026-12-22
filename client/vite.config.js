import { readFileSync } from "node:fs";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Port of the local Express server, read from backend/.env so the dev proxy always matches it.
// Only PORT is read: nothing else from the backend's .env reaches the frontend.
const readBackendPort = () => {
  try {
    const env = readFileSync(new URL("../backend/.env", import.meta.url), "utf8");
    return env.match(/^\s*PORT\s*=\s*["']?(\d+)/m)?.[1];
  } catch {
    return undefined; // no backend/.env (e.g. a frontend-only host)
  }
};

export default defineConfig({
  plugins: [react()],
  server: {
    // In local dev (no VITE_API_URL set) forward API calls to the Express server (API_PROXY overrides it)
    proxy: {
      "/api": process.env.API_PROXY || `http://localhost:${readBackendPort() || 5000}`,
    },
  },
  build: {
    target: "es2020",
    // The only chunk above Vite's 500 kB default is ApexCharts, loaded lazily on the admin dashboard
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      output: {
        // Long-lived vendor chunks: app deploys don't invalidate the browser cache for these
        manualChunks: {
          react: ["react", "react-dom", "react-router", "react-router-dom"],
          redux: ["@reduxjs/toolkit", "@reduxjs/toolkit/query/react", "react-redux"],
        },
      },
    },
  },
});
