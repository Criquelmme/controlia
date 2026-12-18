#!/usr/bin/env node
// Levanta todo Controlia para probar desde fuera de la red:
//   1. API NestJS en http://127.0.0.1:3001
//   2. Túnel de Cloudflare hacia la API (URL pública HTTPS)
//   3. Expo con --tunnel ngrok (QR accesible desde cualquier red)
//
// Uso: npm run dev:tunnel
// Requiere: cloudflared en el PATH y las variables de apps/api/.env y apps/mobile/.env.

import { spawn, spawnSync } from 'node:child_process';
import { existsSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const isWin = process.platform === 'win32';
const npm = isWin ? 'npm.cmd' : 'npm';

const COLORS = {
  api: '\x1b[36m',
  tunnel: '\x1b[35m',
  expo: '\x1b[32m',
  sys: '\x1b[33m',
};
const RESET = '\x1b[0m';
const log = (tag, msg) => console.log(`${COLORS[tag] ?? COLORS.sys}[${tag}]${RESET} ${msg}`);

const children = [];
let shuttingDown = false;

function pipeLines(stream, tag, onLine) {
  let buf = '';
  stream.setEncoding('utf8');
  stream.on('data', (chunk) => {
    buf += chunk;
    let idx;
    while ((idx = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, idx).replace(/\r$/, '');
      buf = buf.slice(idx + 1);
      onLine?.(line);
    }
  });
  stream.on('end', () => {
    if (buf.trim()) onLine?.(buf);
  });
}

function track(name, child) {
  children.push({ name, child });
  return child;
}

function killTree(child) {
  if (!child || child.exitCode !== null || !child.pid) return;
  if (isWin) {
    spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
  } else {
    try {
      child.kill('SIGTERM');
    } catch {
      // ya terminó
    }
  }
}

function shutdown(code = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  log('sys', 'Deteniendo API, túnel y Expo...');
  for (const { child } of children.reverse()) killTree(child);
  setTimeout(() => process.exit(code), 300).unref();
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));
process.on('exit', () => {
  for (const { child } of children) killTree(child);
});

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function apiIsUp() {
  try {
    const res = await fetch('http://127.0.0.1:3001/v1/health');
    return res.ok;
  } catch {
    return false;
  }
}

async function waitForApi(timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await apiIsUp()) return true;
    await sleep(500);
  }
  return false;
}

function startApi() {
  const child = track(
    'api',
    spawn(npm, ['run', 'dev:api'], {
      cwd: root,
      shell: isWin,
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    }),
  );
  pipeLines(child.stdout, 'api', (line) => line.trim() && console.log(`${COLORS.api}[api]${RESET} ${line}`));
  pipeLines(child.stderr, 'api', (line) => line.trim() && console.log(`${COLORS.api}[api]${RESET} ${line}`));
  child.on('exit', (code) => {
    if (!shuttingDown) {
      log('sys', `La API terminó con código ${code}`);
      shutdown(code ?? 1);
    }
  });
  return child;
}

function startApiTunnel() {
  return new Promise((resolve, reject) => {
    let resolved = false;
    const child = track(
      'tunnel',
      spawn('cloudflared', ['tunnel', '--url', 'http://127.0.0.1:3001', '--no-autoupdate'], {
        cwd: root,
        shell: false,
        stdio: ['ignore', 'pipe', 'pipe'],
        windowsHide: true,
      }),
    );

    const onLine = (line) => {
      if (resolved) return;
      const match = line.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/i);
      if (match) {
        resolved = true;
        resolve(match[0]);
        return;
      }
      if (/ERR|failed|error/i.test(line)) log('tunnel', line.trim());
    };

    pipeLines(child.stdout, 'tunnel', onLine);
    pipeLines(child.stderr, 'tunnel', onLine);

    child.on('error', (err) => {
      if (!resolved) reject(new Error(`No se pudo ejecutar cloudflared: ${err.message}`));
    });

    child.on('exit', (code) => {
      if (!resolved) {
        reject(new Error(`cloudflared terminó antes de entregar la URL (código ${code})`));
      } else if (!shuttingDown) {
        log('sys', `El túnel de la API terminó con código ${code}`);
        shutdown(1);
      }
    });

    setTimeout(() => {
      if (!resolved) reject(new Error('cloudflared no entregó una URL en 90 segundos'));
    }, 90_000).unref();
  });
}

