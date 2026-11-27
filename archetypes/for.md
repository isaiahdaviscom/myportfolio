---
# Private, job-tailored page. Create with:
#   hugo new for/<role>-<random-6-chars>.md
# Keep a random suffix in the filename: the URL is the only access control.
title: "{{ replace .File.ContentBaseName "-" " " | title }}"
draft: true
company: ""
role: ""
job_url: ""
# Optional. After this date the page stops being published.
expiryDate: {{ (now.AddDate 0 2 0).Format "2006-01-02" }}

headline: "Why I'm a strong fit for this role."
intro: >-
  Two or three sentences, written for this team. Lead with the outcome you would deliver.

# status: match | adjacent | gap
# `evidence` must be true and checkable. Use `gap` honestly and say how you would close it.
requirements:
  - label: "Requirement copied from the posting"
    status: "match"
    evidence: "One concrete sentence of proof."
    link: "/portfolio/sandc/"
    link_label: "S&C dashboards case study"

highlights:
  - "Measurable result that maps to this role."

work:
  - "sandc"

approach:
  - title: "First 30 days"
    copy: "Listen, audit, ship one small thing."

closing: "What you want to happen next."
---
