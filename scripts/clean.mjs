import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { detectAndroidSdk } from './jdk-env.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const IS_WIN = process.platform === 'win32';
const ADB_EXE = IS_WIN ? 'adb.exe' : 'adb';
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

function main() {
  const port = resolvePort();
  const cleanEnv = { ...process.env };
  delete cleanEnv.CAP_LIVE_RELOAD;

  const sdkDir = detectAndroidSdk();
  const adbBin = sdkDir ? path.join(sdkDir, 'platform-tools', ADB_EXE) : '';

  // 1. Kill tracked spawned emulator if one was left behind
  if (fs.existsSync(EMU_STATE_FILE)) {
    try {
      const state = JSON.parse(fs.readFileSync(EMU_STATE_FILE, 'utf8'));
      if (adbBin && fs.existsSync(adbBin) && state?.serial) {
        const targetPort = state.port || port;
        spawnSync(adbBin, ['-s', state.serial, 'reverse', '--remove', `tcp:${targetPort}`], {
          stdio: 'ignore',
          shell: false,
        });
        console.log(`[clean] Stopping spawned emulator ${state.serial}...`);
        spawnSync(adbBin, ['-s', state.serial, 'emu', 'kill'], {
          stdio: 'ignore',
          shell: false,
        });
      }
      fs.unlinkSync(EMU_STATE_FILE);
    } catch {
      // Ignore stale state file
    }
  } else if (adbBin && fs.existsSync(adbBin)) {
    // Best-effort remove adb reverse on running emulators without killing user's emulator
    const devicesRes = spawnSync(adbBin, ['devices'], { encoding: 'utf8', shell: false });
    for (const line of (devicesRes.stdout || '').split(/\r?\n/)) {
      const parts = line.trim().split(/\s+/);
      if (parts.length >= 2 && parts[1] === 'device' && parts[0].startsWith('emulator-')) {
        spawnSync(adbBin, ['-s', parts[0], 'reverse', '--remove', `tcp:${port}`], {
          stdio: 'ignore',
          shell: false,
        });
      }
    }
  }

  // 2. Stop Gradle daemon
  const gradleWrapper = path.join(ROOT_DIR, 'android', IS_WIN ? 'gradlew.bat' : 'gradlew');
  const jdkEnvScript = path.join(__dirname, 'jdk-env.mjs');
  if (fs.existsSync(gradleWrapper)) {
    console.log('[clean] Stopping Gradle daemon...');
    spawnSync(process.execPath, [jdkEnvScript, '--', gradleWrapper, '-p', 'android', '--stop'], {
      cwd: ROOT_DIR,
      env: cleanEnv,
      stdio: 'inherit',
      shell: false,
    });
  }

  // 3. Restore clean Capacitor config without CAP_LIVE_RELOAD
  if (fs.existsSync(path.join(ROOT_DIR, 'android')) && fs.existsSync(path.join(ROOT_DIR, 'dist'))) {
    console.log('[clean] Restoring clean Android Capacitor sync (no CAP_LIVE_RELOAD)...');
    const res = spawnSync(
      process.execPath,
      [jdkEnvScript, '--platform', 'web', '--', 'npx', 'cap', 'sync', 'android'],
      {
        cwd: ROOT_DIR,
        env: cleanEnv,
        stdio: 'inherit',
        shell: false,
      },
    );
    if (res.status !== 0) {
      process.exit(res.status ?? 1);
    }
  }

  console.log('[clean] Clean complete.');
}

main();
