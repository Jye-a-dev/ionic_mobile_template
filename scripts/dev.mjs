import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { launchAndroidEmulator } from './launch-emulator.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const IS_WIN = process.platform === 'win32';
const CAP_ASSETS_CONFIG = path.join(
  ROOT_DIR,
  'android',
  'app',
  'src',
  'main',
  'assets',
  'capacitor.config.json',
);
const EMU_STATE_FILE = path.join(os.tmpdir(), 'ionic-mobile-template-dev-emu.json');

function parseDotEnv(envPath) {
  const result = {};
  if (!fs.existsSync(envPath)) return result;
  const content = fs.readFileSync(envPath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIndex = line.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = line.slice(0, eqIndex).trim();
    let val = line.slice(eqIndex + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    result[key] = val;
  }
  return result;
}

function resolvePort() {
  const dotEnv = parseDotEnv(path.join(ROOT_DIR, '.env'));
  const raw = process.env.PORT || dotEnv.PORT || '8000';
  const port = Number(raw);
  return Number.isInteger(port) && port > 0 ? port : 8000;
}

function runNodeScript(scriptPath, args, env) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [scriptPath, ...args], {
      cwd: ROOT_DIR,
      env,
      stdio: 'inherit',
      shell: false,
    });
    child.on('error', reject);
    child.on('exit', (code) => {
      if (code === 0) {
        resolve();
      } else {
        reject(new Error(`Command exited with code ${code ?? 1}`));
      }
    });
  });
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function canConnect(host, port) {
  return new Promise((resolve) => {
    const socket = net.connect({ host, port });
    const done = (connected) => {
      socket.removeAllListeners();
      socket.destroy();
      resolve(connected);
    };
    socket.setTimeout(300);
    socket.once('connect', () => done(true));
    socket.once('timeout', () => done(false));
    socket.once('error', () => done(false));
  });
}

function getListeningPids(port) {
  const pids = new Set();
  if (IS_WIN) {
    const res = spawnSync('netstat', ['-ano', '-p', 'TCP'], {
      encoding: 'utf8',
      windowsHide: true,
    });
    for (const line of (res.stdout || '').split(/\r?\n/)) {
      const m = line.match(/^\s*TCP\s+\S+:(\d+)\s+\S+\s+LISTENING\s+(\d+)\s*$/i);
      if (!m) continue;
      const linePort = Number.parseInt(m[1], 10);
      const pid = Number.parseInt(m[2], 10);
      if (linePort === port && pid > 4 && pid !== process.pid && pid !== process.ppid) {
        pids.add(pid);
      }
    }
  } else {
    const res = spawnSync('lsof', ['-ti', `tcp:${port}`, '-sTCP:LISTEN'], { encoding: 'utf8' });
    if (res.status === 0) {
      for (const raw of (res.stdout || '').split(/\r?\n/)) {
        const pid = Number.parseInt(raw.trim(), 10);
        if (pid > 1 && pid !== process.pid && pid !== process.ppid) {
          pids.add(pid);
        }
      }
    }
  }
  return [...pids];
}

async function freePort(port) {
  const pids = getListeningPids(port);
  for (const pid of pids) {
    console.log(`[dev] Killing existing process PID ${pid} on mobile port ${port}...`);
    if (IS_WIN) {
      spawnSync('taskkill', ['/PID', String(pid), '/T', '/F'], {
        stdio: 'ignore',
        shell: false,
      });
    } else {
      try {
        process.kill(pid, 'SIGKILL');
      } catch {
        // Ignore already exited
      }
    }
  }

  const deadline = Date.now() + 3000;
  while (Date.now() < deadline) {
    const inUseV4 = await canConnect('127.0.0.1', port);
    const inUseV6 = await canConnect('::1', port);
    if (!inUseV4 && !inUseV6) {
      return;
    }
    await sleep(150);
  }

  throw new Error(
    `Port ${port} is still in use after attempting cleanup. Run with another port (e.g. PORT=8003 npm run dev).`,
  );
}

async function waitForViteHttp200(port, viteProc, timeoutMs = 30000) {
  const urls = [`http://127.0.0.1:${port}/`, `http://localhost:${port}/`];
  const deadline = Date.now() + timeoutMs;

  while (Date.now() < deadline) {
    if (viteProc.exitCode !== null) {
      throw new Error(`Vite dev server exited early with code ${viteProc.exitCode}`);
    }
    for (const url of urls) {
      try {
        const response = await fetch(url);
        if (response.status === 200 && viteProc.exitCode === null) {
          return;
        }
      } catch {
        // Server not listening yet
      }
    }
    await sleep(300);
  }

  throw new Error(`Timed out waiting for Vite dev server at http://127.0.0.1:${port}/`);
}

