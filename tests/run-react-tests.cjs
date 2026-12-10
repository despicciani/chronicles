const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { build } = require('esbuild');

async function main() {
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'chronicles-react-tests-'));
  try {
    const bundle = path.join(temporary, 'checks.js');
    await build({
      absWorkingDir: path.resolve(__dirname, '..'),
      entryPoints: ['tests/reactChecks.tsx'], bundle: true, platform: 'browser',
      format: 'iife', globalName: 'CampaignReactChecks', outfile: bundle,
      define: { 'process.env.NODE_ENV': '"development"' },
    });
    const env = { ...process.env };
    delete env.ELECTRON_RUN_AS_NODE;
    const child = spawn(require('electron'), [path.join(__dirname, 'electronHarness.cjs'), bundle], {
      env, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'],
    });
    let output = '';
    let errors = '';
    child.stdout.on('data', (chunk) => { output += chunk; });
    child.stderr.on('data', (chunk) => { errors += chunk; });
    const timeout = setTimeout(() => { child.kill(); }, 30000);
    const code = await new Promise((resolve, reject) => {
      child.once('error', reject);
      child.once('close', resolve);
    }).finally(() => clearTimeout(timeout));
    if (code !== 0) throw new Error(`React checks failed (${code})\n${output}\n${errors}`);
    const result = output.match(/REACT_CHECKS:(.+)/);
    if (!result) throw new Error(`React checks produced no result\n${output}\n${errors}`);
    const checks = JSON.parse(result[1]);
    for (const check of checks) console.log(`PASS ${check}`);
    console.log(`${checks.length} React/Chromium checks passed.`);
  } finally {
    // Delete only the unique test directory directly beneath the OS temporary directory.
    if (path.dirname(path.resolve(temporary)) === path.resolve(os.tmpdir()) && path.basename(temporary).startsWith('chronicles-react-tests-')) {
      fs.rmSync(temporary, { recursive: true, force: true });
    }
  }
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
