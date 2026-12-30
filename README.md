# SEO page checker

A free web page that reads a page's HTML and lists common SEO problems, why they matter and how to fix them.

**Try it:** https://salonishar2007-lang.github.io/seo-checker/

## Why I made it

During my internship I worked on a WordPress website and fixed problems such as staging links and duplicate headings. Checking pages by hand was slow, so I built a tool that finds these mistakes from a page's code.

## What it does

1. You paste a page's HTML or choose a saved `.html` file.
2. It runs up to 20 checks and sorts the results into **Fix first**, **Worth improving** and **Looks fine**.
3. Each problem comes with a reason, a fix and examples from your page.
4. You can copy the report as text.

The check runs on your own device. Your HTML is not uploaded or saved.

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

The browser's built-in `DOMParser` turns the pasted HTML into a document without running its scripts or loading its images. `checks.js` then looks through that document and returns a list of findings. `app.js` shows them as plain text, so pasted code never runs.

## Files

| File | What it does |
|---|---|
| `index.html` | The page |
| `style.css` | How it looks |
| `checks.js` | All the checks |
| `app.js` | Connects the page to the checks |
| `tests.html`, `tests.js` | 37 tests |

## Tests

[Open the tests page](https://salonishar2007-lang.github.io/seo-checker/tests.html) to run them in your browser. Most tests break one thing on a good page and check that the tool notices. Some check that it doesn't complain about things that are fine.

## Limits

- The test pages are made up. It has not yet been checked against a set of real websites.
- It reads one page at a time and can't open a web address for you.
- It only sees the HTML you paste. Text added later by JavaScript is missed.
- It finds test sites by their address, for example `staging.` or `dev.`, so it can miss unusual ones.
- It doesn't measure speed, content quality or links from other sites, and it can't predict rankings.

## About

Made by Saloni, a BSc Computer Science student. The idea was developed and the code was written with help from Claude, an AI assistant.
