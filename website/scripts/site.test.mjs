import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
const pages = ["/", "/releases/", "/contribute/", "/privacy/", "/terms/"];
const fileFor = (route) =>
  route === "/" ? "dist/index.html" : `dist${route}index.html`;
for (const route of pages)
  test(`Prerendered ${route}: content, metadata, local links and assets`, () => {
    const html = readFileSync(fileFor(route), "utf8");
    assert.match(html, /<main id="main">/);
    assert.match(html, /rel="canonical" href="https:\/\/gymstreaks.com/);
    assert.match(html, /name="description"\s+content="[^"]+"/);
    assert.equal((html.match(/<h1[ >]/g) ?? []).length, 1);
    assert.doesNotMatch(
      html,
      /<form\b|TODO|Lorem ipsum|href="#"|type="password"/i,
    );
    for (const [, href] of html.matchAll(/href="([^"?]+)"/g)) {
      if (!href.startsWith("/") && !href.startsWith("#")) continue;
      const [pathname, fragment] = href.split("#");
      const target = pathname
        ? pathname.startsWith("/")
          ? pathname
          : route
        : route;
      if (target.includes(".")) {
        assert.ok(existsSync(`dist${target}`), `${route}: missing ${target}`);
        continue;
      }
      assert.ok(pages.includes(target), `${route}: unknown route ${target}`);
      if (fragment)
        assert.ok(
          readFileSync(fileFor(target), "utf8").includes(`id="${fragment}"`),
          `missing anchor ${href}`,
        );
    }
    for (const [, src] of html.matchAll(/src="(\/[^"]+)"/g))
      assert.ok(existsSync(`dist${src}`), `missing asset ${src}`);
  });
test("Download points to the verified GitHub release and labels Play Store availability honestly", () => {
  const html = readFileSync("dist/index.html", "utf8");
  assert.match(
    html,
    /https:\/\/github.com\/NayakPenguin\/GymStreaks\/releases\/tag\/latest-apk/,
  );
  assert.match(html, /Google Play — coming soon/);
  assert.doesNotMatch(html, /href="https:\/\/play.google.com/);
});
test("All legal content is readable without JavaScript; sitemap and not-found page exist", () => {
  assert.match(readFileSync("dist/privacy/index.html", "utf8"), /Supabase/);
  assert.match(
    readFileSync("dist/privacy/index.html", "utf8"),
    /Delete Account/,
  );
  assert.match(readFileSync("dist/terms/index.html", "utf8"), /medical device/);
  assert.match(
    readFileSync("dist/404.html", "utf8"),
    /name="robots" content="noindex"/,
  );
  for (const route of pages)
    assert.ok(
      readFileSync("dist/sitemap.xml", "utf8").includes(
        `https://gymstreaks.com${route}`,
      ),
    );
  assert.ok(existsSync("dist/assets/social-card.png"));
});
