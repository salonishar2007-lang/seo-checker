// The helper. It runs on Cloudflare Workers, opens one public web page
// and sends its HTML back to the SEO page checker. It saves nothing.

const SITE = "https://salonishar2007-lang.github.io"; // the only website allowed to use it
const MAX_BYTES = 3 * 1024 * 1024;
const MAX_REDIRECTS = 5;
const TIMEOUT_MS = 12000;

class Problem extends Error {
  constructor(code, message) { super(message); this.code = code; }
}

export default {
  async fetch(request, env = {}) {
    const site = env.ALLOWED_ORIGIN || SITE;
    const headers = {
      "Access-Control-Allow-Origin": site, "Vary": "Origin",
      "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store"
    };
    const reply = (status, data) => new Response(JSON.stringify(data), { status, headers });

    // Browsers always send the real Origin. Other programs can fake it,
    // so the limits below still matter.
    if (request.headers.get("Origin") !== site) return reply(403, { error: "This helper only works from the SEO page checker." });
    if (request.method !== "GET") return reply(405, { error: "Only GET is allowed." });

    try {
      const own = new URL(request.url);
      return reply(200, await openPage(own.searchParams.get("url") || "", own.hostname));
    } catch (e) {
      if (e instanceof Problem) return reply(e.code, { error: e.message });
      if (e.name === "TimeoutError" || e.name === "AbortError") return reply(504, { error: "That page took too long to open." });
      return reply(502, { error: "Couldn't open that page. Check the address." });
    }
  }
};

// Only normal public websites: no logins in the address, odd ports, IP addresses or internal names.
export function safeAddress(value, ownHost) {
  let url;
  try { url = new URL(value); } catch { throw new Problem(400, "That isn't a valid page address."); }
  const host = url.hostname.toLowerCase().replace(/\.$/, "");
  const blocked = !/^https?:$/.test(url.protocol) || url.username || url.password || url.port
    || !host.includes(".") || host.startsWith("[") || /^\d+(\.\d+){3}$/.test(host)
    || /\.(local|localhost|internal|lan|home|test|invalid|arpa|onion)$/.test(host) || host === ownHost;
  if (blocked) throw new Problem(400, "Only public web pages can be checked.");
  return url;
}

async function openPage(value, ownHost) {
  let url = safeAddress(value, ownHost);
  const signal = AbortSignal.timeout(TIMEOUT_MS);
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const res = await fetch(url.href, {
      redirect: "manual", signal,
      headers: { "User-Agent": `SEOPageChecker/1.0 (+${SITE}/seo-checker/)`, "Accept": "text/html,application/xhtml+xml" }
    });
    const next = res.headers.get("Location");
    if ([301, 302, 303, 307, 308].includes(res.status) && next) {
      await res.body?.cancel();
      url = safeAddress(new URL(next, url).href, ownHost); // check every step, not only the first
      continue;
    }
    if (!res.ok) {
      await res.body?.cancel();
      if ([401, 403, 429, 503].includes(res.status)) {
        throw new Problem(502, `That site didn't let the helper in (code ${res.status}). Paste the page's HTML instead.`);
      }
      throw new Problem(502, `That page returned an error (code ${res.status}).`);
    }
    const type = res.headers.get("Content-Type") || "";
    if (type && !/text\/html|application\/xhtml\+xml/i.test(type)) {
      await res.body?.cancel();
      throw new Problem(415, "That address isn't a web page. It may be a file or an image.");
    }
    return { html: decode(await readLimited(res), type), address: url.href, robots: res.headers.get("X-Robots-Tag") || "" };
  }
  throw new Problem(502, "That page redirects too many times.");
}

async function readLimited(res) {
  const parts = []; let size = 0;
  const reader = res.body?.getReader();
  while (reader) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > MAX_BYTES) { await reader.cancel(); throw new Problem(413, "That page is too big to check."); }
    parts.push(value);
  }
  const all = new Uint8Array(size); let at = 0;
  for (const p of parts) { all.set(p, at); at += p.length; }
  return all;
}

function decode(bytes, type) {
  const start = new TextDecoder("latin1").decode(bytes.slice(0, 2048));
  const name = (type.match(/charset=["']?([\w-]+)/i) || start.match(/<meta[^>]+charset=["']?([\w-]+)/i) || [])[1] || "utf-8";
  try { return new TextDecoder(name).decode(bytes); } catch { return new TextDecoder().decode(bytes); }
}
