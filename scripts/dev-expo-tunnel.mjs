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

const ENV_LOCAL_FILE = path.join(root, 'apps', 'mobile', '.env.local');
const URLS_FILE = path.join(root, 'dev-urls.json');

// Última URL conocida de cada túnel. Los túneles son efímeros: cambian al
// reiniciar, así que el watcher mantiene los archivos y la consola al día.
const state = { apiTunnel: null, expoTunnel: null, active: false };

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
  state.active = false;
  try {
    persistUrls();
  } catch {
    // sin rutas que guardar
  }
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

function currentUrls() {
  return {
    active: state.active,
    api: state.apiTunnel ? `${state.apiTunnel}/v1` : null,
    swagger: state.apiTunnel ? `${state.apiTunnel}/v1/docs` : null,
    expoGo: state.expoTunnel ? `exp://${state.expoTunnel}` : null,
    web: state.expoTunnel ? `https://${state.expoTunnel}` : null,
    updatedAt: new Date().toISOString(),
  };
}

// Fuente única de las rutas efímeras para consultar desde la app, scripts o el chat.
function persistUrls() {
  writeFileSync(URLS_FILE, `${JSON.stringify(currentUrls(), null, 2)}\n`, 'utf8');
}

function updateApiUrl(url) {
  if (!url || url === state.apiTunnel) return;
  const first = !state.apiTunnel;
  state.apiTunnel = url;
  // .env.local tiene prioridad sobre .env en Expo y está ignorado por git.
  writeFileSync(
    ENV_LOCAL_FILE,
    `# Generado por npm run dev:tunnel. Se sobrescribe en cada ejecución.\nEXPO_PUBLIC_API_URL=${url}/v1\n`,
    'utf8',
  );
  persistUrls();
  if (first) {
    log('tunnel', `API pública: ${url}/v1`);
  } else {
    log('tunnel', `API pública actualizada: ${url}/v1`);
    log('sys', 'apps/mobile/.env.local actualizado; reinicia Expo si la app ya estaba abierta.');
  }
}

function updateExpoHost(host) {
  if (!host || host === state.expoTunnel) return;
  const first = !state.expoTunnel;
  state.expoTunnel = host;
  persistUrls();
  log('expo', `${first ? 'Expo Go' : 'Expo Go actualizado'}: exp://${host}`);
  log('expo', `Web: ${first ? '     ' : '       '} https://${host}`);
}

function printUrls() {
  const urls = currentUrls();
  console.log('');
  console.log(`${COLORS.sys}========== Controlia (acceso externo) ==========${RESET}`);
  console.log(`API local:    http://127.0.0.1:3001/v1`);
  if (urls.api) console.log(`API pública:  ${urls.api}`);
  if (urls.swagger) console.log(`Swagger:      ${urls.swagger}`);
  if (urls.expoGo) console.log(`Expo Go:      ${urls.expoGo}`);
  if (urls.web) console.log(`Web:          ${urls.web}`);
  console.log(`Rutas en:     ${URLS_FILE}`);
  console.log(`${COLORS.sys}===============================================${RESET}`);
  console.log('');
}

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
      const match = line.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/i);
      if (match) {
        if (!resolved) {
          resolved = true;
          resolve(match[0]);
        } else {
          // cloudflared puede reconectar y entregar una URL nueva.
          updateApiUrl(match[0]);
        }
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

// Lee la URL pública del túnel de Expo desde la API local de ngrok.
// Si ngrok reconecta con otro host, el watcher actualiza archivos y consola.
const NGROK_API_PORTS = [4040, 4041, 4042];

async function findExpoTunnelHost() {
  for (const port of NGROK_API_PORTS) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/api/tunnels`);
      if (!res.ok) continue;
      const data = await res.json();
      const tunnel = (data.tunnels ?? []).find(
        (t) => String(t.config?.addr ?? '').endsWith(':8081') && t.public_url,
      );
      if (tunnel) return tunnel.public_url.replace(/^https?:\/\//, '');
    } catch {
      // ngrok aún no expone su API local en este puerto
    }
  }
  return null;
}

function startUrlWatcher() {
  const tick = async () => {
    if (shuttingDown) return;
    const host = await findExpoTunnelHost();
    if (host && host !== state.expoTunnel) {
      updateExpoHost(host);
      printUrls();
    }
  };
  void tick();
  setInterval(tick, 3000).unref();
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
  state.active = true;
  updateApiUrl(apiTunnel);
  log('sys', 'apps/mobile/.env.local y dev-urls.json actualizados');

  console.log('');
  console.log(`${COLORS.sys}========== Controlia (acceso externo) ==========${RESET}`);
  console.log(`API local:    http://127.0.0.1:3001/v1`);
  console.log(`API pública:  ${apiTunnel}/v1`);
  console.log(`Swagger:      ${apiTunnel}/v1/docs`);
  console.log(`Rutas en:     ${URLS_FILE}`);
  console.log(`${COLORS.sys}===============================================${RESET}`);
  console.log('');

  log('sys', 'Iniciando Expo con túnel...');
  startExpo();
  startUrlWatcher();
}

main().catch((err) => {
  log('sys', err.message);
  shutdown(1);
});
