import test from "node:test";
import assert from "node:assert/strict";
import {validatePublicNewsUrl, OBSCURA_PINNED_VERSION} from "./obscura.js";

test("Obscura adapter is pinned and accepts the explicitly allowed publisher", () => {
  assert.equal(OBSCURA_PINNED_VERSION, "v0.2.8");
  assert.equal(validatePublicNewsUrl("https://www.positive.news/example/", ["positive.news"]).hostname, "www.positive.news");
});
test("blocks lookalike domains and unapproved hosts", () => {
  for (const url of ["https://positive.news.evil.test/", "https://another-news.example/", "https://positive-news.example/"]) {
    assert.throws(() => validatePublicNewsUrl(url, ["positive.news"]));
  }
});
test("blocks private URLs, credentials, non-HTTPS and custom ports", () => {
  for (const url of ["http://positive.news/", "https://localhost/", "http://127.0.0.1/", "https://user:pass@positive.news/", "https://positive.news:8443/"]) {
    assert.throws(() => validatePublicNewsUrl(url, ["positive.news"]));
  }
});
