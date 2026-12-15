const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const path = require('node:path');
const readline = require('node:readline');

async function smoke() {
  const child = spawn(process.execPath, ['app.js'], {
    cwd: path.join(__dirname, '../Back-End'),
    env: { ...process.env, ENV_FILE: '.env.ci-unused', PORT: '38917',
      JWT_SECRET: 'ci-test-only', DB_HOST: '127.0.0.1', DB_USER: 'ci', DB_NAME: 'ci' },
    stdio: ['ignore', 'pipe', 'inherit']
  });
  const stopped = once(child, 'exit');
  const timeout = setTimeout(() => child.kill(), 90000);
  try {
    const lines = readline.createInterface({ input: child.stdout });
    for await (const line of lines) {
      if (!line.includes('Serveur démarré sur le port 38917')) continue;
      const origin = 'http://127.0.0.1:38917';
      const page = await fetch(origin + '/admin/fichiers.html');
      assert.equal(page.status, 200);
      assert.match(await page.text(), /id="leconSelect"/);
      assert.equal((await fetch(origin + '/api/lecons')).status, 401);
      console.log('Page admin et contrôle d’accès API vérifiés.');
      return;
    }
    throw new Error('Le démarrage du serveur de test a échoué.');
  } finally {
    clearTimeout(timeout);
    child.kill();
    await stopped;
  }
}
smoke().catch(error => { console.error(error); process.exitCode = 1; });
