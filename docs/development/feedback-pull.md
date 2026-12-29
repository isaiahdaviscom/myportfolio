# Pulling site feedback

The develop toolbar's **Feedback** button posts to the Netlify form `site-feedback`.
`npm run feedback:pull` downloads those submissions, screenshots included, so they
can be read locally (or by Claude) without exporting a CSV.

## One-time setup

1. In Netlify, open **User settings → Applications → Personal access tokens** and
   create a token. Give it a description such as "feedback pull" and an expiry date.
2. Store it for your Windows user in your own PowerShell window. This prompt hides
   what you type and keeps the token out of your PowerShell history:

   ```powershell
   $t = Read-Host "Netlify token" -AsSecureString; [Environment]::SetEnvironmentVariable("NETLIFY_AUTH_TOKEN", [System.Net.NetworkCredential]::new("", $t).Password, "User"); Remove-Variable t
   ```

   Or use the GUI: Start → "environment variables" → **Edit environment variables
   for your account** → **New…** under User variables.

3. Restart every program that should see it: open new terminals, and restart the
   Claude app (it reads environment variables only when it starts).

4. Check that it's set, without printing it:

   ```powershell
   [bool][Environment]::GetEnvironmentVariable("NETLIFY_AUTH_TOKEN", "User")
   ```

Never paste the token into a chat, issue or commit. If it ends up anywhere like
that, revoke it in Netlify and create a new one.

To remove it later: revoke it in Netlify, then
`[Environment]::SetEnvironmentVariable("NETLIFY_AUTH_TOKEN", $null, "User")`.

Netlify personal access tokens can do anything your account can, so keep this one
off shared machines and give it an expiry. The script only reads: it never changes,
marks or deletes submissions. It sends the token only to `api.netlify.com` and
never prints it or writes it to disk.

## Use

```powershell
npm run feedback:pull                  # new submissions only
npm run feedback:pull -- --all         # download everything again
npm run feedback:pull -- --site <id>   # another Netlify site (default isaiahdavis.netlify.app)
```

Everything goes to `private/feedback/`, which is excluded from git. Submissions
include IP addresses and browser details, so never commit or share that folder.

```text
private/feedback/
  index.md                    newest first, one line per submission
  2026-11-28-001/
    feedback.md               message, page, build, selections, picked elements, console
    screenshot.jpg            the annotated screenshot
    submission.json           the raw submission
```

A screenshot that fails to download is retried on the next run.

## Troubleshooting

- **`npm.ps1 cannot be loaded … not digitally signed`**: PowerShell's execution
  policy blocks npm's PowerShell wrapper. Run `npm.cmd run feedback:pull` or
  `node scripts/feedback-pull.js` instead. Optionally, allow local scripts for your
  user only: `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`.
- **`needs a Netlify personal access token`**: the variable isn't visible to that
  program. Restart it (terminal or Claude app) after setting the variable, and check
  it with the command in step 4.
- **`Netlify refused the token (401)`**: the token was revoked, expired or mistyped.
  Create a new one and set it again.

## Where submissions come from

All deploys of the `isaiahdavis` Netlify project share one form: the develop branch
deploy (`develop--isaiahdavis.netlify.app`) and deploy previews. Production never
renders the toolbar, so it never posts feedback.

<!-- docs-map:start (generated: edit the map, then npm run docs:build) -->

---

**Keep reading:** [Environments, pull requests and releases](../deployment/release-process.md)

[Documentation home](../README.md) · [Commands](../commands.md)

<!-- docs-map:end -->
