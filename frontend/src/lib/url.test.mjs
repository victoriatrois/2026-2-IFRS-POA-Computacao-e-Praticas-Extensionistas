import assert from "node:assert/strict";
import test from "node:test";
import { toSafeHttpUrl } from "./url.ts";

test("accepts valid http and https URLs", () => {
  assert.equal(
    toSafeHttpUrl("https://example.com/artigo.pdf"),
    "https://example.com/artigo.pdf",
  );
  assert.equal(
    toSafeHttpUrl("http://localhost:8080/files/resumo.pdf?page=2#top"),
    "http://localhost:8080/files/resumo.pdf?page=2#top",
  );
  assert.equal(
    toSafeHttpUrl("  HTTPS://www.youtube.com/watch?v=abc123  "),
    "https://www.youtube.com/watch?v=abc123",
  );
});

test("rejects unsafe or non-HTTP protocols", () => {
  for (const unsafe of [
    "javascript:alert(1)",
    "  JaVaScRiPt:alert('xss')  ",
    "javascript://%0aalert(1)",
    "data:text/html,<script>alert(1)</script>",
    "vbscript:msgbox(1)",
    "file:///etc/passwd",
    "ftp://example.com/file.pdf",
    "mailto:avaliador@mnr.org.br",
  ]) {
    assert.equal(toSafeHttpUrl(unsafe), null, `expected ${unsafe} to be rejected`);
  }
});

test("rejects empty, missing, relative, and malformed URLs", () => {
  for (const invalid of [
    undefined,
    null,
    "",
    "   ",
    "not a url",
    "example.com/resumo.pdf",
    "/dashboard/diagnostico/101",
    "//example.com/resumo.pdf",
    "http://",
    "https://",
  ]) {
    assert.equal(toSafeHttpUrl(invalid), null, `expected ${String(invalid)} to be rejected`);
  }
});
