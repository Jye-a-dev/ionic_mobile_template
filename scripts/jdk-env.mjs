import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const IS_WIN = process.platform === 'win32';
const JAVA_EXE = IS_WIN ? 'java.exe' : 'java';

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

function getEnvConfig() {
  const dotEnv = parseDotEnv(path.join(ROOT_DIR, '.env'));
  return {
    ANDROID_JDK_DIR: process.env.ANDROID_JDK_DIR || dotEnv.ANDROID_JDK_DIR || '',
    ANDROID_HOME: process.env.ANDROID_HOME || dotEnv.ANDROID_HOME || '',
    ANDROID_SDK_ROOT: process.env.ANDROID_SDK_ROOT || dotEnv.ANDROID_SDK_ROOT || '',
    PORT: process.env.PORT || dotEnv.PORT || '8000',
  };
}

function parseJavaMajorVersion(versionString) {
  if (!versionString) return null;
  const clean = versionString.replace(/^"|"$/g, '').trim();
  const match = clean.match(/^(\d+)(?:\.(\d+))?/);
  if (!match) return null;
  const first = Number(match[1]);
  const second = match[2] ? Number(match[2]) : 0;
  if (first === 1 && second > 0) return second;
  return first;
}

function probeJdk(jdkDir) {
  if (!jdkDir) return null;
  const resolved = path.resolve(jdkDir);
  const javaBin = path.join(resolved, 'bin', JAVA_EXE);
  if (!fs.existsSync(javaBin)) return null;

  let major = null;
  let fullVersion = '';

  const releaseFile = path.join(resolved, 'release');
  if (fs.existsSync(releaseFile)) {
    const releaseText = fs.readFileSync(releaseFile, 'utf8');
    const verMatch = releaseText.match(/^JAVA_VERSION=(.+)$/m);
    if (verMatch) {
      fullVersion = verMatch[1].replace(/^"|"$/g, '').trim();
      major = parseJavaMajorVersion(fullVersion);
    }
  }

  if (major === null) {
    const res = spawnSync(javaBin, ['-version'], { encoding: 'utf8' });
    const output = `${res.stderr || ''}\n${res.stdout || ''}`;
    const verMatch = output.match(/version\s+"([^"]+)"/);
    if (verMatch) {
      fullVersion = verMatch[1];
      major = parseJavaMajorVersion(fullVersion);
    }
  }

  if (major === null) return null;

  const isJbr =
    resolved.toLowerCase().includes('jbr') || resolved.toLowerCase().includes('android studio');

  return {
    dir: resolved,
    javaBin,
    major,
    fullVersion,
    isJbr,
  };
}

function collectCandidateDirs() {
  const candidates = new Set();
  const home = os.homedir();

  if (process.env.JAVA_HOME) {
    candidates.add(process.env.JAVA_HOME);
  }

  const addSubdirs = (parentDir) => {
    if (!parentDir || !fs.existsSync(parentDir)) return;
    try {
      for (const entry of fs.readdirSync(parentDir, { withFileTypes: true })) {
        if (!entry.isDirectory()) continue;
        const full = path.join(parentDir, entry.name);
        if (process.platform === 'darwin') {
          const macHome = path.join(full, 'Contents', 'Home');
          candidates.add(fs.existsSync(macHome) ? macHome : full);
        } else {
          candidates.add(full);
        }
      }
    } catch {
      // Ignore unreadable system dirs
    }
  };

  if (IS_WIN) {
    const programFiles = process.env.ProgramFiles || 'C:\\Program Files';
    const localAppData = process.env.LOCALAPPDATA || path.join(home, 'AppData', 'Local');

    addSubdirs(path.join(programFiles, 'Java'));
    addSubdirs(path.join(programFiles, 'Eclipse Adoptium'));
    addSubdirs(path.join(programFiles, 'Microsoft'));
    addSubdirs(path.join(programFiles, 'Zulu'));
    addSubdirs(path.join(programFiles, 'BellSoft'));
    addSubdirs(path.join(home, '.jdks'));
    candidates.add(path.join(programFiles, 'Android', 'Android Studio', 'jbr'));
    candidates.add(path.join(localAppData, 'Programs', 'Android Studio', 'jbr'));
  } else if (process.platform === 'darwin') {
    addSubdirs('/Library/Java/JavaVirtualMachines');
    addSubdirs(path.join(home, 'Library', 'Java', 'JavaVirtualMachines'));
    addSubdirs('/opt/homebrew/opt');
    addSubdirs('/usr/local/opt');
    candidates.add('/Applications/Android Studio.app/Contents/jbr/Contents/Home');
  } else {
    addSubdirs('/usr/lib/jvm');
    addSubdirs(path.join(home, '.jdks'));
    candidates.add('/opt/android-studio/jbr');
  }

  return Array.from(candidates);
}

