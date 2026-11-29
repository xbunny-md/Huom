// Entry point for Render, Heroku, Docker, and standard Node runtimes executing 'node index.js'
import { spawn } from 'child_process';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Ensure client assets exist in dist/ if running in production
const distHtml = path.join(__dirname, 'dist', 'index.html');
if (!fs.existsSync(distHtml)) {
  console.log('[Vipper MD] Compiling frontend assets before starting server...');
  try {
    const { execSync } = await import('child_process');
    execSync('npx vite build', { stdio: 'inherit', cwd: __dirname });
  } catch (e) {
    console.warn('[Vipper MD] Notice: vite build finished with code', e.status);
  }
}

// Find tsx binary to run server.ts
let tsxPath = path.join(__dirname, 'node_modules', 'tsx', 'dist', 'cli.mjs');
if (!fs.existsSync(tsxPath)) {
  tsxPath = 'tsx';
}

const serverPath = path.join(__dirname, 'server.ts');
const child = spawn(process.execPath, [tsxPath, serverPath], {
  stdio: 'inherit',
  env: {
    ...process.env,
    PORT: process.env.PORT || '3000',
  },
});

child.on('exit', (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
  } else {
    process.exit(code ?? 0);
  }
});

process.on('SIGTERM', () => child.kill('SIGTERM'));
process.on('SIGINT', () => child.kill('SIGINT'));
