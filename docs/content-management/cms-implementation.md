# CMS setup

| Part | Where |
|---|---|
| Editor page | `static/admin/index.html`: Decap CMS at an exact version with an integrity hash |
| Content types and fields | `static/admin/config.yml` |
| Local-files helper | `decap-server`, at the exact version in `package.json` (`cms:local`) |
| Shared mode | `scripts/cms-shared.js` |
| Security headers | `netlify.toml`, for `/admin/*` |

## How it picks where to save

`config.yml` names one backend, Git Gateway on the `develop` branch, and sets `local_backend: true`. On
localhost the editor first asks whether the helper answers on port 8081. If it does, edits go to local
files; if not, they go to GitHub through Git Gateway. Other hosts always use Git Gateway.

`publish_mode: editorial_workflow` makes each shared edit a draft pull request. The local-files helper
has no such stages and saves directly.

The helper has no sign-in, so it accepts connections from your own computer only. Leave `BIND_HOST` unset.

## Netlify settings

- **Identity:** on, with registration set to invite only.
- **Git Gateway:** on, in the Identity settings.

## Upgrading

- **Editor:** change the version in `static/admin/index.html` and regenerate the hash with the command in
  that file.
- **Helper:** change the version in `cms:local`, then save something with `npm run dev:cms` to test it.

<!-- docs-map:start (generated: edit the map, then npm run docs:build) -->

---

**Keep reading:** [CMS usage](cms-usage-guide.md)

[Documentation home](../README.md) · [Commands](../commands.md)

<!-- docs-map:end -->
