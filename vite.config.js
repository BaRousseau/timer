import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";

// Tauri sets TAURI_ENV_PLATFORM while running its build hooks:
// the desktop app doesn't need a service worker, the web/phone build does.
const isTauri = !!process.env.TAURI_ENV_PLATFORM;

export default defineConfig({
  root: "src",
  base: "./", // relative paths work both in Tauri and under a GitHub Pages sub-path
  publicDir: "public",
  clearScreen: false,
  server: { port: 5173, strictPort: true },
  build: {
    outDir: "../dist",
    emptyOutDir: true,
    target: "es2020",
  },
  plugins: [
    VitePWA({
      disable: isTauri,
      registerType: "autoUpdate",
      injectRegister: "auto",
      includeAssets: ["192x192.png"],
      manifest: {
        name: "Timer",
        short_name: "Timer",
        description: "A minimal countdown timer",
        start_url: ".",
        scope: ".",
        display: "standalone",
        orientation: "any",
        background_color: "#14161f",
        theme_color: "#14161f",
        icons: [
          { src: "192x192.png", sizes: "192x192", type: "image/png" },
          { src: "512x512.png", sizes: "512x512", type: "image/png" },
          { src: "512x512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
    }),
  ],
});