function getCapacitorMajor() {
  const pkgPath = path.join(ROOT_DIR, 'package.json');
  if (!fs.existsSync(pkgPath)) return null;
  try {
    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
    const raw =
      pkg.dependencies?.['@capacitor/core'] || pkg.devDependencies?.['@capacitor/android'] || '';
    const match = raw.match(/(\d+)/);
    return match ? Number(match[1]) : null;
  } catch {
    return null;
  }
}

function getGradleVersion() {
  const wrapperPath = path.join(
    ROOT_DIR,
    'android',
    'gradle',
    'wrapper',
    'gradle-wrapper.properties',
  );
  if (!fs.existsSync(wrapperPath)) return null;
  const text = fs.readFileSync(wrapperPath, 'utf8');
  const match = text.match(/gradle-(\d+)\.(\d+)(?:\.(\d+))?/);
  if (!match) return null;
  return {
    raw: `${match[1]}.${match[2]}${match[3] ? `.${match[3]}` : ''}`,
    major: Number(match[1]),
    minor: Number(match[2]),
  };
}

function getJdkConstraint(gradle, capMajor) {
  let minMajor = capMajor && capMajor >= 8 ? 21 : 17;
  let maxMajor = 25;

  if (gradle) {
    if (gradle.major >= 9) {
      minMajor = Math.max(minMajor, 17);
      maxMajor = 25;
    } else if (gradle.major === 8 && gradle.minor >= 10) {
      minMajor = Math.max(minMajor, 17);
      maxMajor = 24;
    } else if (gradle.major === 8 && gradle.minor >= 5) {
      minMajor = Math.max(minMajor, 17);
      maxMajor = 22;
    } else if (gradle.major === 8) {
      minMajor = Math.max(minMajor, 17);
      maxMajor = 20;
    } else if (gradle.major === 7) {
      minMajor = 11;
      maxMajor = 19;
    }
  }

  return { minMajor, maxMajor, prefer21Plus: capMajor !== null && capMajor >= 8 };
}

function rankJdk(jdk, constraint) {
  const { minMajor, maxMajor, prefer21Plus } = constraint;
  if (jdk.major < minMajor || jdk.major > maxMajor) return -1;

  let score = 0;
  if (!jdk.isJbr) score += 100;

  if (prefer21Plus) {
    if (jdk.major === 21) score += 50;
    else if (jdk.major > 21) score += 40 - (jdk.major - 21);
    else score += 20;
  } else {
    if (jdk.major === 17) score += 50;
    else if (jdk.major === 21) score += 40;
    else score += 30 - Math.abs(jdk.major - 17);
  }

  return score;
}

