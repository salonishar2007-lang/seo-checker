// The brain of the tool. It reads HTML and returns a list of findings.
// Levels: "fix" = sort this out first, "improve" = worth doing, "ok" = looks fine.
"use strict";

const VAGUE = new Set(["click here", "here", "read more", "learn more", "know more", "more", "link", "this link"]);

// Is this address a test copy of a site, not the real one?
function isTestHost(host) {
  if (!host) return false;
  if (host === "localhost" || /^(127|10)\.\d+\.\d+\.\d+$/.test(host) || /^192\.168\./.test(host)) return true;
  if (/\.(local|localhost|test)$/.test(host)) return true;
  if (/\.(instawp\.(xyz|co|link)|wpengine\.com|cloudwaysapps\.com)$/.test(host)) return true;
  // Look only at subdomains, so a real site such as dev.to is not flagged.
  return host.split(".").slice(0, -2)
    .some(part => /^(staging|stage|stg|dev|test|testing|uat|preprod)\d*$|^(staging|dev|test)-|-(staging|dev|test)$/.test(part));
}

function toUrl(value, base) {
  try { return new URL(value.trim(), base || "https://page.invalid"); } catch { return null; }
}

function clean(text) { return (text || "").replace(/\s+/g, " ").trim(); }
function short(text, n = 90) { text = clean(text); return text.length > n ? text.slice(0, n - 1) + "…" : text; }

