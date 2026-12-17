/// <reference types="vitest/config" />
import path from "path"
import react from "@vitejs/plugin-react"
import { defineConfig, loadEnv, type Plugin } from "vite"
import { readFileSync, writeFileSync, existsSync, mkdirSync, copyFileSync, createReadStream } from "fs"
import { buildSitemap, sitemapEntries, type ProfileRow } from "./src/lib/sitemap"
import { pageHtml, staticPages } from "./src/lib/staticMeta"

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

const OCR_FILES: Record<string, string> = {
  "worker.min.js": "node_modules/tesseract.js/dist/worker.min.js",
  "tesseract-core-lstm.wasm.js": "node_modules/tesseract.js-core/tesseract-core-lstm.wasm.js",
  "tesseract-core-simd-lstm.wasm.js": "node_modules/tesseract.js-core/tesseract-core-simd-lstm.wasm.js",
  "tesseract-core-relaxedsimd-lstm.wasm.js": "node_modules/tesseract.js-core/tesseract-core-relaxedsimd-lstm.wasm.js",
  "eng.traineddata.gz": "node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz",
}

function ocrAssets(): Plugin {
  let outDir = "dist"
  let root = process.cwd()
  let isBuild = false
  return {
    name: "ocr-assets",
    configResolved(config) {
      root = config.root
      isBuild = config.command === "build"
      outDir = path.resolve(config.root, config.build.outDir)
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const name = req.url?.startsWith("/ocr/") ? req.url.slice(5).split("?")[0] : ""
        const src = OCR_FILES[name]
        if (!src) return next()
        res.setHeader("Content-Type", name.endsWith(".js") ? "text/javascript" : "application/octet-stream")
        createReadStream(path.resolve(root, src)).pipe(res)
      })
    },
    closeBundle() {
      if (!isBuild) return
      const dir = path.join(outDir, "ocr")
      mkdirSync(dir, { recursive: true })
      for (const [name, src] of Object.entries(OCR_FILES)) copyFileSync(path.resolve(root, src), path.join(dir, name))
    },
  }
}

// https://vite.dev/config/
async function fetchPublicProfessionals(url: string, key: string): Promise<ProfileRow[]> {
  const headers = { apikey: key, Authorization: `Bearer ${key}` }
  const get = async <T,>(path: string): Promise<T> => {
    const res = await fetch(`${url}/rest/v1/${path}`, { headers, signal: AbortSignal.timeout(8000) })
    if (!res.ok) throw new Error(`${res.status} ${path.split("?")[0]}`)
    return (await res.json()) as T
  }
  const pros = await get<{ user_id: string }[]>("profiles_professional?select=user_id&show_on_find=eq.true")
  if (pros.length === 0) return []
  const ids = pros.map((p) => p.user_id).join(",")
  return get<ProfileRow[]>(`public_profiles?select=id,slug,full_name&id=in.(${ids})`)
}

function sitemap(mode: string): Plugin {
  let outDir = "dist"
  return {
    name: "sitemap",
    apply: "build",
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir)
    },
    async closeBundle() {
      const env = loadEnv(mode, process.cwd(), "VITE_")
      let profiles: ProfileRow[] = []
      if (env.VITE_SUPABASE_URL && env.VITE_SUPABASE_ANON_KEY) {
        try {
          profiles = await fetchPublicProfessionals(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_ANON_KEY)
        } catch (err) {
          this.warn(`sitemap: profiles skipped (${err instanceof Error ? err.message : String(err)})`)
        }
      }
      const entries = sitemapEntries(profiles)
      writeFileSync(path.join(outDir, "sitemap.xml"), buildSitemap(entries, "https://www.directrefer.in"))
      this.info?.(`sitemap: ${entries.length} URLs`)
    },
  }
}

function pageMeta(): Plugin {
  let outDir = "dist"
  return {
    name: "page-meta",
    apply: "build",
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir)
    },
    closeBundle() {
      const html = readFileSync(path.join(outDir, "index.html"), "utf8")
      const pages = staticPages()
      for (const page of pages) {
        const target = path.join(outDir, page.file)
        mkdirSync(path.dirname(target), { recursive: true })
        writeFileSync(target, pageHtml(html, page))
      }
      this.info?.(`page-meta: ${pages.length} pages`)
    },
  }
}

export default defineConfig(({ mode }) => {
  const plugins = [react(), serviceWorkerBuildId(), sitemap(mode), pageMeta(), ocrAssets()]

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
