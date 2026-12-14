---
title: "Custom Fades"
description: "I built a barbershop's first website in Next.js and React in 2023, measured it two years later, and rebuilt it in Preact and Vite with a Git-based CMS: mobile Lighthouse performance went from 51 to 87 and page weight fell by 76%."
date: 2025-11-28T00:00:00Z
draft: false
feature: true
weight: 45
engagement_type: "freelance"
# Audiences (MCMP v2): one record, presented per audience. Employment work is never studio-visible.
audiences: [employer, client, technical]
visibility: { professional: true, studio: true }
permissions: { publish: true, logo: false, metrics: true }
role: "UX Developer"
start_date: "2023-11"
end_date: "2025-11"
year: "2025"
client: "Custom Fades"
project_url: "https://customfades.com"
featured_image: "/images/514/customfades-cover.jpg"
categories:
  - web-design
tags:
  - Frontend
  - Performance
  - Accessibility
  - JavaScript
  - Netlify
technologies:
  - Next.js and React (2023 build)
  - Preact
  - Vite
  - CSS Modules
  - Decap (Netlify) CMS
  - Netlify
  - Lighthouse
constraints:
  - "Owner-managed content: services, prices, gallery, blog and hours editable without a developer"
  - "Booking runs through an existing Google Calendar appointment page"
  - "Static hosting on Netlify; no server to maintain"
architecture_flow:
  - "Decap CMS (Markdown + JSON in Git)"
  - "Preact SPA (preact-router, CSS Modules)"
  - "Vite build (code splitting, legacy bundle)"
  - "Netlify (static hosting, security headers)"
  - "Google Calendar booking"
component_system:
  - title: "Content loaders"
    copy: "Small loaders read the CMS's Markdown and JSON (gallery, services, blog, forms, site settings) so the owner edits content in an admin UI instead of in code."
  - title: "Brand tokens"
    copy: "Colour, type and spacing live in CSS custom properties, including contrast-safe variants of the brand gold and greys for light and dark sections."
  - title: "Image map"
    copy: "CMS image paths resolve to bundled, hashed assets, so the CMS keeps its simple file names while the build ships optimised WebP files."
spotlight_cards:
  - icon: "search"
    title: "Situation"
    headline: "My first build was slow on phones"
    copy: "My 2023 Next.js build scored 51 for mobile performance, with about five seconds of main-thread blocking and a 2.9 MB page."
    href: "#cs-problem-heading"
    label: "See the problem"
  - icon: "layers"
    title: "Decision"
    headline: "A lighter stack the owner can edit"
    copy: "Preact and Vite keep the JavaScript small; a Git-based CMS lets the shop update services, prices and the gallery itself."
    href: "#cs-architecture-heading"
    label: "See the architecture"
  - icon: "trending-up"
    title: "Outcome"
    headline: "Measured, not estimated"
    copy: "Lighthouse lab runs: mobile performance 87, and 100 for accessibility, best practices and SEO, at a quarter of the page weight."
    href: "#cs-story-heading"
    label: "See the results"

# Lighthouse 12.8.2 lab data, 2026-11-27, median of three mobile runs (simulated throttling).
# "Before" = my 2023 Next.js build, still the live site; "after" = the rebuild's production build served locally.
# Reports: robertswebsite/docs/lighthouse/2026-11-27/.
metrics:
  - value: "51 → 87"
    label: "Mobile performance"
    detail: "Lighthouse lab score, median of 3 runs"
  - value: "100"
    label: "A11y · BP · SEO"
    detail: "Up from 95 · 96 · 100 on the previous site"
  - value: "−76%"
    label: "Page weight"
    detail: "2,880 KiB → 697 KiB on the home page"
  - value: "5.2 s → 70 ms"
    label: "Total blocking time"
    detail: "Mobile, simulated throttling"

stack:
  - Preact 10
  - Vite 5
  - CSS Modules
  - Decap CMS
  - Netlify
  - Lighthouse 12