export function detectAndroidSdk(envConfig = getEnvConfig()) {
  const home = os.homedir();
  const candidates = [];

  if (envConfig.ANDROID_HOME) candidates.push(envConfig.ANDROID_HOME);
  if (envConfig.ANDROID_SDK_ROOT) candidates.push(envConfig.ANDROID_SDK_ROOT);

  const localProps = path.join(ROOT_DIR, 'android', 'local.properties');
  if (fs.existsSync(localProps)) {
    const text = fs.readFileSync(localProps, 'utf8');
    const match = text.match(/^sdk\.dir=(.+)$/m);
    if (match) {
      candidates.push(match[1].trim().replace(/\\\\/g, '\\').replace(/\\:/g, ':'));
    }
  }

  if (IS_WIN) {
    const localAppData = process.env.LOCALAPPDATA || path.join(home, 'AppData', 'Local');
    candidates.push(path.join(localAppData, 'Android', 'Sdk'));
  } else if (process.platform === 'darwin') {
    candidates.push(path.join(home, 'Library', 'Android', 'Sdk'));
  } else {
    candidates.push(path.join(home, 'Android', 'Sdk'));
    candidates.push('/opt/android-sdk');
  }

  for (const dir of candidates) {
    if (dir && fs.existsSync(dir)) {
      return path.resolve(dir);
    }
  }
  return null;
}

function resolveJdkEnvironment() {
  const envConfig = getEnvConfig();
  const capMajor = getCapacitorMajor();
  const gradle = getGradleVersion();
  const constraint = getJdkConstraint(gradle, capMajor);

  if (envConfig.ANDROID_JDK_DIR) {
    const overrideJdk = probeJdk(envConfig.ANDROID_JDK_DIR);
    if (!overrideJdk) {
      throw new Error(
        `ANDROID_JDK_DIR points to an invalid JDK directory: ${envConfig.ANDROID_JDK_DIR}`,
      );
    }
    return {
      selected: overrideJdk,
      discovered: [overrideJdk],
      rejected: [],
      capMajor,
      gradle,
      constraint,
      sdkDir: detectAndroidSdk(envConfig),
      source: 'ANDROID_JDK_DIR',
    };
  }

  const seen = new Set();
  const discovered = [];
  const rejected = [];

  for (const dir of collectCandidateDirs()) {
    const resolved = path.resolve(dir);
    if (seen.has(resolved)) continue;
    seen.add(resolved);

    const probed = probeJdk(resolved);
    if (!probed) continue;
    discovered.push(probed);

    const score = rankJdk(probed, constraint);
    if (score < 0) {
      rejected.push({
        ...probed,
        reason: `JDK ${probed.major} outside [${constraint.minMajor}..${constraint.maxMajor}]`,
      });
    } else {
      probed.score = score;
    }
  }

  const compatible = discovered
    .filter((j) => typeof j.score === 'number')
    .sort((a, b) => b.score - a.score);

  return {
    selected: compatible[0] || null,
    discovered,
    rejected,
    capMajor,
    gradle,
    constraint,
    sdkDir: detectAndroidSdk(envConfig),
    source: 'auto-scan',
  };
}

function shouldSkipJdkForcing(platformFlag, commandArgs) {
  if (platformFlag === 'web' || platformFlag === 'ios') return true;
  if (commandArgs.length === 0) return false;
  const joined = commandArgs.join(' ').toLowerCase();
  if (joined.includes('cap sync ios') || joined.includes('cap run ios')) return true;
  if (joined.includes('vite') && !joined.includes('android')) return true;
  return false;
}

