import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
    }
  },
  server: {
    // Vite automatically handles SPA routing in dev mode
    // No additional configuration needed
  },
  preview: {
    // Preview server configuration
    // The _redirects file handles routing for production
  },
  build: {
    // Ensure proper build output
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: false,
  },
});