// Lee la URL pública del túnel de Expo desde la API local de ngrok (best effort).
async function printExpoTunnelUrl() {
  const deadline = Date.now() + 60_000;
  while (Date.now() < deadline && !shuttingDown) {
    try {
      const res = await fetch('http://127.0.0.1:4040/api/tunnels');
      if (res.ok) {
        const data = await res.json();
        const tunnel = (data.tunnels ?? []).find((t) => String(t.config?.addr ?? '').endsWith(':8081'));
        if (tunnel?.public_url) {
          const host = tunnel.public_url.replace(/^https?:\/\//, '');
          log('expo', `Expo Go: exp://${host}`);
          log('expo', `Web:     https://${host}`);
          return;
        }
      }
    } catch {
      // ngrok aún no expone su API local; se reintenta
    }
    await sleep(1000);
  }
}

function startExpo() {
  const child = track(
    'expo',
    spawn('npx', ['expo', 'start', '--tunnel', 'ngrok'], {
      cwd: path.join(root, 'apps', 'mobile'),
      shell: isWin,
      stdio: 'inherit',
      windowsHide: true,
    }),
  );
  child.on('exit', (code) => {
    if (!shuttingDown) shutdown(code ?? 0);
  });
  return child;
}

async function main() {
  for (const file of ['apps/api/.env', 'apps/mobile/.env']) {
    if (!existsSync(path.join(root, file))) {
      log('sys', `Falta ${file}. Créalo desde ${file}.example antes de continuar.`);
      process.exit(1);
    }
  }

  log('sys', 'Iniciando API...');
  if (await apiIsUp()) {
    log('sys', 'Ya hay una API escuchando en :3001; se reutiliza.');
  } else {
    startApi();
    const ok = await waitForApi(120_000);
    if (!ok) {
      log('sys', 'La API no respondió /v1/health a tiempo.');
      shutdown(1);
      return;
    }
  }
  log('api', 'API lista en http://127.0.0.1:3001/v1');

  log('sys', 'Abriendo túnel de Cloudflare para la API...');
  const apiTunnel = await startApiTunnel();
  const apiPublicUrl = `${apiTunnel}/v1`;
  log('tunnel', `API pública: ${apiPublicUrl}`);

  // .env.local tiene prioridad sobre .env en Expo y está ignorado por git.
  writeFileSync(
    path.join(root, 'apps/mobile', '.env.local'),
    `# Generado por npm run dev:tunnel. Se sobrescribe en cada ejecución.\nEXPO_PUBLIC_API_URL=${apiPublicUrl}\n`,
    'utf8',
  );
  log('sys', 'apps/mobile/.env.local actualizado con EXPO_PUBLIC_API_URL');

  console.log('');
  console.log(`${COLORS.sys}========== Controlia (acceso externo) ==========${RESET}`);
  console.log(`API local:    http://127.0.0.1:3001/v1`);
  console.log(`API pública:  ${apiPublicUrl}`);
  console.log(`Swagger:      ${apiTunnel}/v1/docs`);
  console.log(`Expo:         escanea el QR del túnel (ngrok) con Expo Go`);
  console.log(`${COLORS.sys}===============================================${RESET}`);
  console.log('');

  log('sys', 'Iniciando Expo con túnel...');
  startExpo();
  void printExpoTunnelUrl();
}

main().catch((err) => {
  log('sys', err.message);
  shutdown(1);
});