story_image: "/images/customfades/mobile.webp"
story_image_alt: "The rebuilt Custom Fades site on three phone screens: hero, services and the Wall of Fades gallery"

full_bleed_sections:
  - image: "/images/customfades/previous-site.webp"
    alt: "My 2023 Custom Fades home page: an arched Custom Fades wordmark over a dark clipper photo"
    eyebrow: "Before"
    headline: "Version 1: my 2023 Next.js build"
    copy: "Still the live site: mobile performance 51, about five seconds of blocking JavaScript and React hydration errors in the console."
  - image: "/images/customfades/rebuild-hero.webp"
    alt: "The rebuilt Custom Fades hero: CUSTOM FADES in a serif display face over a clipper photo, with a gold call-to-action button"
    eyebrow: "After"
    headline: "Version 2: the 2025 rebuild"
    copy: "Preact and Vite with content from a Git-based CMS: mobile performance 87 and 100 for accessibility, best practices and SEO in the same lab test."

process_image: "/images/customfades/lighthouse-previous-desktop.webp"
process_image_alt: "Lighthouse report for my 2023 build, the live site, on desktop: performance 75, accessibility 95, best practices 96, SEO 100"

artifact_image: "/images/customfades/lighthouse-final-desktop.webp"
artifact_image_alt: "Lighthouse report for the rebuilt site on desktop: performance 97, accessibility 100, best practices 100, SEO 100"

gallery:
  - src: "/images/customfades/services.webp"
    alt: "Services section with Haircut and Haircut + Beard cards, prices in a deepened brand gold and Book Now buttons"
    caption: "Services and prices come from the CMS; the gold was deepened for text on white (2.0:1 → 4.7:1 contrast)."
  - src: "/images/customfades/about.webp"
    alt: "About Me section on a dark background with the owner's cut-out photo over the Custom Fades badge logo"
    caption: "The badge behind the portrait was a 606 KB traced SVG; it now ships as a 69 KB WebP at twice its display size."
  - src: "/images/customfades/wall-of-fades.webp"
    alt: "Wall of Fades gallery: ten haircut photos in a grid, each with a save-to-favourites heart"
    caption: "The Wall of Fades: ten CMS-managed photos converted to WebP, about 75% lighter with no visible loss."

timeline:
  - phase: "First build (2023)"
    desc: "Built the shop's first site in Next.js and React, starting from Netlify's Next.js starter: the shop's pages, an embedded booking form and analytics tagging."
  - phase: "Rebuild (2025)"
    desc: "Replaced my Next.js site with a Preact SPA built by Vite: preact-router pages, CSS Modules and a legacy bundle for older browsers."
  - phase: "Content model"
    desc: "Moved services, prices, the gallery, blog posts, forms and site settings into Decap CMS collections stored as Markdown and JSON in the repository."
  - phase: "Production prep"
    desc: "Audited the build for deployment: browser-safe content loading, removed debug logging, security headers and an SPA fallback in netlify.toml."
  - phase: "Measure"
    desc: "Ran Lighthouse against my live 2023 build and the new production build (three mobile runs each, plus desktop) to find what actually cost time and points."
  - phase: "Optimise"
    desc: "Converted photos and the profile to WebP, replaced the traced logo SVG, preloaded the hero, loaded fonts without blocking, fixed contrast and heading order, and replaced template metadata."
  - phase: "Verify"
    desc: "Re-ran the same Lighthouse set, checked the home, contact and blog pages, and committed the reports with their method next to the code."

lessons:
  - insight: "Choose the stack for the site, not out of habit"
    detail: "My first version used a full React framework for what is mostly a brochure site. Preact keeps the same component model with far less JavaScript to download and run, which is where most of the blocking time went."
  - insight: "Measure the live site before rewriting it"
    detail: "Auditing my own first build showed the biggest costs were images and blocking JavaScript, not the layout, which set the priorities for everything after."
  - insight: "Template leftovers are a real SEO bug"
    detail: "The new build still shipped a starter's title, description, manifest and social tags; search engines and link previews would have described the wrong business."
  - insight: "Fix contrast with tokens, not one-off colours"
    detail: "Adding on-light and on-dark variants of the brand colours fixed every failing element at once and keeps future sections compliant."
