<!-- Release pull request: develop → master. Title: "Release X.Y.Z: headline".
     Merging publishes isaiahdavis.com and costs 15 Netlify credits.
     Process: docs/deployment/release-process.md#9-releasing-to-production -->

## Release X.Y.Z

**Type:** patch / minor / major

### What visitors will notice

-

### Shipped but hidden

<!-- Drafts and feature flags that stay off in production. -->

-

### Pull requests included

- #

## Before merging

- [ ] Version bumped on `develop` (`node cli.js version bump …`); footer shows X.Y.Z on the develop site
- [ ] `CHANGELOG.md` entry added
- [ ] `npm run verify:develop` passes
- [ ] Netlify credits: at least 15 left (Team → Usage & billing)
- [ ] All checks green on this pull request

## After merging

- [ ] Tag: `git tag -a vX.Y.Z origin/master -m "…"` and `git push origin vX.Y.Z`
- [ ] GitHub release created from the tag
- [ ] `npm run verify:production` passes
- [ ] Changed pages checked by hand (desktop and phone)
