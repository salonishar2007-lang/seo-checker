// Run with: node helper/test.mjs   (uses a pretend internet, so nothing is really opened)
import worker from "./worker.js";
const SITE = "https://salonishar2007-lang.github.io";
const html = (body, extra = {}, status = 200) => new Response(body, { status, headers: { "Content-Type": "text/html", ...extra } });
const go = to => new Response(null, { status: 301, headers: { Location: to } });
let opened = [];
const WEB = {
  "https://good.com/": () => html("<h1>Hi</h1>", { "X-Robots-Tag": "noindex" }),
  "http://old.com/": () => go("https://good.com/"),
  "https://sneaky.com/": () => go("http://169.254.169.254/latest"),
  "https://loop.com/": () => go("https://loop.com/"),
  "https://blocked.com/": () => html("no", {}, 403),
  "https://gone.com/": () => html("no", {}, 404),
  "https://pdf.com/": () => html("x", { "Content-Type": "application/pdf" }),
  "https://huge.com/": () => html("x".repeat(3 * 1024 * 1024 + 1)),
  "https://latin.com/": () => html(new Uint8Array([60, 112, 62, 233]), { "Content-Type": "text/html; charset=iso-8859-1" }),
  "https://slow.com/": () => { throw new DOMException("slow", "TimeoutError"); }
};
globalThis.fetch = async url => { opened.push(url); if (!WEB[url]) throw new TypeError("no such site"); return WEB[url](); };
const ask = async (url, origin = SITE, method = "GET") => {
  opened = [];
  const r = await worker.fetch(new Request("https://helper.example.workers.dev/?url=" + encodeURIComponent(url), { method, headers: origin ? { Origin: origin } : {} }));
  return { code: r.status, cors: r.headers.get("Access-Control-Allow-Origin"), ...(await r.json()) };
};
const T = [
  ["opens a page", async () => { const r = await ask("https://good.com/"); return r.code === 200 && r.html === "<h1>Hi</h1>" && r.robots === "noindex" && r.cors === SITE; }],
  ["follows a redirect and reports the final address", async () => (await ask("http://old.com/")).address === "https://good.com/"],
  ["stops a redirect to an internal address", async () => (await ask("https://sneaky.com/")).code === 400 && opened.length === 1],
  ["stops endless redirects", async () => (await ask("https://loop.com/")).code === 502 && opened.length === 6],
  ["explains a blocked site", async () => /Paste/.test((await ask("https://blocked.com/")).error)],
  ["reports a missing page", async () => /404/.test((await ask("https://gone.com/")).error)],
  ["refuses files that aren't pages", async () => (await ask("https://pdf.com/")).code === 415],
  ["refuses huge pages", async () => (await ask("https://huge.com/")).code === 413],
  ["reads older text encodings", async () => (await ask("https://latin.com/")).html === "<p>é"],
  ["handles slow pages", async () => (await ask("https://slow.com/")).code === 504],
  ["handles a site that doesn't exist", async () => (await ask("https://nope.com/")).code === 502],
  ["refuses other websites", async () => (await ask("https://good.com/", "https://evil.com")).code === 403 && !opened.length],
  ["refuses requests without an origin", async () => (await ask("https://good.com/", null)).code === 403 && !opened.length],
  ["refuses POST", async () => (await ask("https://good.com/", SITE, "POST")).code === 405],
  ...["http://localhost/", "http://127.0.0.1/", "http://2130706433/", "http://[::1]/", "http://10.0.0.5/", "https://printer.local/", "https://good.com:8443/",
    "https://me:pw@good.com/", "file:///etc/passwd", "javascript:alert(1)", "https://helper.example.workers.dev/", "hello", ""]
    .map(u => [`refuses ${u || "an empty address"}`, async () => (await ask(u)).code === 400 && !opened.length])
];
let passed = 0;
for (const [name, fn] of T) { let ok = false; try { ok = await fn(); } catch (e) { console.log(e); } if (ok) passed++; else console.log("FAIL", name); }
console.log(`${passed} of ${T.length} passed`);
process.exit(passed === T.length ? 0 : 1);
