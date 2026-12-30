# SEO page checker

A free web tool that opens a page by its address and lists common SEO problems, why they matter and how to fix them.

**Try it:** https://salonishar2007-lang.github.io/seo-checker/

## Why I made it

During my internship I worked on a WordPress website and fixed problems such as staging links and duplicate headings. Checking pages by hand was slow, so I built a tool that finds these mistakes from a page's code.

## What it does

1. You enter a page's address. For blocked or private pages, you can paste the HTML instead.
2. It runs up to 20 checks and sorts the results into **Fix first**, **Worth improving** and **Looks fine**.
3. Each problem comes with a reason, a fix and examples from your page.
4. You can copy the report as text.

The address goes to a small helper that opens the page. The tool doesn't save it. Pasted HTML stays on your own device.

## What it checks

| Area | Checks |
|---|---|
| Search | noindex tag, title, meta description, canonical link, structured data that can't be read |
| Headings | missing or multiple H1s, empty headings, repeated headings, skipped levels |
| Links and files | links to staging or test sites, insecure `http` files, links with no text, vague text such as "click here", links that go nowhere |
| Page basics | phone setup, page language, sharing title and picture |
| Content | images without alt text, leftover sample text, very little text |

There is no score out of 100. A single number would hide which problems matter most.

## How it works

Browsers normally don't let one website read another, so the page can't open other sites by itself. A small helper on Cloudflare Workers does that part:

1. The page sends the address to the helper.
2. The helper opens the page and sends back its HTML.
3. The checks run in your browser.

The helper has limits so it is harder to misuse. It only answers requests that say they come from this website, only opens public web pages, checks every redirect, and stops at 3 MB or 12 seconds.

The browser's built-in `DOMParser` turns the pasted HTML into a document without running its scripts or loading its images. `checks.js` then looks through that document and returns a list of findings. `app.js` shows them as plain text, so pasted code never runs.

## Files

| File | What it does |
|---|---|
| `index.html` | The page |
| `style.css` | How it looks |
| `checks.js` | All the checks |
| `app.js` | Connects the page to the checks |
| `config.js` | The helper's address |
| `tests.html`, `tests.js` | 40 tests for the checks |
| `helper/worker.js` | The helper that opens pages |
| `helper/test.mjs` | 27 tests for the helper |

## Tests

[Open the tests page](https://salonishar2007-lang.github.io/seo-checker/tests.html) to run the checks in your browser. For the helper, install [Node.js](https://nodejs.org) and run `node helper/test.mjs`. Most tests break one thing on a good page and check that the tool notices. Some check that it doesn't complain about things that are fine.

## Limits

- The test pages are made up. It has not yet been checked against a set of real websites.
- It reads one page at a time. Some websites block the helper, and it can't open pages that need a login.
- It only sees the HTML the website sends. Text added later by JavaScript is missed.
- It finds test sites by their address, for example `staging.` or `dev.`, so it can miss unusual ones.
- It doesn't measure speed, content quality or links from other sites, and it can't predict rankings.

## About

Made by Saloni, a BSc Computer Science student. The idea was developed and the code was written with help from Claude, an AI assistant.