function killProcessTree(proc) {
  if (!proc || proc.killed || proc.exitCode !== null) return;
  if (IS_WIN && proc.pid) {
    spawnSync('taskkill', ['/PID', String(proc.pid), '/T', '/F'], {
      stdio: 'ignore',
      shell: false,
    });
    return;
  }
  try {
    proc.kill('SIGTERM');
  } catch {
    // Ignore already exited process
  }
}

function saveSpawnedState(serial, port) {
  try {
    fs.writeFileSync(EMU_STATE_FILE, JSON.stringify({ serial, port }), 'utf8');
  } catch {
    // Best-effort state persistence
  }
}

function removeSpawnedState() {
  try {
    if (fs.existsSync(EMU_STATE_FILE)) {
      fs.unlinkSync(EMU_STATE_FILE);
    }
  } catch {
    // Ignore cleanup errors
  }
}

function restoreCapacitorConfig(hadOriginal, originalContent, cleanEnv) {
  if (hadOriginal && originalContent !== null) {
    fs.mkdirSync(path.dirname(CAP_ASSETS_CONFIG), { recursive: true });
    fs.writeFileSync(CAP_ASSETS_CONFIG, originalContent, 'utf8');
    return;
  }

  if (fs.existsSync(CAP_ASSETS_CONFIG)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(CAP_ASSETS_CONFIG, 'utf8'));
      if (parsed && typeof parsed === 'object' && 'server' in parsed) {
        delete parsed.server;
        fs.writeFileSync(CAP_ASSETS_CONFIG, `${JSON.stringify(parsed, null, '\t')}\n`, 'utf8');
        return;
      }
    } catch {
      // Fallback to cap copy android without CAP_LIVE_RELOAD
    }
  }

  const npxCmd = IS_WIN ? 'npx.cmd' : 'npx';
  spawnSync(npxCmd, ['cap', 'copy', 'android'], {
    cwd: ROOT_DIR,
    env: cleanEnv,
    stdio: 'ignore',
    shell: IS_WIN,
  });
}

function resolveCapacitorTarget(emuInfo, jdkEnvScript, env) {
  const probe = () => {
    const res = spawnSync(
      process.execPath,
      [jdkEnvScript, '--', 'npx', 'native-run', 'android', '--list', '--json'],
      { cwd: ROOT_DIR, env, encoding: 'utf8', shell: false },
    );
    if (res.status !== 0) return null;
    const raw = (res.stdout || '').trim();
    const jsonStart = raw.indexOf('{');
    if (jsonStart === -1) return null;
    try {
      return JSON.parse(raw.slice(jsonStart));
    } catch {
      return null;
    }
  };

  let parsed = probe();
  const serial = emuInfo?.serial || '';
  if (parsed && serial && !parsed.devices?.some((d) => d.id === serial)) {
    // Brief retry in case adb socket was still settling
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 1000);
    parsed = probe() || parsed;
  }

  if (parsed?.devices?.length) {
    const exact = serial ? parsed.devices.find((d) => d.id === serial) : null;
    return exact ? exact.id : parsed.devices[0].id;
  }

  if (parsed?.virtualDevices?.length) {
    if (serial && emuInfo?.adbBin) {
      const avdRes = spawnSync(emuInfo.adbBin, ['-s', serial, 'emu', 'avd', 'name'], {
        env: emuInfo.sdkEnv,
        encoding: 'utf8',
      });
      const avdName = (avdRes.stdout || '').split(/\r?\n/)[0]?.trim();
      const matched = avdName ? parsed.virtualDevices.find((v) => v.id === avdName) : null;
      if (matched) return matched.id;
    }
    return parsed.virtualDevices[0].id;
  }

  return serial;
}

