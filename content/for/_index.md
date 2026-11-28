---
title: "Private"
robots: "noindex, nofollow, noarchive, nosnippet, noimageindex"
sitemap:
  disable: true
# The section page itself is never rendered: /for/ is a 404.
build:
  render: never
  list: never
# Every job page inherits these. `list: never` removes it from site.RegularPages,
# so the sitemap, RSS, /index.json search, llms*.txt and every listing skip it.
cascade:
  type: "for"
  private: true
  plain_layout: true
  searchable: false
  robots: "noindex, nofollow, noarchive, nosnippet, noimageindex"
  sitemap:
    disable: true
  build:
    render: always
    list: never
---
