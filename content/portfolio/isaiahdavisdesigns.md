---
title: "Isaiah Davis Designs"
description: "The site for my freelance practice, Isaiah Davis Designs, LLC: a Hugo build with a token-driven design system, Storybook component docs and automated quality gates."
date: 2021-04-01T00:00:00Z
draft: false
weight: 40
engagement_type: "freelance"
# Audiences (MCMP v2): one record, presented per audience. Employment work is never studio-visible.
audiences: [employer, client, technical]
visibility: { professional: true, studio: true }
permissions: { publish: true, logo: false, metrics: true }
role: "UX Developer"
start_date: "2021-04"
year: "2021"
client: "Isaiah Davis Designs, LLC"
project_url: "https://isaiahdavis.com"
featured_image: "/images/514/isaiahdavis-cover.jpg"
# Design files from the legacy portfolio (lazy-loaded: nothing loads until opened).
figma_embed: "https://www.figma.com/embed?embed_host=share&url=https%3A%2F%2Fwww.figma.com%2Ffile%2F1PYP1ndtRDptWy2nSuNlr3%2Fisaiahdavis.com%3Ftype%3Ddesign%26mode%3Ddesign%26t%3DlVTeuBD17YdTRk9R-1"
figma_title: "Isaiah Davis Designs design files in Figma"
categories:
  - web-design
tags:
  - Design Systems
  - Performance
  - Frontend
  - Figma
  - Accessibility
technologies:
  - Hugo
  - Tailwind CSS
  - PostCSS
  - Vanilla JavaScript
  - Storybook
  - Netlify
  - Figma

# Every value below can be checked in the repository (counts as of 2026-11-27).
metrics:
  - value: "0"
    label: "Runtime dependencies"
    detail: "No npm packages shipped to visitors; build tools only"
  - value: "33"
    label: "Hugo partials"
    detail: "Reusable templates behind every page"
  - value: "15"
    label: "Storybook stories"
    detail: "Components, layouts and pages documented"
  - value: "5"
    label: "CI quality jobs"
    detail: "Lint/format, security, performance budget, accessibility, build"

stack:
  - Hugo
  - Tailwind CSS v4
  - PostCSS
  - Storybook
  - Netlify
  - GitHub Actions

timeline:
  - phase: "Architecture"
    desc: "Planned the Hugo theme structure, CSS build pipeline and content model before building components, so the system could grow without structural refactoring."
  - phase: "Design System"
    desc: "Built a token-driven design system in CSS custom properties with a Tailwind v4 configuration layer, shared across the site's partials."
  - phase: "Build"
    desc: "Developed every page (home, portfolio, about, contact, case studies) with semantic HTML, accessible focus management and lazy-loaded imagery."
  - phase: "Performance"
    desc: "Optimised images, deferred non-critical scripts and tuned the CSS pipeline, with a CSS size budget enforced in CI."
  - phase: "Quality & Iteration"
    desc: "Every push to develop or master runs formatting, linting, npm audit, a CSS performance budget, pa11y-ci and axe accessibility checks and a full build; CodeQL scans the JavaScript."

lessons:
  - insight: "Building your own product teaches you what clients actually need"
    detail: "Every pain point in designing and building this site (content hierarchy, iteration speed, token naming) changed how I approach client work."
  - insight: "Performance is a form of respect for the visitor"
    detail: "A fast site matters most on a slow connection, which is often where a link gets opened."
  - insight: "A component library is never finished, and that's the point"
    detail: "The partials are a living system; the willingness to keep extending them is what makes them valuable."
---

Isaiah Davis Designs, LLC is my freelance UX and web practice, and this site is its home. It is also
where I practise what I recommend: performance-first architecture, accessible markup and UI systems
that stay maintainable.

The site is built on Hugo, processed through a PostCSS and Tailwind v4 pipeline, documented in
Storybook and deployed to Netlify. GitHub Actions runs quality gates on every push.

## The Challenge

Design and build a portfolio and studio site that is fast on mobile, accessible and honest about my
range of work, and that works as a living proof of concept for the techniques I recommend.

## My Role

As **sole owner and developer**, I made every decision: information architecture, design system,
Hugo theme architecture, CSS build pipeline, image strategy, accessibility checks and Netlify
deployment.

## What I Built

- A Hugo theme with **33 reusable partials** and **no runtime npm dependencies**
- A token-driven design system in CSS custom properties covering colour, spacing, typography, radius
  and shadow
- **15 Storybook stories** documenting components, layouts and page templates, with the accessibility
  add-on
- **5 CI jobs** on every push (Prettier, Stylelint and ESLint; npm audit; a CSS performance budget;
  pa11y-ci and axe; a full build) plus CodeQL analysis
- Consent-gated analytics with a versioned consent record
