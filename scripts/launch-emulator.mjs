import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { detectAndroidSdk } from './jdk-env.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const IS_WIN = process.platform === 'win32';
const ADB_EXE = IS_WIN ? 'adb.exe' : 'adb';
const EMULATOR_EXE = IS_WIN ? 'emulator.exe' : 'emulator';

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

function getRuntimeEnv() {
  const dotEnv = parseDotEnv(path.join(ROOT_DIR, '.env'));
  const port = Number(process.env.PORT || dotEnv.PORT || '8000') || 8000;
  const androidAvd = process.env.ANDROID_AVD || dotEnv.ANDROID_AVD || '';
  const headless = (process.env.EMULATOR_HEADLESS || dotEnv.EMULATOR_HEADLESS || '0') === '1';

  return { port, androidAvd, headless };
}

function getMinSdkVersion() {
  const varsPath = path.join(ROOT_DIR, 'android', 'variables.gradle');
  if (!fs.existsSync(varsPath)) return 24;
  const text = fs.readFileSync(varsPath, 'utf8');
  const match = text.match(/minSdkVersion\s*=\s*(\d+)/);
  return match ? Number(match[1]) : 24;
}

function getRunningDevices(adbBin) {
  const res = spawnSync(adbBin, ['devices', '-l'], { encoding: 'utf8' });
  if (res.status !== 0) return [];
  const devices = [];
  for (const line of (res.stdout || '').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('List of devices')) continue;
    const parts = trimmed.split(/\s+/);
    if (parts.length >= 2 && parts[1] === 'device') {
      devices.push({
        serial: parts[0],
        isEmulator: parts[0].startsWith('emulator-'),
        raw: trimmed,
      });
    }
  }
  return devices;
}

function readAvdMetadata(avdName) {
  const avdHome = process.env.ANDROID_AVD_HOME || path.join(os.homedir(), '.android', 'avd');
  const configPath = path.join(avdHome, `${avdName}.avd`, 'config.ini');
  const meta = { name: avdName, arch: 'x86_64', apiLevel: 0 };
  if (!fs.existsSync(configPath)) return meta;

  const text = fs.readFileSync(configPath, 'utf8');
  const abiMatch = text.match(/^abi\.type=(.+)$/m);
  const archMatch = text.match(/^hw\.cpu\.arch=(.+)$/m);
  const sysdirMatch = text.match(/^image\.sysdir\.1=(.+)$/m);

  if (abiMatch) meta.arch = abiMatch[1].trim();
  else if (archMatch) meta.arch = archMatch[1].trim();

  if (sysdirMatch) {
    const apiMatch = sysdirMatch[1].match(/android-(\d+)/);
    if (apiMatch) meta.apiLevel = Number(apiMatch[1]);
  }
  return meta;
}

