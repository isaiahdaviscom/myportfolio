# CMS usage

The editor is at `/admin/`. Where you open it, and how you started it, decides where your edits go.

| | Local files | Shared content | Live site |
|---|---|---|---|
| **Start** | `npm run dev:cms` | `npm run dev:cms:shared` | nothing |
| **Open** | `http://localhost:1313/admin/` | `http://localhost:1313/admin/` | `https://isaiahdavis.com/admin/` |
| **Sign in** | no | Netlify login | Netlify login |
| **Edits go to** | files on your computer | GitHub | GitHub |
| **Reaches the develop site** | when you commit, push and merge | when you publish | when you publish |
| **Reaches the live site** | next release | next release | next release |

On your computer, a label in the corner of the editor says **LOCAL FILES** or **SHARED**. Check it before
you save.

## Local files

For drafts, experiments and new content types. Saving changes files straight away, with no draft stages
and no commit. Review with `git diff`, then follow the usual
[pull request route](../deployment/release-process.md). Stage files by name, never `git add .`.

## Shared content

For real edits while you develop locally.

1. Run `npm run dev:cms:shared`. It stops if the local-files helper is still running.
2. Open the editor. The first time, the login box asks for your site's address: enter
   `https://isaiahdavis.com`, then sign in.
3. **Save** makes a draft pull request into `develop`, with its own preview site. The repository is public,
   so anyone can read the draft.
4. Move it through Draft, In review and Ready on the **Workflow** tab.
5. **Publish** merges it into `develop`. It doesn't wait for the checks, so look at the preview first.
6. Your local site shows files on your computer, so pull to see the change: `git pull origin develop`
   while on `develop`.

Nothing here reaches the live site until the next [release](../deployment/release-process.md).

## Social audiences

**Site Settings → Social audiences** holds the wording the [social preview tool](../commands.md) starts from.
Each audience has a platform, defaults, and a post for each project you have written one for. The first
audience is the default.

The tool runs on the develop site only, so a published change shows there after the develop site
rebuilds. It needs no release. Use only claims that are already on the case study.

## Drafts

A new post has `draft: true`. Publishing in the editor merges the file but doesn't change that setting:
turn **Draft** off as well, or the post stays hidden on the live site.

## When something is wrong

| Problem | Fix |
|---|---|
| It says SHARED but you wanted local files | Stop the site and run `npm run dev:cms` |
| `dev:cms:shared` says the helper is running | Stop the terminal running `dev:cms`, `dev:full` or `cms:local` |
| The login box doesn't ask for an address, or uses the wrong one | Use "Clear localhost URL" in the login box |
| Signed in, but content doesn't load | In Netlify, check that Identity and Git Gateway are on |
| A published edit isn't on your local site | `git pull origin develop` |

<!-- docs-map:start (generated: edit the map, then npm run docs:build) -->

---

**Keep reading:** [Shortcode reference](shortcodes.md) · [Environments, pull requests and releases](../deployment/release-process.md) · [Getting started](../getting-started/README.md) · [Content overview](README.md) · [CMS setup](cms-implementation.md)

[Documentation home](../README.md) · [Commands](../commands.md)

<!-- docs-map:end -->
