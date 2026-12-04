import {spawn} from "node:child_process";
import {resolve} from "node:path";
import {fileURLToPath} from "node:url";

/**
 * Read-only, opt-in Obscura adapter.
 * This module NEVER imports articles, approves news, or changes AIHOT state.
 * It does not run unless explicitly called, so the existing news engine is unchanged.
 */
export const OBSCURA_PINNED_VERSION = "v0.2.8";
export const DEFAULT_OBSCURA_TIMEOUT_SECONDS = 20;
const MAX_OUTPUT_BYTES = 1_000_000;

export function validatePublicNewsUrl(value: string, allowedHosts: readonly string[]): URL {
  const url = new URL(value);
  const host = url.hostname.toLowerCase().replace(/\.$/, "");
  if (url.protocol !== "https:" || url.username || url.password || url.port ||
      !allowedHosts.some(allowed => {
        const name = allowed.toLowerCase().replace(/\.$/, "");
        return host === name || host.endsWith("." + name);
      }) || /^(localhost|.*\.localhost)$/.test(host)) {
    throw new Error("Article URL is not an approved public HTTPS news site");
  }
  // Only explicit trusted origins are allowed. Redirects and DNS must still
  // be checked by the browser engine's network protections.
  return url;
}
export type ObscuraDump = "links" | "text" | "html";
export type ObscuraFetchOptions = {
  executable?: string;
  allowedHosts: readonly string[];
  timeoutSeconds?: number;
  dump?: ObscuraDump;
};
export async function fetchWithObscura(input: string, options: ObscuraFetchOptions): Promise<string> {
  const url = validatePublicNewsUrl(input, options.allowedHosts);
  const timeout = Math.max(3, Math.min(60, Math.floor(options.timeoutSeconds ?? DEFAULT_OBSCURA_TIMEOUT_SECONDS)));
  const binary = options.executable || process.env.OBSCURA_BIN ||
    resolve(fileURLToPath(new URL("../../../../", import.meta.url)), "tools", "obscura", OBSCURA_PINNED_VERSION, "obscura.exe");
  return await new Promise<string>((success, failure) => {
    let done = false;
    let stdout = "";
    let stderr = "";
    const child = spawn(binary, ["fetch", url.toString(), "--dump", options.dump || "text", "--timeout", String(timeout), "--quiet"], {
      windowsHide: true,
      shell: false,
      stdio: ["ignore", "pipe", "pipe"]
    });
    const finish = (error?: Error) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      if (error) failure(error);
      else success(stdout.trim());
    };
    const timer = setTimeout(() => { child.kill(); finish(new Error("Obscura execution timed out")); }, (timeout + 5) * 1000);
    child.stdout.on("data", (chunk: Buffer) => {
      stdout += chunk.toString("utf8");
      if (Buffer.byteLength(stdout, "utf8") > MAX_OUTPUT_BYTES) {
        child.kill(); finish(new Error("Obscura output exceeded the safety limit"));
      }
    });
    child.stderr.on("data", (chunk: Buffer) => {stderr = (stderr + chunk.toString("utf8")).slice(-4000);});
    child.on("error", err => finish(err));
    child.on("close", code => {
      if (code !== 0) finish(new Error("Obscura exited with code " + code + ": " + stderr.slice(-500)));
      else if (!stdout.trim()) finish(new Error("Obscura returned no page content"));
      else finish();
    });
  });
}

/** Run with: npx tsx services/research-worker/src/obscura.ts https://www.positive.news/ */
if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const url = process.argv[2];
  if (!url) {
    console.error("Usage: npm run obscura:preview -- https://www.positive.news/");
    process.exitCode = 2;
  } else {
    fetchWithObscura(url, {allowedHosts: ["positive.news"], dump:"text"})
      .then(output => console.log(JSON.stringify({
        mode: "READ_ONLY_PREVIEW",
        publisher: "Positive News",
        url,
        characters: output.length,
        excerpt: output.slice(0, 1800)
      }, null, 2)))
      .catch(error => {console.error(error instanceof Error ? error.message : String(error)); process.exitCode = 1;});
  }
}