async function main() {
  const port = resolvePort();
  process.env.PORT = String(port);

  const childEnv = {
    ...process.env,
    PORT: String(port),
  };
  const cleanEnv = { ...childEnv };
  delete cleanEnv.CAP_LIVE_RELOAD;

  const hadOriginalCapConfig = fs.existsSync(CAP_ASSETS_CONFIG);
  const originalCapConfig = hadOriginalCapConfig
    ? fs.readFileSync(CAP_ASSETS_CONFIG, 'utf8')
    : null;

  let emuInfo = null;
  let viteProc = null;
  let cleaned = false;

  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    console.log('\n[dev] Cleaning up dev session...');

    // 1. Kill Vite process tree
    killProcessTree(viteProc);

    // 2. Restore Android capacitor.config.json without temporary server.url
    restoreCapacitorConfig(hadOriginalCapConfig, originalCapConfig, cleanEnv);

    // 3. Remove adb reverse tunnel for this port
    if (emuInfo?.adbBin && emuInfo?.serial) {
      spawnSync(
        emuInfo.adbBin,
        ['-s', emuInfo.serial, 'reverse', '--remove', `tcp:${emuInfo.port}`],
        { env: emuInfo.sdkEnv, stdio: 'ignore', shell: false },
      );
    }

    // 4. Stop Gradle daemon (best-effort)
    const gradleWrapper = path.join(ROOT_DIR, 'android', IS_WIN ? 'gradlew.bat' : 'gradlew');
    if (fs.existsSync(gradleWrapper)) {
      const jdkEnvScript = path.join(__dirname, 'jdk-env.mjs');
      spawnSync(process.execPath, [jdkEnvScript, '--', gradleWrapper, '-p', 'android', '--stop'], {
        cwd: ROOT_DIR,
        env: cleanEnv,
        stdio: 'ignore',
        shell: false,
      });
    }

    // 5. Kill emulator only if spawned by this session
    if (emuInfo?.didSpawn && emuInfo?.adbBin && emuInfo?.serial) {
      console.log(`[dev] Stopping spawned emulator ${emuInfo.serial}...`);
      spawnSync(emuInfo.adbBin, ['-s', emuInfo.serial, 'emu', 'kill'], {
        env: emuInfo.sdkEnv,
        stdio: 'ignore',
        shell: false,
      });
      removeSpawnedState();
    }
  };

  process.on('SIGINT', () => {
    cleanup();
    process.exit(130);
  });
  process.on('SIGTERM', () => {
    cleanup();
    process.exit(143);
  });

  try {
    await freePort(port);

    console.log(
      `[dev] Ensuring Android emulator is running and adb reverse tcp:${port} is active...`,
    );
    emuInfo = await launchAndroidEmulator({ killSpawned: false });
    if (emuInfo?.didSpawn) {
      saveSpawnedState(emuInfo.serial, emuInfo.port);
    }

    const viteBin = path.join(ROOT_DIR, 'node_modules', 'vite', 'bin', 'vite.js');
    if (!fs.existsSync(viteBin)) {
      throw new Error('Vite binary not found in node_modules. Run npm install first.');
    }

    console.log(`[dev] Starting Vite dev server on http://localhost:${port} ...`);
    viteProc = spawn(
      process.execPath,
      [viteBin, '--port', String(port), '--strictPort', '--host'],
      {
        cwd: ROOT_DIR,
        env: childEnv,
        stdio: 'inherit',
        shell: false,
      },
    );

    await waitForViteHttp200(port, viteProc);

    const distDir = path.join(ROOT_DIR, 'dist');
    if (!fs.existsSync(distDir)) {
      console.log('[dev] Initial dist/ missing; running vite build once before Capacitor sync...');
      await runNodeScript(viteBin, ['build'], cleanEnv);
    }

    const jdkEnvScript = path.join(__dirname, 'jdk-env.mjs');
    const liveEnv = {
      ...childEnv,
      CAP_LIVE_RELOAD: '1',
    };

    console.log('[dev] Syncing Android Capacitor live-reload config...');
    await runNodeScript(
      jdkEnvScript,
      ['--env', 'CAP_LIVE_RELOAD=1', '--', 'npx', 'cap', 'sync', 'android'],
      liveEnv,
    );

    const targetId = resolveCapacitorTarget(emuInfo, jdkEnvScript, liveEnv);
    const runArgs = [
      '--env',
      'CAP_LIVE_RELOAD=1',
      '--',
      'npx',
      'cap',
      'run',
      'android',
      '--no-sync',
      ...(targetId ? ['--target', targetId] : []),
    ];

    console.log(
      `[dev] Launching app on Android${targetId ? ` (${targetId})` : ''} with live HMR...`,
    );
    await runNodeScript(jdkEnvScript, runArgs, liveEnv);
  } catch (error) {
    cleanup();
    throw error;
  }

  console.log(`[dev] Live HMR active on http://localhost:${port}. Press Ctrl+C to stop.`);
  const exitCode = await new Promise((resolve) => {
    if (!viteProc || viteProc.exitCode !== null) {
      resolve(viteProc?.exitCode ?? 0);
      return;
    }
    viteProc.on('exit', (code) => {
      resolve(code ?? 0);
    });
  });

  cleanup();
  process.exit(exitCode);
}

main().catch((err) => {
  console.error(`[dev] ERROR: ${err.message}`);
  process.exit(1);
});
