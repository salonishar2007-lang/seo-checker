// Connects the page to the checks. Everything is added with textContent,
// so code inside the pasted HTML is shown as text and never runs.
"use strict";
const $ = id => document.getElementById(id);
const GROUPS = [["fix", "Fix first"], ["improve", "Worth improving"], ["ok", "Looks fine"]];
const MAX_EXAMPLES = 5;
let report = "";

const SAMPLE = `<!DOCTYPE html>
<html>
<head>
  <title>Home</title>
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex, follow">
  <link rel="canonical" href="https://staging.example.com/study-in-germany/">
</head>
<body>
  <h1>Study in Germany</h1>
  <h1>Study in Germany</h1>
  <h2>Course fees</h2>
  <h4>Public universities</h4>
  <p>Lorem ipsum dolor sit amet, consectetur adipiscing elit.</p>
  <img src="campus.jpg">
  <a href="https://staging.example.com/apply/">Click here</a>
  <a href="#">Book a call</a>
</body>
</html>`;

function el(tag, text, cls) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (cls) node.className = cls;
  return node;
}

function plural(n, word) { return `${n} ${word}${n === 1 ? "" : "s"}`; }

function show({ partial, findings }) {
  const by = level => findings.filter(f => f.level === level);
  const fixes = by("fix").length, improvements = by("improve").length;
  const headline = fixes || improvements
    ? [fixes && `${plural(fixes, "problem")} to fix`, improvements && `${plural(improvements, "thing")} to improve`].filter(Boolean).join(", ")
    : "No common problems found";
  $("headline").textContent = headline;
  $("partial").hidden = !partial;
  const lines = ["SEO page check", $("address").value.trim(), headline].filter(Boolean);

  $("groups").replaceChildren(...GROUPS.filter(([level]) => by(level).length).map(([level, label]) => {
    const box = el("div", "", level), h3 = el("h3", label), list = el("ul", "", "list");
    h3.append(el("span", String(by(level).length), "count"));
    lines.push("", label.toUpperCase());
    by(level).forEach(f => {
      const li = el("li");
      if (level === "ok") { li.textContent = f.title; lines.push(`- ${f.title}`); list.append(li); return; }
      li.append(el("h4", f.title), el("p", f.why));
      const how = el("p"); how.append(el("b", "How to fix it: "), f.fix); li.append(how);
      lines.push(`- ${f.title}`, `  Fix: ${f.fix}`);
      if (f.examples.length) {
        const ul = el("ul", "", "examples");
        f.examples.slice(0, MAX_EXAMPLES).forEach(x => { const e = el("li"); e.append(el("code", x)); ul.append(e); lines.push(`  > ${x}`); });
        const extra = f.examples.length - MAX_EXAMPLES;
        if (extra > 0) { ul.append(el("li", `and ${extra} more`)); lines.push(`  > and ${extra} more`); }
        li.append(ul);
      }
      list.append(li);
    });
    box.append(h3, list);
    return box;
  }));
  report = lines.join("\n");
  $("copied").textContent = "";
  $("result").hidden = false;
  $("result").focus({ preventScroll: true });
  $("result").scrollIntoView({ block: "start" });
}

function fail(message, field) { $("result").hidden = true; $("error").textContent = message; field.focus(); }

function run() {
  const html = $("html").value.trim();
  let address = $("address").value.trim();
  $("error").textContent = "";
  if (!html) return fail("Paste the page's HTML first.", $("html"));
  if (/^\S+$/.test(html) && /^(https?:\/\/|www\.)/i.test(html)) {
    return fail("That's the page's address. This tool needs the HTML. Open \"How do I get a page's HTML?\" for the steps.", $("html"));
  }
  if (!/<[a-z!][^>]*>/i.test(html)) return fail("That doesn't look like HTML. It should have tags such as <title> or <h1>.", $("html"));
  if (address && !/^https?:\/\//i.test(address)) address = "https://" + address;
  if (address && !toUrl(address)?.hostname.includes(".")) return fail("Check the page address, or leave it empty.", $("address"));
  show(checkPage(html, address));
}

$("go").addEventListener("click", run);
$("sample").addEventListener("click", () => { $("html").value = SAMPLE; $("address").value = ""; run(); });
$("clear").addEventListener("click", () => {
  $("html").value = $("address").value = $("file").value = ""; $("error").textContent = ""; $("result").hidden = true; $("html").focus();
});
$("file").addEventListener("change", async e => {
  const file = e.target.files[0];
  if (file) { $("html").value = await file.text(); run(); }
});
$("copy").addEventListener("click", async () => {
  try { await navigator.clipboard.writeText(report); $("copied").textContent = "Copied"; }
  catch { $("copied").textContent = "Couldn't copy. Select the text instead."; }
});
