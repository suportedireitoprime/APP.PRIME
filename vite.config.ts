// TanStack Start + Vite build configuration.
// Inclui automaticamente: TanStack devtools, tanstackStart, viteReact, tailwindcss, tsConfigPaths.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import path from "node:path";
import fs from "node:fs";

const baseConfig = defineConfig({
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
    prerender: {
      routes: ["/"],
      crawlLinks: false,
    },
  },
  vite: {
    plugins: [
      {
        name: "serve-offline-bundle",
        configureServer(server) {
          server.middlewares.use((req, res, next) => {
            if (req.url && (req.url.startsWith("/lousa-magica") || req.url.startsWith("/lousa-magica/"))) {
              const cleanUrl = req.url.split("?")[0];
              let targetPath = path.join(import.meta.dirname, "public", cleanUrl);
              if (!path.extname(targetPath)) {
                targetPath = path.join(targetPath, "index.html");
              }
              if (fs.existsSync(targetPath)) {
                res.setHeader("Content-Type", "text/html; charset=utf-8");
                return fs.createReadStream(targetPath).pipe(res);
              }
            }
            if (req.url && req.url.startsWith("/offline-bundle/")) {
              const cleanUrl = req.url.split("?")[0];
              const filePath = path.join(import.meta.dirname, "public", cleanUrl);
              if (fs.existsSync(filePath)) {
                res.setHeader("Content-Type", "application/json");
                return fs.createReadStream(filePath).pipe(res);
              }
            }
            if (req.url && req.url.startsWith("/questoes-animadas/")) {
              const cleanUrl = req.url.split("?")[0];
              const filePath = path.join(import.meta.dirname, "public", cleanUrl);
              if (fs.existsSync(filePath)) {
                const ext = path.extname(filePath).toLowerCase();
                const mimeTypes: Record<string, string> = {
                  ".png": "image/png",
                  ".jpg": "image/jpeg",
                  ".jpeg": "image/jpeg",
                  ".webp": "image/webp",
                  ".html": "text/html; charset=utf-8",
                  ".js": "application/javascript",
                  ".css": "text/css",
                };
                res.setHeader("Content-Type", mimeTypes[ext] || "application/octet-stream");
                return fs.createReadStream(filePath).pipe(res);
              }
            }
            next();
          });
        },
      },
    ],
    resolve: {
      alias: [
        {
          find: "react-router-dom",
          replacement: path.resolve(import.meta.dirname, "src/lib/router-compat.tsx"),
        },
        {
          find: /^use-sync-external-store\/shim\/with-selector(\.js)?$/,
          replacement: path.resolve(import.meta.dirname, "src/lib/useSyncExternalStoreShim.ts"),
        },
        {
          find: /^use-sync-external-store\/with-selector(\.js)?$/,
          replacement: path.resolve(import.meta.dirname, "src/lib/useSyncExternalStoreShim.ts"),
        },
      ],
    },
    server: {
      watch: { ignored: ["**/public/**"] },
      fs: {
        allow: [
          "..",
          "C:/Users/ext_wpereira/Downloads/ESTUDOS JURIDICOSs",
        ],
      },
    },
    build: {
      rolldownOptions: {
        output: {
          manualChunks(id: string) {
            if (id.includes("node_modules/three/")) return "vendor-three";
            if (id.includes("node_modules/pdfjs-dist/")) return "vendor-pdfjs";
            if (id.includes("node_modules/@react-pdf/")) return "vendor-react-pdf";
            if (id.includes("node_modules/recharts/")) return "vendor-recharts";
            if (id.includes("node_modules/remotion/") || id.includes("node_modules/@remotion/")) return "vendor-remotion";
            if (id.includes("node_modules/@supabase/")) return "vendor-supabase";
            if (id.includes("node_modules/framer-motion/")) return "vendor-motion";
          },
        },
      },
    },
  },
});

export default async (env: Parameters<typeof baseConfig>[0]) => {
  const cfg = await baseConfig(env);
  const stripTsconfigPaths = (items: unknown[]): unknown[] =>
    items.flatMap((p) => {
      if (Array.isArray(p)) return [stripTsconfigPaths(p)];
      if (p && typeof p === "object" && (p as { name?: string }).name === "vite-tsconfig-paths") {
        return [];
      }
      return [p];
    });

  return {
    ...cfg,
    plugins: Array.isArray(cfg.plugins) ? stripTsconfigPaths(cfg.plugins) : cfg.plugins,
    resolve: {
      ...cfg.resolve,
      tsconfigPaths: true,
    },
  };
};
