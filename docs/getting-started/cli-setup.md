# Project tool setup

`cli.js` gathers the project's everyday commands in one tool. It needs [Node.js](https://nodejs.org/) and an
`npm install`; nothing else.

## Use it straight away

```powershell
node cli.js help
node cli.js serve
```

This always works from the project folder and uses this project's own version of the tool.

## Use the short name (optional)

```powershell
npm link
```

After that, `pf` and `portfolio` do the same as `node cli.js`:

```powershell
pf serve
pf new post my-title
```

To remove the short names, run `npm unlink -g myportfolio`.

## What it can do

The [command catalog](../commands.md#the-project-tool-node-clijs) lists every command. `node cli.js help` prints the
same list in the terminal.

## If something goes wrong

| Message | Fix |
|---|---|
| `pf` is not recognized | Run `npm link` in the project folder, or use `node cli.js` |
| `Unknown command` | Check `node cli.js help`: some older names were removed |
| `Invalid slug` | Use lowercase letters, numbers and hyphens, such as `my-first-post` |

<!-- docs-map:start (generated: edit the map, then npm run docs:build) -->

---

**Keep reading:** [Versioning](../development/versioning.md) · [Getting started](README.md)

[Documentation home](../README.md) · [Commands](../commands.md)

<!-- docs-map:end -->