---

## Introduction

Custom Fades is a barbershop that takes bookings online. Through my practice, Isaiah Davis Designs, I
built the shop's first site in Next.js and React in 2023. In 2025 I measured that build, found it was
slow on phones, and rebuilt it in Preact and Vite. This case study covers both versions: what the first
one taught me, and the measured performance and accessibility pass on the second.

## The Challenge

My 2023 site, still the live one, worked but was slow on phones. In a Lighthouse lab test it scored
**51 for mobile performance**, with roughly **five seconds of main-thread blocking** and a **2.9 MB**
home page. Its console also logged React hydration errors.

The goals for the rebuild were a lighter, faster site; content the owner could update without a
developer (services, prices, hours, the gallery and blog posts); and booking through the shop's
existing Google Calendar appointment page.

## My Role

I built both versions as the developer at Isaiah Davis Designs. For the rebuild I handled architecture,
the CMS content model, components and styling, the Netlify configuration, and the Lighthouse audit and
optimisation work.

## Version 1: Next.js (2023)

I started from Netlify's Next.js starter and built the shop's pages in React, with an embedded booking
form and analytics tagging. It did the job, and it is still the live site. Two years later, measuring it
showed what it cost on a phone: a framework's worth of JavaScript to download and hydrate for a site that
is mostly static content, and hydration errors where the server and browser renders didn't match.

## Version 2: What I Built (2025)

- A **Preact** single-page app built with **Vite**: routing with preact-router, styling with CSS Modules,
  code splitting, and a legacy bundle for older browsers
- A **Decap CMS** admin, with services, gallery photos, blog posts, forms and site settings stored as
  Markdown and JSON in Git
- A Wall of Fades gallery with saved favourites, a services section, an about section, a blog and a
  contact form
- Netlify hosting with security headers and an SPA fallback

## Measuring and Optimising

I ran Lighthouse 12.8.2 three times on mobile and once on desktop, first against my live 2023 build and then
against the rebuild's production build, and worked through what the reports showed:

- **Images:** gallery photos and the profile image now ship as WebP (gallery 1.68 MB → 418 KB, profile
  234 KB → 12 KB). The CMS keeps its original file names; an image map points them at the optimised files.
- **The logo:** a 606 KB traced SVG used as a decorative background became a 69 KB WebP at twice its
  display size.
- **Hero:** the hero image is the largest contentful paint, so it is now preloaded. That also fixed a path
  the CMS referenced but the hashed build never produced.
- **Fonts:** Google Fonts load without blocking first paint.
- **Accessibility:** contrast-safe colour tokens (gold on white went from 2.0:1 to 4.7:1) and footer
  headings that no longer skip a level.
- **SEO and metadata:** the build still carried a starter template's title, description, social tags and
  web app manifest. These now describe Custom Fades, with a canonical URL, a social image, a robots.txt
  and a favicon.

## Results

Lighthouse 12.8.2, lab data, median of three mobile runs:

| | 2023 build (live) | 2025 rebuild |
| --- | --- | --- |
| Performance (mobile) | 51 | 87 |
| Performance (desktop) | 75 | 97 |
| Accessibility | 95 | 100 |
| Best practices | 96 | 100 |
| SEO | 100 | 100 |
| Total blocking time (mobile) | 5,190 ms | 70 ms |
| Home page weight | 2,880 KiB | 697 KiB |

The contact and blog pages also score 100 for accessibility.

## Limitations

- **The rebuild is not deployed yet.** customfades.com still serves my 2023 build, so the "after"
  column comes from the production build served locally with `vite preview`, which does not compress
  files. Netlify does, so deployed transfer sizes should be the same or smaller.
- These are **lab measurements**, not field data from real visitors. Field Core Web Vitals will only be
  available once the rebuild is live and has traffic.
- The before and after columns are **two different codebases**, my 2023 build and the rebuild, not the
  same code before and after a change.
