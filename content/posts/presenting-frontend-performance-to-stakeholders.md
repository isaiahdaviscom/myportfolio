---
title: "How to Present Frontend Performance Work to People Who Don't Write Code"
description: "Technical wins disappear in a vacuum. A stakeholder communication framework for making performance improvements visible, credible and decision-ready, without turning every update into a lecture."
date: 2026-03-05T09:00:00-06:00
lastmod: 2026-11-30T09:00:00-06:00
# Draft. Rewritten 2026-11-30 as a general essay: every figure below is a hypothetical example, and no
# employer project, figure or person is described (confidentiality review).
draft: true
level: some
audience: [developers]
tags:
  - performance
  - communication
  - leadership
  - frontend
  - process
categories:
  - process
---

Say a project halves a page's load time. Inside an engineering team, that number leads the sprint
retro. In a stakeholder review, it can lead to a blank stare and the follow-up question: _"What does
that mean for us?"_

Technical excellence is only half the job. The other half is making the work legible to the people
who fund it, prioritize it, and ultimately decide whether you get to keep doing it. This is the
framework I use to bridge that gap. The numbers in it are illustrations, not results from a
particular project.

---

## The Mistake: Reporting Technical Metrics First

The reflex is to open the update with the metrics you're most proud of: _"Lighthouse score up 40
points. Time to Interactive down 4 seconds. LCP from 6 s to 2 s."_

To a frontend engineer, that's a sentence worth celebrating. To a product manager or an operations
director, it's a technical vocabulary test that immediately signals: _this update is not for me._

Technical metrics are evidence. They are not the story. Lead with the story.

---

## Lead With the User Experience, Not the Number

Before-and-after performance work is inherently visual and concrete. Use that.

A filmstrip from WebPageTest, two side-by-side page loads, one old and one new, communicates an
improvement more viscerally than any benchmark number. A stakeholder watching the old version show a
white screen for several seconds while the new one renders almost at once doesn't need to know what
LCP means. They've already felt the difference.

The story structure that works:

1. **Here's what it felt like before**: concrete, user-experience-first, no jargon
2. **Here's what it feels like now**: same frame of reference
3. **Here's the number that proves it**: the metric becomes _supporting evidence_ for what they
   already experienced, not the primary claim

The metric gains credibility because the audience has already agreed with the premise. They just
watched it load fast.

---

## Translate Technical Metrics Into Business Outcomes

Every performance metric has a business translation. Use the translation, not the original.
Illustrative examples:

| Technical metric                          | Business language                                             |
| ----------------------------------------- | ------------------------------------------------------------- |
| Time to Interactive: 4 s faster           | People wait 4 fewer seconds before they can act               |
| Fewer support tickets about slowness      | Fewer interruptions each quarter, and the hours that saves    |
| Lighthouse performance and SEO improved   | Pages meet Google's recommendations that feed search ranking  |
| Accessibility work aligned with WCAG AA   | Usable by more people, including people on assistive technology |

The last one matters more than it looks. An accessibility result translates into _who can now use
the product_: people on older devices, people using screen readers or magnification. That's a
productivity and reach claim. It lands differently in a review meeting than "we passed the
accessibility audit."

---

## Tie the Work to a Previous Commitment

Stakeholders are most receptive to performance updates when the improvement connects back to a
target they already agreed to: _"We committed to getting this page under 2 seconds. It's there now.
Here's what changed."_

This sounds obvious. In practice it requires setting a measurable target at the _start_ of the
work: not just "we'll improve performance" but "we'll measure average load time on a typical
connection and get it to X seconds." Vague commitments produce vague updates. Specific commitments
produce specific evidence of delivery.

Before any performance project, I document:

- The current baseline (with a permalink to the Lighthouse report or WebPageTest run)
- The defined success metric (what number, measured how, by when)
- The agreed scope (which pages, which network conditions)

When the project is done, the update writes itself: here's the baseline, here's the outcome,
here's the measurement method.

---

## The One Thing That Changes How Every Review Goes

Brief the right person before the meeting.

In any organization with more than a few stakeholders, there's usually one person in the room whose
opinion carries the most weight. Briefing them before the meeting, with a 10-minute conversation or
a shared doc the day before, means the most important person in the room isn't encountering your
work cold.

When that person asks a question in the meeting, it's usually one you already answered one-on-one:
_"So this is the page the team uses every day?"_ Yes. _"And it used to be slow?"_ Yes. _"And now
it isn't?"_ Yes. _"Good."_

The technical explanation, the method, the caveats: all of that becomes supporting detail behind an
outcome the room already understands.

---

## What Good Communication Looks Like in Practice

A stakeholder review that works might look like this:

1. A filmstrip comparison: 30 seconds, no narration needed
2. Three numbers on one slide: load time, page weight and one user-facing outcome
3. One user story: a real comment from someone who uses the product, shared with their permission
4. A timeline showing what shipped when

The technical detail (the CSS architecture, the bundle strategy, the focus management) goes in
backup slides. Often nobody opens them.

---

## The Underlying Principle

Technical work earns its place in an organization by making the organization's problems smaller.
The communication job is to make that connection visible: to translate what happened at the
engineer's desk into something meaningful at the business decision level.

You don't need to dumb it down. You need to plug it into the context your audience already cares
about. The technical depth is what makes the outcome credible. The business framing is what makes
it legible.

Both halves matter.

---

_Want to compare notes on what's worked in your organization? [Get in touch](/contact/)._
