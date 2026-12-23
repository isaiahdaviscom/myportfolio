---
title: "{{ replace .File.ContentBaseName "-" " " | title }}"
description: ""
date: {{ .Date }}
draft: true
level: start # start | some | deep
audience: [business] # business, designers, developers
# In plain words: three sentences anyone can follow, and why it matters to them.
plain: ""
tags: []
categories: []
sources:
  - { title: "", url: "" }
next: { label: "", url: "" } # the one thing this reader should do now
---

<!-- Write this yourself, from your recording. Delete these notes as you go. -->

## Try it

<!-- One demo or a small thing to do. -->

## How it works

<!-- The explanation you gave aloud, with one picture. -->

{{ "{{% deeper \"the technical part\" %}}" }}

<!-- Code and edge cases. -->

{{ "{{% /deeper %}}" }}

## What I got wrong

<!-- What you believed before you read and tested. -->

## Check yourself

{{ "{{% check \"Question?\" %}}" }}

Answer, and why.

{{ "{{% /check %}}" }}
