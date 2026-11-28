# Pulling site feedback

The develop toolbar's **Feedback** button posts to the Netlify form `site-feedback`.
`npm run feedback:pull` downloads those submissions, screenshots included, so they
can be read locally (or by Claude) without exporting a CSV.

## One-time setup

1. In Netlify, open **User settings → Applications → Personal access tokens** and
   create a token. Give it a description such as "feedback pull" and an expiry date.
2. Store it for your Windows user, so new terminals pick it up:

   ```powershell
   [Environment]::SetEnvironmentVariable("NETLIFY_AUTH_TOKEN", "<paste token>", "User")
   ```

   Then open a new terminal (or restart the app) so the variable is loaded.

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

## Where submissions come from

All deploys of the `isaiahdavis` Netlify project share one form: the develop branch
deploy (`develop--isaiahdavis.netlify.app`) and deploy previews. Production never
renders the toolbar, so it never posts feedback.
