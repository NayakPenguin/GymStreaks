import { build } from "vite";
import { readFile, writeFile, mkdir, rm } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import path from "node:path";
await build();
await build({
  build: {
    ssr: "src/prerender.tsx",
    outDir: ".prerender",
    emptyOutDir: true,
    rollupOptions: { output: { entryFileNames: "render.mjs" } },
  },
});
const { render, routes, pageMeta, site } = await import(
  pathToFileURL(path.resolve(".prerender/render.mjs")).href
);
const template = await readFile("dist/index.html", "utf8");
const escape = (s) =>
  s.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");
for (const route of routes) {
  const [title, description] = pageMeta[route];
  const canonical = `${site.origin}${route}`;
  const metadata = `<link rel="canonical" href="${canonical}"/><meta property="og:type" content="website"/><meta property="og:title" content="${escape(title)}"/><meta property="og:description" content="${escape(description)}"/><meta property="og:url" content="${canonical}"/><meta property="og:image" content="${site.origin}/assets/social-card.png"/><meta name="twitter:card" content="summary_large_image"/>${route === "/404/" ? '<meta name="robots" content="noindex"/>' : ""}`;
  let html = template
    .replace(/<title>.*?<\/title>/, `<title>${escape(title)}</title>`)
    .replace(
      /<meta\s+name="description"\s+content="[^"]*"\s*\/>/,
      `<meta name="description" content="${escape(description)}"/>`,
    )
    .replace("</head>", metadata + "</head>")
    .replace('<div id="root"></div>', `<div id="root">${render(route)}</div>`);
  if (route === "/")
    html = html.replace(
      "</head>",
      `<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@type": "SoftwareApplication", name: site.name, applicationCategory: "HealthApplication", operatingSystem: "Android", softwareVersion: "1.0.0", url: site.origin, downloadUrl: site.releaseUrl })}</script></head>`,
    );
  const target =
    route === "/"
      ? "dist/index.html"
      : route === "/404/"
        ? "dist/404.html"
        : `dist${route}index.html`;
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, html);
}
await writeFile(
  "dist/sitemap.xml",
  `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${routes
    .filter((r) => r !== "/404/")
    .map((r) => `<url><loc>${site.origin}${r}</loc></url>`)
    .join("")}</urlset>`,
);
await writeFile(
  "dist/robots.txt",
  `User-agent: *\nAllow: /\nSitemap: ${site.origin}/sitemap.xml\n`,
);
await rm(".prerender", { recursive: true, force: true });
console.log(`Prerendered ${routes.length} pages. Static output: dist/`);
