#!/usr/bin/env node
/**
 * Runs the local site with the editor connected to GitHub (shared content), not to local files.
 *
 * The editor picks its mode by asking whether the local proxy answers. If one is still running from
 * `npm run dev:cms`, edits would quietly go to local files, so this stops instead.
 *
 * Usage: npm run dev:cms:shared
 */
const { spawn } = require('child_process');

const PROXY = 'http://localhost:8081/api/v1';

/** @returns {Promise<boolean>} whether anything answers on the proxy's port */
async function proxyRunning() {
  try {
    await fetch(PROXY, { method: 'POST', signal: AbortSignal.timeout(2000) });
    return true;
  } catch {
    return false;
  }
}

async function main() {
  if (await proxyRunning()) {
    console.error(
      'The local-files helper is running on port 8081, so edits would go to your own files.\n' +
        'Stop it first (Ctrl+C where `npm run dev:cms` or `npm run cms:local` runs), then try again.'
    );
    process.exitCode = 1;
    return;
  }
  console.log(
    '\nSHARED CONTENT: edits go to GitHub, not to your files.\n' +
      '  Editor   http://localhost:1313/admin/ (sign in with your Netlify login)\n' +
      '  Save     opens a public draft pull request into develop\n' +
      '  Publish  merges it: the develop site updates; the live site follows at the next release\n' +
      '  After    git pull origin develop (while on develop) to see it locally\n'
  );
  const hugo = spawn('hugo', ['server', '-D'], { stdio: 'inherit' });
  hugo.on('error', error => {
    console.error(`Could not start Hugo: ${error.message}`);
    process.exitCode = 1;
  });
  hugo.on('exit', code => {
    process.exitCode = code ?? 0;
  });
}

main();
