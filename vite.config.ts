import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"
import { VitePWA } from "vite-plugin-pwa"

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      injectRegister: "auto",
      includeAssets: ["favicon.svg", "apple-touch-icon.png", "icons/icon-192.png", "icons/icon-512.png", "icons/icon-maskable-512.png"],
      manifest: {
        name: "UncleMelo",
        short_name: "UncleMelo",
        theme_color: "#15366f",
        background_color: "#15366f",
        display: "standalone",
        start_url: "/",
        icons: [
          { src: "icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
          { src: "icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
          { src: "icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
      workbox: {
        importScripts: ["update-sw.js"],
        globPatterns: ["**/*.{js,css,html,svg,png,jpg,webp,ico,woff2}"],
        globIgnores: ["update-sw.js", "**/*.{mp3,m4a,aac,flac,wav,ogg,opus,webm}", "stage/!(soul-01).webp"],
        navigateFallback: "index.html",
        runtimeCaching: [
          {
            urlPattern: /\/stage\/.+\.webp$/,
            handler: "CacheFirst",
            options: { cacheName: "stage-pictures", expiration: { maxEntries: 80 } },
          },
        ],
      },
    }),
  ],
})
