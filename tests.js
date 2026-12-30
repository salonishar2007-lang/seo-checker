// Open tests.html to run these. Each test breaks one thing on a good page
// and checks that the right finding appears. The pages are made up.
"use strict";
const GOOD = `<!DOCTYPE html><html lang="en"><head>
<title>Study in Germany: fees and visas</title>
<meta name="description" content="Compare course fees, living costs and visa steps for studying in Germany, with a simple checklist to plan your move.">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="canonical" href="https://example.com/germany/">
<meta property="og:title" content="Study in Germany"><meta property="og:image" content="https://example.com/g.jpg">
<script type="application/ld+json">{"@type":"WebPage"}</script></head><body>
<h1>Study in Germany</h1><h2>Fees</h2><h3>Public universities</h3><h2>Visas</h2>
<img src="/campus.jpg" alt="Students on campus"><img src="/line.svg" alt="">
<a href="/apply/">Apply for a course</a><p>${"Useful words about studying abroad. ".repeat(12)}</p></body></html>`;
const swap = (a, b) => { if (!GOOD.includes(a)) throw new Error("Test text not found: " + a); return GOOD.replace(a, b); };
const body = extra => swap("</body>", extra + "</body>");
const levels = (html, address, robots) => Object.fromEntries(checkPage(html, address, robots).findings.map(f => [f.id, f.level]));

const TESTS = [
  ["A good page has no problems", GOOD, r => Object.values(r).every(l => l === "ok")],
  ["Missing title", swap("<title>Study in Germany: fees and visas</title>", ""), r => r.title === "fix"],
  ["Two titles", swap("</title>", "</title><title>Second title for the page</title>"), r => r.title === "fix"],
  ["A title inside an icon is not a page title", body("<svg><title>Icon</title></svg>"), r => r.title === "ok"],
  ["Very long title", swap("fees and visas", "fees, visas, living costs, scholarships, rooms and jobs for students"), r => r.title === "improve"],
  ["Missing description", swap('name="description"', 'name="x"'), r => r.description === "improve"],
  ["noindex tag", swap("</head>", '<meta name="ROBOTS" content="NOINDEX, follow"></head>'), r => r.noindex === "fix"],
  ["noindex sent by the server", GOOD, r => r.noindex === "fix", "", "noindex, nofollow"],
  ["index tag is fine", swap("</head>", '<meta name="robots" content="index, follow, max-image-preview:large"></head>'), r => r.noindex === "ok"],
  ["Missing canonical", swap('rel="canonical"', 'rel="x"'), r => r.canonical === "improve"],
  ["Two canonicals", swap("</head>", '<link rel="canonical" href="https://example.com/b/"></head>'), r => r.canonical === "fix"],
  ["Canonical points elsewhere", GOOD, r => r.canonical === "improve", "https://example.com/france/"],
  ["Canonical matches without www or end slash", GOOD, r => r.canonical === "ok", "https://www.example.com/germany"],
  ["Canonical to a staging site is not called fine", swap("https://example.com/germany/", "https://staging.example.com/germany/"), r => !r.canonical && r["test-links"] === "fix"],
  ["Missing viewport", swap('name="viewport"', 'name="x"'), r => r.viewport === "fix"],
  ["Missing language", swap(' lang="en"', ""), r => r.lang === "improve"],
  ["Missing sharing picture", swap("og:image", "x"), r => r.social === "improve"],
  ["Broken structured data", swap('{"@type":"WebPage"}', '{"@type":"WebPage",}'), r => r.schema === "fix"],
  ["No H1", swap("<h1>Study in Germany</h1>", ""), r => r.h1 === "fix"],
  ["Two H1s", swap("</h1>", "</h1><h1>Another main heading</h1>"), r => r.h1 === "improve"],
  ["Empty heading", body("<h2> </h2>"), r => r["empty-heading"] === "improve"],
  ["Empty heading in a hidden section is ignored", body("<div hidden><h2></h2></div>"), r => !r["empty-heading"]],
  ["Repeated heading", body("<h2>Fees</h2>"), r => r["repeat-heading"] === "improve"],
  ["Skipped heading level", body("<h4>Deep heading</h4>"), r => r["heading-order"] === "improve"],
  ["Staging link", body('<a href="https://staging.example.com/a">Course list</a>'), r => r["test-links"] === "fix"],
  ["Localhost image", body('<img src="http://localhost:8080/a.png" alt="Chart">'), r => r["test-links"] === "fix"],
  ["Staging address in sharing picture", swap("https://example.com/g.jpg", "https://dev.example.com/g.jpg"), r => r["test-links"] === "fix"],
  ["dev.to is a real site", body('<a href="https://dev.to/post">Post on DEV</a>'), r => r["test-links"] === "ok"],
  ["The word staging in a path is fine", body('<a href="https://example.com/staging-a-play/">Staging a play</a>'), r => r["test-links"] === "ok"],
  ["http image", body('<img src="http://example.com/a.png" alt="Chart">'), r => r.insecure === "fix"],
  ["http text link is not a loaded file", body('<a href="http://example.org/">Example site</a>'), r => !r.insecure],
  ["Missing alt", body('<img src="/a.png">'), r => r.alt === "improve"],
  ["Tracking image in noscript is ignored", body('<noscript><img src="https://t.example/p"></noscript>'), r => r.alt === "ok"],
  ["Click here link", body('<a href="/x/">Click here!</a>'), r => r["vague-links"] === "improve"],
  ["Icon link without text", body('<a href="/x/"><i></i></a>'), r => r["empty-links"] === "improve"],
  ["Icon link with a label is fine", body('<a href="/x/" aria-label="Instagram"><i></i></a>'), r => !r["empty-links"]],
  ["Link to nowhere", body('<a href="#">Book a call</a>'), r => r["dead-links"] === "improve"],
  ["Link to a section is fine", body('<a href="#fees">Go to fees</a>'), r => !r["dead-links"]],
  ["Sample text", body("<p>Lorem ipsum dolor sit amet</p>"), r => r.filler === "fix"],
  ["Part of a page skips head checks", "<h2>Fees</h2><p>Text</p>", r => !r.title && !r.h1 && !r["little-text"]]
];

let passed = 0;
for (const [name, html, ok, address, robots] of TESTS) {
  let good = false, note = "";
  try { const r = levels(html, address, robots); good = ok(r); if (!good) note = " " + JSON.stringify(r); } catch (e) { note = " " + e.message; }
  if (good) passed++;
  const li = document.createElement("li");
  li.className = good ? "pass" : "fail";
  li.textContent = (good ? "Pass: " : "FAIL: ") + name + note;
  document.getElementById("out").append(li);
}
document.getElementById("total").textContent = `${passed} of ${TESTS.length} passed`;
