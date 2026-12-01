import fs from "node:fs";
import path from "node:path";
import { register } from "node:module";

function registerCloudflareStub() {
  const hookCode = `
    export async function resolve(specifier, context, nextResolve) {
      if (specifier.startsWith("cloudflare:")) {
        return { url: "data:text/javascript,export class DurableObject {}; export class WorkerEntrypoint {}; export const env = {}; export default {};", shortCircuit: true };
      }
      return nextResolve(specifier, context);
    }
  `;
  const hookUrl = `data:text/javascript;base64,${Buffer.from(hookCode).toString("base64")}`;
  try {
    register(hookUrl);
  } catch {
    // Node < 20.6 fallback: ignore if register is unavailable
  }
}

function findClientEntryAssets(assetsDir) {
  if (!fs.existsSync(assetsDir)) return { entryJs: null, entryCss: null };
  const files = fs.readdirSync(assetsDir);

  const jsCandidates = files.filter((f) => /^index-[A-Za-z0-9_-]+\.js$/.test(f));
  let entryJs = null;
  if (jsCandidates.length > 0) {
    // O entrypoint principal do cliente é o index-*.js (se houver mais de um, prioriza o que referencia start-client / react)
    entryJs =
      jsCandidates.find((f) => {
        try {
          const content = fs.readFileSync(path.join(assetsDir, f), "utf8");
          return content.includes("hydrateRoot") || content.includes("StartClient") || content.includes("createRoot");
        } catch {
          return false;
        }
      }) || jsCandidates[0];
  }

  const cssCandidates = files.filter((f) => /^styles-[A-Za-z0-9_-]+\.css$/.test(f));
  const entryCss = cssCandidates[0] || files.find((f) => f.endsWith(".css")) || null;

  return { entryJs, entryCss };
}

async function main() {
  console.log("[prepare-dist] Starting dist preparation...");

  // 1. Mirror .output/public -> dist if .output/public exists
  if (fs.existsSync(".output/public")) {
    fs.mkdirSync("dist", { recursive: true });
    fs.cpSync(".output/public", "dist", { recursive: true });
    console.log("[prepare-dist] Mirrored .output/public -> dist");
  }

  // 2. Render index.html via SSR worker (com stub cloudflare:* para Node ESM)
  let html = "";
  if (fs.existsSync(".output/server/index.mjs")) {
    try {
      registerCloudflareStub();
      const serverPath = path.resolve(process.cwd(), ".output/server/index.mjs");
      const serverUrl = new URL(`file://${serverPath.replace(/\\/g, "/")}`).href;
      const server = await import(serverUrl);
      const env = { ASSETS: { fetch: () => new Response(null, { status: 404 }) } };
      const ctx = { waitUntil: () => {} };
      const res = await server.default.fetch(new Request("http://localhost/"), env, ctx);
      html = await res.text();
      console.log(`[prepare-dist] Rendered index.html via SSR worker (${html.length} bytes)`);
    } catch (err) {
      console.warn("[prepare-dist] SSR render notice:", err.message);
    }
  }

  if ((!html || !html.includes('<script type="module"')) && fs.existsSync("dist/index.html")) {
    const existing = fs.readFileSync("dist/index.html", "utf8");
    if (existing.includes('<script type="module"')) {
      html = existing;
    }
  }

  // Safety net: ensure any pending route matches are marked as success so TanStack Router never aborts hydration
  if (html && html.includes('s:"pending"')) {
    html = html.replace(/s:"pending"/g, 's:"success"');
    console.log("[prepare-dist] Sanitized pending route matches to success");
  }

  // Prevenção absoluta de Tela Branca:
  if (html && html.includes("<body") && !html.includes('style="background-color')) {
    html = html.replace(
      /<body([^>]*)>/,
      '<body$1 style="background-color: #0D0F12; color: #FFFFFF; margin: 0; padding: 0;" class="dark bg-[#0D0F12] text-white">'
    );
  }
  if (html && html.includes("bg-background")) {
    html = html.replace(
      /class="([^"]*)\bbg-background\b([^"]*)"/g,
      'class="$1bg-[#0D0F12]$2" style="background-color: #0D0F12;"'
    );
  }

  // 3. Fallback shell completo (sempre injeta CSS + script module real de dist/assets/)
  if (!html || !html.includes("<html") || !html.includes('<script type="module"')) {
    const { entryJs, entryCss } = findClientEntryAssets(path.resolve(process.cwd(), "dist/assets"));
    if (!entryJs) {
      console.error("[prepare-dist] FATAL: nenhum entrypoint index-*.js encontrado em dist/assets/");
      process.exit(1);
    }
    const cssTag = entryCss ? `<link rel="stylesheet" href="/assets/${entryCss}" />` : "";
    html = `<!DOCTYPE html>
<html lang="pt-BR" class="dark" style="background-color:#0D0F12;color:#FFFFFF">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <title>Direito Prime — Estudos Jurídicos</title>
    <meta name="theme-color" content="#0D0F12" />
    ${cssTag}
    <link rel="manifest" href="/site.webmanifest" />
    <link rel="icon" type="image/png" href="/favicon.png" />
  </head>
  <body style="background-color: #0D0F12; color: #FFFFFF; margin: 0; padding: 0;" class="dark bg-[#0D0F12] text-white">
    <div id="root"></div>
    <script type="module" src="/assets/${entryJs}"></script>
  </body>
</html>`;
    console.log(`[prepare-dist] Built fallback HTML with entry script /assets/${entryJs}`);
  }

  // Validação final obrigatória: nunca gerar dist/index.html sem script module
  if (!html.includes('<script type="module"')) {
    console.error("[prepare-dist] FATAL: dist/index.html gerado sem <script type=\"module\">.");
    process.exit(1);
  }

  fs.mkdirSync("dist", { recursive: true });
  fs.writeFileSync("dist/index.html", html, "utf8");
  fs.writeFileSync("dist/200.html", html, "utf8");
  if (fs.existsSync(".output/public")) {
    fs.writeFileSync(".output/public/index.html", html, "utf8");
    fs.writeFileSync(".output/public/200.html", html, "utf8");
  }

  console.log("[prepare-dist] Successfully ensured dist/index.html and 200.html exist with JS entrypoint.");
}

main().catch((err) => {
  console.error("[prepare-dist] Error:", err);
  process.exit(1);
});