function main() {
  const args = process.argv.slice(2);
  let checkOnly = false;
  let platformFlag = '';
  const extraEnv = {};
  let cmdIndex = -1;

  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === '--') {
      cmdIndex = i + 1;
      break;
    }
    if (arg === '--check') {
      checkOnly = true;
    } else if (arg === '--platform' && args[i + 1]) {
      platformFlag = args[++i].toLowerCase();
    } else if (arg === '--env' && args[i + 1]) {
      const pair = args[++i];
      const eq = pair.indexOf('=');
      if (eq > 0) {
        extraEnv[pair.slice(0, eq)] = pair.slice(eq + 1);
      }
    }
  }

  const info = resolveJdkEnvironment();

  if (checkOnly || cmdIndex === -1) {
    console.log('[jdk-env] Environment check:');
    console.log(`  OS/Arch         : ${process.platform} (${process.arch})`);
    console.log(`  Capacitor major : ${info.capMajor ?? 'unknown'}`);
    console.log(`  Gradle version  : ${info.gradle ? info.gradle.raw : 'not initialized yet'}`);
    console.log(
      `  JDK requirement : ${info.constraint.minMajor}..${info.constraint.maxMajor} (prefer ${info.constraint.prefer21Plus ? '21+' : '17 -> 21 -> JBR'})`,
    );
    console.log(`  Current JAVA_HOME: ${process.env.JAVA_HOME || '(unset)'}`);
    console.log(
      `  Selected JDK    : ${info.selected ? `${info.selected.dir} (Java ${info.selected.major} / ${info.selected.fullVersion}, source=${info.source})` : 'NONE'}`,
    );
    if (info.rejected.length > 0) {
      for (const r of info.rejected) {
        console.log(`  Rejected JDK    : ${r.dir} (${r.reason})`);
      }
    }
    console.log(`  Android SDK     : ${info.sdkDir || 'NOT FOUND'}`);

    if (!info.selected) {
      console.error('[jdk-env] ERROR: No compatible JDK found.');
      process.exit(1);
    }
    if (!info.sdkDir) {
      console.warn('[jdk-env] WARN: Android SDK directory not found.');
    }
    process.exit(0);
  }

  const commandArgs = args.slice(cmdIndex);
  if (commandArgs.length === 0) {
    console.error('[jdk-env] ERROR: No command specified after --');
    process.exit(1);
  }

  const childEnv = { ...process.env, ...extraEnv };

  if (!shouldSkipJdkForcing(platformFlag, commandArgs)) {
    if (!info.selected) {
      console.error(
        `[jdk-env] ERROR: No compatible JDK (${info.constraint.minMajor}..${info.constraint.maxMajor}) found.`,
      );
      process.exit(1);
    }
    childEnv.JAVA_HOME = info.selected.dir;
    const normalizedJdkDir = info.selected.dir.replace(/\\/g, '/');
    const gradleJavaHomeOpt = normalizedJdkDir.includes(' ')
      ? `"-Dorg.gradle.java.home=${normalizedJdkDir}"`
      : `-Dorg.gradle.java.home=${normalizedJdkDir}`;
    const existingGradleOpts = (childEnv.GRADLE_OPTS || '').trim();
    childEnv.GRADLE_OPTS = existingGradleOpts
      ? `${existingGradleOpts} ${gradleJavaHomeOpt}`
      : gradleJavaHomeOpt;

    const pathEntries = [path.join(info.selected.dir, 'bin')];

    if (info.sdkDir) {
      childEnv.ANDROID_HOME = info.sdkDir;
      childEnv.ANDROID_SDK_ROOT = info.sdkDir;
      pathEntries.push(
        path.join(info.sdkDir, 'platform-tools'),
        path.join(info.sdkDir, 'cmdline-tools', 'latest', 'bin'),
        path.join(info.sdkDir, 'emulator'),
      );
    }

    const mergedPath = Array.from(
      new Set([
        ...pathEntries,
        ...(childEnv.PATH || childEnv.Path || '').split(path.delimiter).filter(Boolean),
      ]),
    ).join(path.delimiter);
    childEnv.PATH = mergedPath;
    if (IS_WIN) childEnv.Path = mergedPath;
    console.log(`[jdk-env] Using JDK ${info.selected.major} (${info.selected.dir})`);
  } else {
    console.log('[jdk-env] Skipping JDK forcing for web/iOS target.');
  }

  const [cmd, ...rest] = commandArgs;
  const quoteWinArg = (arg) => (/[\s"&|<>^()]/.test(arg) ? `"${arg.replace(/"/g, '\\"')}"` : arg);
  const child = IS_WIN
    ? spawn([cmd, ...rest].map(quoteWinArg).join(' '), {
        cwd: ROOT_DIR,
        env: childEnv,
        stdio: 'inherit',
        shell: true,
      })
    : spawn(cmd, rest, {
        cwd: ROOT_DIR,
        env: childEnv,
        stdio: 'inherit',
        shell: false,
      });

  child.on('exit', (code, signal) => {
    if (signal) {
      process.kill(process.pid, signal);
      return;
    }
    process.exit(code ?? 0);
  });
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isDirectRun) {
  main();
}
