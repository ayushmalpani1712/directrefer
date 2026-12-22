/// <reference types="vitest/config" />
import path from "path"
import react from "@vitejs/plugin-react"
import { build, defineConfig, loadEnv, type Plugin } from "vite"
import { pathToFileURL } from "url"
import { readFileSync, readdirSync, writeFileSync, existsSync, mkdirSync, copyFileSync, createReadStream } from "fs"
import { buildSitemap, sitemapEntries } from "./src/lib/sitemap"
import { appShellHtml, NOT_FOUND_PAGE, NO_LIVE_DATA, pageHtml, staticPages, type LiveData } from "./src/lib/staticMeta"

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
async function fetchLiveData(url: string, key: string): Promise<LiveData> {
  const headers = { apikey: key, Authorization: `Bearer ${key}` }
  const get = async <T,>(query: string): Promise<T> => {
    const res = await fetch(`${url}/rest/v1/${query}`, { headers, signal: AbortSignal.timeout(8000) })
    if (!res.ok) throw new Error(`${res.status} ${query.split("?")[0]}`)
    return (await res.json()) as T
  }
  const [pros, users, jobs] = await Promise.all([
    get<LiveData["pros"]>("professional_public_profiles?select=user_id,company_name,open_for_referrals&company_name=not.is.null"),
    get<LiveData["users"]>("public_profiles?select=id,verified,professional_verified,work_email_verified"),
    get<LiveData["jobs"]>("public_jobs?select=id,title,department,location,type,description,posted_at&status=eq.active&order=posted_at.desc&limit=100"),
  ])
  return { pros, users, jobs, loaded: true }
}

const SSR_STUBS: Record<string, string> = {
  "@/context/AppContext": "src/prerender/AppContext.stub.tsx",
  "@/context/AuthContext": "src/prerender/AuthContext.stub.tsx",
  "@/lib/supabase": "src/prerender/supabase.stub.ts",
  "@/components/ui/accordion": "src/prerender/accordion.stub.tsx",
}

function staticSite(mode: string): Plugin {
  let outDir = "dist"
  let root = process.cwd()
  return {
    name: "static-site",
    apply: "build",
    configResolved(config) {
      root = config.root
      outDir = path.resolve(config.root, config.build.outDir)
    },
    async closeBundle() {
      const env = loadEnv(mode, root, "VITE_")
      let live = NO_LIVE_DATA
      if (env.VITE_SUPABASE_URL && env.VITE_SUPABASE_ANON_KEY) {
        try {
          live = await fetchLiveData(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_ANON_KEY)
        } catch (err) {
          this.warn(`static-site: live counts skipped (${err instanceof Error ? err.message : String(err)})`)
        }
      }

      const ssrDir = path.resolve(root, "node_modules/.prerender")
      await build({
        configFile: false,
        root,
        mode,
        logLevel: "warn",
        plugins: [react()],
        resolve: {
          alias: [
            ...Object.entries(SSR_STUBS).map(([find, file]) => ({ find, replacement: path.resolve(root, file) })),
            { find: "@", replacement: path.resolve(root, "src") },
          ],
        },
        build: { ssr: path.resolve(root, "src/prerender/entry.tsx"), outDir: ssrDir, emptyOutDir: true, copyPublicDir: false },
      })
      const entry = (await import(`${pathToFileURL(path.join(ssrDir, "entry.js")).href}?t=${Date.now()}`)) as { render: (path: string, data?: unknown) => string }

      const shell = readFileSync(path.join(outDir, "index.html"), "utf8")
      const pages = staticPages(live)
      const fonts = readdirSync(path.join(outDir, "assets")).filter((f) => /^(inter-latin-400|plus-jakarta-sans-latin-600)-normal-[\w-]+\.woff2$/.test(f)).map((f) => `/assets/${f}`)
      for (const page of pages) {
        const target = path.join(outDir, page.file)
        mkdirSync(path.dirname(target), { recursive: true })
        writeFileSync(target, pageHtml(shell, { ...page, fonts, body: entry.render(page.path, page.data) }))
      }
      const bare = appShellHtml(shell)
      writeFileSync(path.join(outDir, "app.html"), bare)
      writeFileSync(path.join(outDir, "app-private.html"), bare.replace(/<meta name="robots" content="[^"]*" \/>/, '<meta name="robots" content="noindex, nofollow" />'))
      writeFileSync(path.join(outDir, "404.html"), pageHtml(bare, { ...NOT_FOUND_PAGE, fonts, body: entry.render("/page-not-found") }))

      const entries = sitemapEntries(pages)
      writeFileSync(path.join(outDir, "sitemap.xml"), buildSitemap(entries, "https://www.directrefer.in"))
      this.info?.(`static-site: ${pages.length} pages, ${entries.length} in sitemap, live counts ${live.loaded ? "loaded" : "not loaded"}`)
    },
  }
}

export default defineConfig(({ mode }) => {
  const plugins = [react(), serviceWorkerBuildId(), staticSite(mode), ocrAssets()]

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
