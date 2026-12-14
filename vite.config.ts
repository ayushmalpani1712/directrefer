/// <reference types="vitest/config" />
import path from "path"
import react from "@vitejs/plugin-react"
import { defineConfig, type Plugin } from "vite"
import { readFileSync, writeFileSync, existsSync } from "fs"

function serviceWorkerBuildId(): Plugin {
  let outDir = "dist"
  const id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
  return {
    name: "sw-build-id",
    apply: "build",
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir)
    },
    closeBundle() {
      const file = path.join(outDir, "sw.js")
      if (!existsSync(file)) return
      writeFileSync(file, readFileSync(file, "utf8").replaceAll("__BUILD_ID__", id))
    },
  }
}

// https://vite.dev/config/
export default defineConfig(() => {
  const plugins = [react(), serviceWorkerBuildId()]

  return {
    plugins,
    server: {
      port: 3000,
      proxy: {
        '/api': 'http://localhost:3001',
      },
    },
    build: {
      chunkSizeWarningLimit: 600,
      rollupOptions: {
        output: {
          manualChunks: {
            'vendor-react': ['react', 'react-dom', 'react-router'],
            'vendor-supabase': ['@supabase/supabase-js'],
          },
        },
      },
    },
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
      },
    },
    test: {
      globals: true,
      environment: 'jsdom',
      setupFiles: './src/test/setup.ts',
      css: true,
      include: ['src/**/*.test.{ts,tsx}', 'tests/**/*.test.js'],
    },
  }
});
