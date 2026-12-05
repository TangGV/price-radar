import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import test from "node:test";

import * as seoModule from "./seo";
import { absoluteUrl, getSiteUrl, PRODUCTION_SITE_ORIGIN } from "./seo";

test("canonical origin defaults to the production host", () => {
  const previous = process.env.NEXT_PUBLIC_SITE_URL;
  delete process.env.NEXT_PUBLIC_SITE_URL;
  assert.equal(getSiteUrl().origin, PRODUCTION_SITE_ORIGIN);
  assert.equal(absoluteUrl("/channels"), "https://aiprice.aigcfast.com/channels");
  process.env.NEXT_PUBLIC_SITE_URL = "http://localhost:43127";
  assert.equal(getSiteUrl().origin, PRODUCTION_SITE_ORIGIN);
  process.env.NEXT_PUBLIC_SITE_URL = "https://prices.example.com/ignored";
  assert.equal(getSiteUrl().origin, "https://prices.example.com");
  if (previous == null) delete process.env.NEXT_PUBLIC_SITE_URL;
  else process.env.NEXT_PUBLIC_SITE_URL = previous;
});

test("homepage metadata names the products and explains the comparison scope", () => {
  const description = (seoModule as unknown as { HOME_META_DESCRIPTION?: string }).HOME_META_DESCRIPTION ?? "";
  assert.ok(description, "homepage SEO description should be defined");
  assert.match(description, /ChatGPT Plus/);
  assert.match(description, /Claude Pro/);
  assert.match(description, /官方 API/);
  assert.match(description, /不卖货/);
  assert.ok(description.length <= 170);
});

test("sitemap lastmod uses data timestamps and omits dates for static pages", () => {
  const lastModified = (seoModule as unknown as {
    sitemapLastModified?: (path: string, generatedAt: string) => string | undefined;
  }).sitemapLastModified;
  assert.equal(typeof lastModified, "function", "sitemap lastmod helper should exist");
  if (!lastModified) return;
  const generatedAt = "2026-12-05T06:18:34.147Z";
  assert.equal(lastModified("/", generatedAt), generatedAt);
  assert.equal(lastModified("/official-api", generatedAt), generatedAt);
  assert.equal(lastModified("/guides", generatedAt), undefined);
  assert.equal(lastModified("/benchmarks", generatedAt), undefined);
});

test("homepage heading renders one visible semantic h1", async () => {
  const headingModule = await import("../components/home-seo-heading").catch(() => null);
  assert.ok(headingModule, "homepage SEO heading component should exist");
  if (!headingModule) return;
  const html = renderToStaticMarkup(createElement(headingModule.HomeSeoHeading));
  assert.equal((html.match(/<h1(?:\s|>)/g) ?? []).length, 1);
  assert.match(html, /AI 订阅与 API 价格对照/);
});
