import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

async function render() {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}`);
  const { default: worker } = await import(workerUrl.href);

  return worker.fetch(
    new Request("http://localhost/", { headers: { accept: "text/html" } }),
    {
      ASSETS: {
        fetch: async () => new Response("Not found", { status: 404 }),
      },
    },
    { waitUntil() {}, passThroughOnException() {} },
  );
}

test("server-renders the Annotated landing page", async () => {
  const response = await render();
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^text\/html\b/i);

  const html = await response.text();
  assert.match(html, /<title>Annotated — Clip the moment<\/title>/i);
  assert.match(html, /Clip the moment\./i);
  assert.match(html, /File a claim/i);
  assert.match(html, /Dispute fair use/i);
  assert.match(html, /youtube\.com\/watch/i);
  assert.match(html, /240p/i);
  assert.match(html, /90 seconds|90s/i);
  assert.match(html, /Post to X/i);
  assert.match(html, /Apple Podcasts/i);
  assert.match(html, /Spotify/i);
  assert.match(html, /Screenshots/i);
  assert.match(html, /What should someone notice/i);
  assert.match(html, /LIVE DEMO WALKTHROUGH/i);
  assert.match(html, /Sign up with X or Google/i);
  assert.match(html, /Pick a source/i);
  assert.match(html, /Choose what to clip/i);
  assert.match(html, /Generate the clip &amp; landing page|Generate the clip & landing page/i);
  assert.match(html, /Answer the prompt \+ add commentary/i);
  assert.match(html, /Browse X/i);
  assert.match(html, /PICK A SOURCE/i);
  assert.match(html, /Paste a source URL/i);
  assert.match(html, /Generate clip &amp; landing page|Generate clip & landing page/i);
  assert.match(html, /id="demo-video"/i);
  assert.match(html, /aria-label="Annotated six-step user journey demo"/i);
  assert.match(html, /\/annotated-six-step-demo\.mp4/i);
  assert.doesNotMatch(html, /Your site is taking shape|codex-preview|SkeletonPreview/i);
});

test("keeps the finished site metadata and visual surface", async () => {
  const [page, layout, css] = await Promise.all([
    readFile(new URL("../app/page.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/layout.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/globals.css", import.meta.url), "utf8"),
  ]);

  assert.match(page, /'use client'/);
  assert.match(page, /ChromeSidebar/);
  assert.match(page, /sidebar-claim-button/);
  assert.match(page, /File a claim/);
  assert.match(page, /Dispute fair use/);
  assert.match(page, /SourceCoverage/);
  assert.match(page, /DemoWalkthrough/);
  assert.match(page, /demo-video-section/);
  assert.match(page, /type="button" className={`generate-button/);
  assert.match(page, /aria-label="Clip start"/);
  assert.match(page, /type="file" accept="audio\/\*"/);
  assert.match(layout, /title: "Annotated — Clip the moment"/);
  assert.match(css, /--serif/);
  assert.match(css, /sidebar-claim-dialog/);
  assert.match(css, /final-cta/);
});