// robotsHeader is the X-Robots-Tag the website sent, if the helper opened the page.
function checkPage(html, pageAddress, robotsHeader = "") {
  // DOMParser reads the HTML without running its scripts or loading its images.
  const doc = new DOMParser().parseFromString(html, "text/html");
  const all = sel => [...doc.querySelectorAll(sel)].filter(el => !el.closest("noscript"));
  const partial = !/<(!doctype|html|head|title|meta)\b/i.test(html);
  const findings = [];
  const add = (level, id, title, why = "", fix = "", examples = []) =>
    findings.push({ level, id, title, why, fix, examples: [...new Set(examples)] });

  if (!partial) checkHead();
  checkHeadings();
  checkLinksAndFiles();
  checkImages();
  checkContent();

  const order = { fix: 0, improve: 1, ok: 2 };
  findings.sort((a, b) => order[a.level] - order[b.level]);
  return { partial, findings };

  function checkHead() {
    const robots = all('meta[name="robots" i], meta[name="googlebot" i]').map(m => m.getAttribute("content") || "");
    if (robotsHeader) robots.push("X-Robots-Tag: " + robotsHeader);
    if (robots.some(c => /\b(noindex|none)\b/i.test(c))) {
      add("fix", "noindex", "Search engines are told not to show this page",
        "A noindex setting keeps the page out of search results. It is often left behind after a site is built.",
        "Remove noindex if people should find this page. Keep it for private or thank-you pages.", robots);
    } else add("ok", "noindex", "No noindex setting found");

    const titles = all("title").filter(t => !t.closest("svg")).map(t => clean(t.textContent));
    if (!titles.length || !titles[0]) {
      add("fix", "title", "The page has no title", "The title is usually the clickable line in search results.",
        "Add one clear title that says what this page is about.");
    } else if (titles.length > 1) {
      add("fix", "title", `The page has ${titles.length} titles`, "Search engines may pick the wrong one.",
        "Keep one title. Two SEO plugins, or a theme and a plugin, can both be adding one.", titles.map(t => short(t)));
    } else if (titles[0].length > 65) {
      add("improve", "title", `The title is long (${titles[0].length} characters)`,
        "There is no fixed limit, but long titles often get cut off in results.",
        "Put the most important words first and aim for about 60 characters.", [short(titles[0], 140)]);
    } else if (titles[0].length < 15) {
      add("improve", "title", `The title is very short (${titles[0].length} characters)`,
        "It may not tell people what they'll find.", "Say what the page offers, for example the topic and place.", titles);
    } else add("ok", "title", "One title with a good length");

    const descs = all('meta[name="description" i]').map(m => clean(m.getAttribute("content")));
    if (!descs.length || !descs[0]) {
      add("improve", "description", "There is no meta description",
        "Search engines may use it as the text under your title. Without it, they choose text from the page.",
        "Write one or two sentences that summarise the page and give a reason to click.");
    } else if (descs.length > 1) {
      add("improve", "description", `There are ${descs.length} meta descriptions`, "Only one is needed.",
        "Keep the best one. Two plugins may both be adding it.", descs.map(d => short(d)));
    } else if (descs[0].length > 170 || descs[0].length < 50) {
      add("improve", "description", `The meta description is ${descs[0].length > 170 ? "long" : "short"} (${descs[0].length} characters)`,
        "There is no fixed limit, but long ones get cut off and short ones waste the space.",
        "Aim for roughly 70 to 160 characters.", [short(descs[0], 200)]);
    } else add("ok", "description", "One meta description with a good length");

    const canon = all('link[rel~="canonical" i]').map(l => l.getAttribute("href") || "");
    const here = pageAddress ? toUrl(pageAddress) : null;
    const same = u => u.host.replace(/^www\./, "") + u.pathname.replace(/\/$/, "") + u.search;
    if (!canon.length) {
      add("improve", "canonical", "There is no canonical link",
        "It tells search engines which address is the main one when a page opens at several addresses.",
        "Add a canonical link to the page's own full address. Most SEO plugins do this.");
    } else if (canon.length > 1) {
      add("fix", "canonical", `There are ${canon.length} canonical links`, "Mixed signals can make search engines ignore all of them.",
        "Keep only one.", canon);
    } else if (!/^https?:\/\//i.test(canon[0].trim())) {
      add("improve", "canonical", "The canonical link is not a full address", "Short addresses are easy to misread.",
        "Use the full address, starting with https://.", [canon[0] || "(empty)"]);
    } else if (here && toUrl(canon[0]) && same(here) !== same(toUrl(canon[0]))) {
      add("improve", "canonical", "The canonical link points to a different page",
        "This asks search engines to show the other page instead of this one. Sometimes that is deliberate.",
        "Check it. If this page should appear in search, point the link to itself.", [canon[0]]);
    } else if (!isTestHost(toUrl(canon[0])?.hostname)) add("ok", "canonical", "One canonical link");

    if (!all('meta[name="viewport" i]').length) {
      add("fix", "viewport", "The page is not set up for phones", "Without a viewport tag, phones show a tiny desktop page.",
        "Add this inside the head.", ['<meta name="viewport" content="width=device-width, initial-scale=1">']);
    } else add("ok", "viewport", "Set up for phone screens");

    if (!clean(doc.documentElement.getAttribute("lang"))) {
      add("improve", "lang", "The page language is not set", "It helps screen readers and translation tools.",
        "Add it to the html tag.", ['<html lang="en">']);
    } else add("ok", "lang", "Page language is set");

    const missing = ["og:title", "og:image"].filter(p => !all(`meta[property="${p}"]`).some(m => clean(m.getAttribute("content"))));
    if (missing.length) {
      add("improve", "social", "Sharing details are missing",
        "They control the title and picture shown when someone shares the link on WhatsApp or LinkedIn.",
        "Add these tags. Most SEO plugins have a social section.", missing);
    } else add("ok", "social", "Sharing title and picture are set");

    const data = all('script[type="application/ld+json" i]');
    const broken = data.filter(s => { try { JSON.parse(s.textContent); return false; } catch { return true; } });
    if (broken.length) {
      add("fix", "schema", "Structured data is broken", "Search engines can't read it, usually because of a missing comma or quote.",
        "Correct it, then test it with Google's Rich Results Test.", broken.map(s => short(s.textContent)));
    } else if (data.length) add("ok", "schema", "Structured data can be read");
  }

  function checkHeadings() {
    // Hidden sections are skipped: scripts often fill them in later.
    const heads = all("h1,h2,h3,h4,h5,h6").filter(h => !h.closest("[hidden]")).map(h => ({
      level: +h.tagName[1],
      text: clean(h.textContent) || clean([...h.querySelectorAll("img[alt]")].map(i => i.alt).join(" "))
    }));
    const h1 = heads.filter(h => h.level === 1);
    if (!partial || h1.length) {
      if (!h1.length) {
        add("fix", "h1", "There is no main heading (H1)", "It tells visitors and search engines the topic of the page.",
          "Make the main visible heading an H1.");
      } else if (h1.length > 1) {
        add("improve", "h1", `There are ${h1.length} main headings (H1)`,
          "Search engines can handle this, but one clear main heading is easier to follow. A theme often adds the second one.",
          "Keep one H1 and change the others to H2.", h1.map(h => short(h.text) || "(empty H1)"));
      } else if (h1[0].text) add("ok", "h1", "One main heading (H1)");
    }
    const empty = heads.filter(h => !h.text);
    if (empty.length) {
      add("improve", "empty-heading", `${empty.length} empty heading${empty.length > 1 ? "s" : ""}`,
        "Screen readers announce them, but there is nothing to read.", "Add text or delete them.", empty.map(h => `Empty H${h.level}`));
    }
    const count = {};
    heads.filter(h => h.text).forEach(h => { const k = h.text.toLowerCase(); (count[k] ||= { text: h.text, n: 0 }).n++; });
    const repeated = Object.values(count).filter(c => c.n > 1);
    if (repeated.length) {
      add("improve", "repeat-heading", "Some headings are repeated", "Repeated headings make sections hard to tell apart.",
        "Make each one specific to its section.", repeated.map(c => `${short(c.text)} (${c.n} times)`));
    }
    const jumps = [];
    heads.forEach((h, i) => { if (i && h.level > heads[i - 1].level + 1) jumps.push(`H${heads[i - 1].level} to H${h.level}: ${short(h.text)}`); });
    if (jumps.length) {
      add("improve", "heading-order", "Heading levels are skipped", "Skipped levels make the page outline harder to follow.",
        "Go down one level at a time, such as H2 then H3.", jumps);
    } else if (heads.length > 1) add("ok", "heading-order", "Headings are in order");
  }

  function checkLinksAndFiles() {
    const refs = all("[href], [src], form[action], meta[content]").flatMap(el => {
      if (el.tagName === "META") {
        const c = el.getAttribute("content") || "";
        return /^https?:\/\//i.test(c.trim()) ? [{ el, value: c }] : [];
      }
      return ["href", "src", "action"].filter(a => el.hasAttribute(a)).map(a => ({ el, value: el.getAttribute(a) }));
    });
    const test = refs.filter(r => { const u = toUrl(r.value, pageAddress); return u && isTestHost(u.hostname) && /^(https?:)?\/\//i.test(r.value.trim()); });
    if (test.length) {
      add("fix", "test-links", `${test.length} link${test.length > 1 ? "s point" : " points"} to a test site`,
        "Visitors and search engines can end up on an unfinished copy of the site.",
        "Replace the test address with the live one. A search-and-replace plugin can do this across a whole site. Back up first.",
        test.map(r => short(r.value, 120)));
    } else add("ok", "test-links", "No links to test sites");

    const insecure = refs.filter(r => r.el.tagName !== "A" && r.el.tagName !== "META" && /^http:\/\//i.test(r.value.trim())
      && !isTestHost(toUrl(r.value)?.hostname) && (r.el.tagName !== "LINK" || /stylesheet|icon|preload/i.test(r.el.rel)));
    if (insecure.length) {
      add("fix", "insecure", "Some files load without security (http)", "Browsers may block them, so images or styles can break.",
        "Change http:// to https:// and check that each file still opens.", insecure.map(r => short(r.value, 120)));
    }

    const links = all("a[href]");
    const name = a => clean(a.textContent) || clean(a.getAttribute("aria-label")) || clean(a.title)
      || clean([...a.querySelectorAll("img[alt]")].map(i => i.alt).join(" "));
    const nameless = links.filter(a => !name(a));
    if (nameless.length) {
      add("improve", "empty-links", `${nameless.length} link${nameless.length > 1 ? "s have" : " has"} no text`,
        "Often an icon or picture. Screen readers can't say where it goes.",
        "Add link text, or alt text to the picture inside it.", nameless.map(a => short(a.getAttribute("href"), 120) || "(empty link)"));
    }
    const vague = links.filter(a => VAGUE.has(name(a).toLowerCase().replace(/[^a-z ]/g, "").trim()));
    if (vague.length) {
      add("improve", "vague-links", `${vague.length} link${vague.length > 1 ? "s use" : " uses"} vague text`,
        "\"Click here\" doesn't tell anyone what is on the other side.",
        "Describe the destination, such as \"See the fee details\".", vague.map(a => `${name(a)} → ${short(a.getAttribute("href"), 80)}`));
    }
    const dead = links.filter(a => /^\s*(#|javascript:.*)?\s*$/i.test(a.getAttribute("href")));
    if (dead.length) {
      add("improve", "dead-links", `${dead.length} link${dead.length > 1 ? "s go" : " goes"} nowhere`,
        "These are often unfinished buttons. Some may be menu buttons, which is fine.",
        "Click each one on the live page and add the right address if nothing happens.", dead.map(a => name(a) || "(no text)"));
    }
    if (links.length && !nameless.length && !vague.length && !dead.length) add("ok", "links", "Links have clear text and an address");
  }

  function checkImages() {
    const images = all("img");
    const noAlt = images.filter(i => !i.hasAttribute("alt"));
    if (noAlt.length) {
      add("improve", "alt", `${noAlt.length} of ${images.length} image${images.length > 1 ? "s" : ""} missing alt text`,
        "Alt text describes the picture to people who can't see it and helps image search.",
        "Describe each useful picture in a few words. For decoration, use an empty alt=\"\".",
        noAlt.map(i => short(i.getAttribute("src") || i.getAttribute("data-src") || "(no address)", 120)));
    } else if (images.length) add("ok", "alt", "Every image has an alt setting");
  }

  function checkContent() {
    const body = doc.body.cloneNode(true);
    body.querySelectorAll("script,style,noscript,svg").forEach(el => el.remove());
    const text = clean(body.innerHTML.replace(/<[^>]+>/g, " "));
    const filler = text.match(/lorem ipsum[^.]{0,40}|your (?:heading|text|content) (?:goes )?here|add your (?:heading|text) here/gi);
    if (filler) {
      add("fix", "filler", "Sample text was left on the page", "It makes the page look unfinished.",
        "Replace it with real text or remove it.", filler.map(f => short(f)));
    }
    const words = text ? text.split(" ").length : 0;
    if (!partial && words < 50) {
      add("improve", "little-text", `Very little text in the code (${words} words)`,
        "The page may be nearly empty, or JavaScript may add the text later, which this tool can't see.",
        "Open the page and check that the main information is there.");
    }
  }
}
