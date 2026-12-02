import assert from "node:assert/strict";
import test from "node:test";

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