function selectAvd(emulatorBin, requestedAvd, minSdk) {
  const listRes = spawnSync(emulatorBin, ['-list-avds'], { encoding: 'utf8' });
  const avds = (listRes.stdout || '')
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);

  if (avds.length === 0) {
    throw new Error('No Android AVDs found. Create one in Android Studio Device Manager.');
  }

  if (requestedAvd) {
    if (!avds.includes(requestedAvd)) {
      throw new Error(
        `Requested ANDROID_AVD "${requestedAvd}" not found. Available: ${avds.join(', ')}`,
      );
    }
    return requestedAvd;
  }

  const preferredArch = process.arch === 'arm64' ? 'arm64' : 'x86_64';
  const scored = avds.map((name) => {
    const meta = readAvdMetadata(name);
    let score = 0;
    if (meta.arch.includes(preferredArch)) score += 100;
    if (meta.apiLevel >= minSdk) score += 50;
    score += meta.apiLevel;
    return { ...meta, score };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored[0].name;
}

function checkGpuMode(emulatorBin) {
  const accelRes = spawnSync(emulatorBin, ['-accel-check'], { encoding: 'utf8' });
  const output = `${accelRes.stdout || ''}\n${accelRes.stderr || ''}`.toLowerCase();
  if (
    accelRes.status !== 0 ||
    output.includes('not installed') ||
    output.includes('no accelerator') ||
    output.includes('failed')
  ) {
    console.warn(
      '[emulator] Hardware acceleration unavailable or failed accel-check; falling back to swiftshader_indirect.',
    );
    return 'swiftshader_indirect';
  }
  return 'auto';
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForBoot(adbBin, serial, timeoutMs = 180000) {
  spawnSync(adbBin, ['-s', serial, 'wait-for-device'], { encoding: 'utf8' });
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const res = spawnSync(adbBin, ['-s', serial, 'shell', 'getprop', 'sys.boot_completed'], {
      encoding: 'utf8',
    });
    if ((res.stdout || '').trim() === '1') {
      return true;
    }
    await sleep(2000);
  }
  throw new Error(`Timed out waiting for ${serial} to complete boot.`);
}

function setupAdbReverse(adbBin, serial, port) {
  const res = spawnSync(adbBin, ['-s', serial, 'reverse', `tcp:${port}`, `tcp:${port}`], {
    encoding: 'utf8',
  });
  if (res.status !== 0) {
    console.warn(`[emulator] WARN: adb reverse tcp:${port} failed: ${(res.stderr || '').trim()}`);
  } else {
    console.log(`[emulator] adb reverse tcp:${port} -> tcp:${port} active on ${serial}`);
  }
}

function buildSdkEnv(sdkDir) {
  const platformTools = path.join(sdkDir, 'platform-tools');
  const emulatorDir = path.join(sdkDir, 'emulator');
  return {
    ...process.env,
    ANDROID_HOME: sdkDir,
    ANDROID_SDK_ROOT: sdkDir,
    PATH: `${platformTools}${path.delimiter}${emulatorDir}${path.delimiter}${process.env.PATH || ''}`,
  };
}

export async function launchAndroidEmulator({ killSpawned = false } = {}) {
  const { port, androidAvd, headless } = getRuntimeEnv();
  const sdkDir = detectAndroidSdk();
  if (!sdkDir) {
    console.error('[emulator] ERROR: Android SDK not found.');
    process.exit(1);
  }

  const sdkEnv = buildSdkEnv(sdkDir);
  const adbBin = path.join(sdkDir, 'platform-tools', ADB_EXE);
  const emulatorBin = path.join(sdkDir, 'emulator', EMULATOR_EXE);
  if (!fs.existsSync(adbBin) || !fs.existsSync(emulatorBin)) {
    console.error('[emulator] ERROR: adb or emulator binary missing inside Android SDK.');
    process.exit(1);
  }

  spawnSync(adbBin, ['start-server'], { encoding: 'utf8', env: sdkEnv });

  const existingDevices = getRunningDevices(adbBin);
  const existingEmulator = existingDevices.find((d) => d.isEmulator);
  if (existingEmulator) {
    console.log(`[emulator] Reusing already running emulator: ${existingEmulator.serial}`);
    await waitForBoot(adbBin, existingEmulator.serial);
    setupAdbReverse(adbBin, existingEmulator.serial, port);
    return {
      serial: existingEmulator.serial,
      didSpawn: false,
      port,
      adbBin,
      sdkEnv,
    };
  }

  const minSdk = getMinSdkVersion();
  const chosenAvd = selectAvd(emulatorBin, androidAvd, minSdk);
  const gpuMode = checkGpuMode(emulatorBin);

  const emuArgs = ['-avd', chosenAvd, '-gpu', gpuMode];
  if (headless) {
    emuArgs.push('-no-window', '-no-audio', '-no-boot-anim');
  }

  console.log(`[emulator] Launching AVD "${chosenAvd}" (headless=${headless}, gpu=${gpuMode})...`);

  const beforeSerials = new Set(getRunningDevices(adbBin).map((d) => d.serial));
  const child = spawn(emulatorBin, emuArgs, {
    detached: !killSpawned,
    stdio: killSpawned ? 'pipe' : 'ignore',
    env: sdkEnv,
  });

  if (!killSpawned) {
    child.unref();
  }

  let spawnedSerial = null;
  const cleanupSpawned = () => {
    if (!killSpawned) return;
    if (spawnedSerial) {
      spawnSync(adbBin, ['-s', spawnedSerial, 'emu', 'kill'], { encoding: 'utf8' });
    }
    if (!child.killed) {
      try {
        child.kill();
      } catch {
        // Ignore already exited child
      }
    }
  };

  if (killSpawned) {
    process.on('SIGINT', () => {
      cleanupSpawned();
      process.exit(130);
    });
    process.on('SIGTERM', () => {
      cleanupSpawned();
      process.exit(143);
    });
  }

  const detectDeadline = Date.now() + 60000;
  while (Date.now() < detectDeadline) {
    const current = getRunningDevices(adbBin);
    const newlyAppeared = current.find((d) => d.isEmulator && !beforeSerials.has(d.serial));
    if (newlyAppeared) {
      spawnedSerial = newlyAppeared.serial;
      break;
    }
    await sleep(1500);
  }

  if (!spawnedSerial) {
    cleanupSpawned();
    console.error('[emulator] ERROR: Spawned emulator did not register with adb.');
    process.exit(1);
  }

  await waitForBoot(adbBin, spawnedSerial);
  setupAdbReverse(adbBin, spawnedSerial, port);
  console.log(`[emulator] Ready: ${spawnedSerial}`);

  if (killSpawned) {
    console.log('[emulator] --kill-spawned enabled; shutting down spawned emulator.');
    cleanupSpawned();
  }

  return {
    serial: spawnedSerial,
    didSpawn: true,
    port,
    adbBin,
    sdkEnv,
  };
}

async function main() {
  const args = process.argv.slice(2);
  const killSpawned = args.includes('--kill-spawned');
  const isIos = args.includes('--ios');

  if (isIos) {
    if (process.platform !== 'darwin') {
      console.log(
        `[emulator] Skipping iOS Simulator launch (xcrun simctl requires macOS; current OS is ${process.platform}).`,
      );
      process.exit(0);
    }
    const simRes = spawnSync('xcrun', ['simctl', 'list', 'devices', 'booted'], {
      encoding: 'utf8',
    });
    console.log(simRes.stdout || simRes.stderr);
    process.exit(simRes.status ?? 0);
  }

  await launchAndroidEmulator({ killSpawned });
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isDirectRun) {
  main().catch((err) => {
    console.error(`[emulator] ERROR: ${err.message}`);
    process.exit(1);
  });
}
