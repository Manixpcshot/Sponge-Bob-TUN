#!/usr/bin/env node
/**
 * Downloads official XTLS/Xray-core binary for the target platform
 * into resources/bin/<platform>/xray(.exe) so electron-builder bundles it.
 *
 * Usage:
 *   node scripts/download-xray.mjs --platform win32 --version latest
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

function parseArgs(argv) {
  const args = {
    platform: process.platform,
    arch: process.arch,
    version: process.env.XRAY_VERSION || 'latest',
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--platform' && argv[i + 1]) args.platform = argv[++i];
    else if (arg === '--arch' && argv[i + 1]) args.arch = argv[++i];
    else if (arg === '--version' && argv[i + 1]) args.version = argv[++i];
  }
  return args;
}

function getAssetName(platform, arch) {
  if (platform === 'win32') {
    return arch === 'arm64' ? 'Xray-windows-arm64-v8a.zip' : 'Xray-windows-64.zip';
  }
  if (platform === 'darwin') {
    return arch === 'arm64' ? 'Xray-macos-arm64-v8a.zip' : 'Xray-macos-64.zip';
  }
  return arch === 'arm64' ? 'Xray-linux-arm64-v8a.zip' : 'Xray-linux-64.zip';
}

async function fetchJson(url) {
  const headers = {
    'User-Agent': 'Sponge-Bob-TUN-Builder/1.0',
    Accept: 'application/vnd.github+json',
  };
  if (process.env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  }
  return retry(async () => {
    const res = await fetch(url, { headers });
    if (!res.ok) {
      throw new Error(`GitHub API failed (${res.status}) for ${url}`);
    }
    return res.json();
  }, `API ${url}`);
}

async function downloadFile(url, destPath, expectedSize = 0) {
  return retry(async () => {
    const res = await fetch(url, {
      headers: { 'User-Agent': 'Sponge-Bob-TUN-Builder/1.0' },
      redirect: 'follow',
    });
    if (!res.ok) {
      throw new Error(`Download failed (${res.status}) for ${url}`);
    }
    const buffer = Buffer.from(await res.arrayBuffer());
    if (expectedSize > 0 && buffer.length !== expectedSize) {
      throw new Error(
        `Truncated download for ${url}: expected ${expectedSize} bytes, got ${buffer.length}`,
      );
    }
    fs.writeFileSync(destPath, buffer);
    return buffer;
  }, `download ${url}`);
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Retry transient network failures (CDN hiccups, resets, 5xx) with backoff. */
async function retry(fn, label, attempts = 3, baseDelayMs = 2500) {
  let lastErr;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      const retryable =
        /Download failed \(5\d\d\)|Truncated download|terminated|ECONNRESET|ETIMEDOUT|EAI_AGAIN|fetch failed|network|socket|UND_ERR/i.test(
          String(err && err.message),
        ) || attempt < attempts;
      if (!retryable || attempt === attempts) break;
      const delay = baseDelayMs * attempt;
      console.warn(`[xray:download] ${label} failed (attempt ${attempt}/${attempts}): ${err.message}`);
      console.warn(`[xray:download] retrying in ${delay}ms...`);
      await sleep(delay);
    }
  }
  throw lastErr;
}

function writeStepSummary(text) {
  const summaryPath = process.env.GITHUB_STEP_SUMMARY;
  if (!summaryPath) return;
  try {
    fs.appendFileSync(summaryPath, `### xray:download\n\n${text}\n`);
  } catch {
    // best-effort diagnostics only
  }
}

function extractZip(zipPath, targetDir) {
  fs.mkdirSync(targetDir, { recursive: true });
  if (process.platform === 'win32') {
    // Prefer Windows' built-in bsdtar (System32\tar.exe): robust against archive
    // layout quirks that make Expand-Archive fail with silent non-terminating errors.
    try {
      execFileSync('tar', ['-xf', zipPath, '-C', targetDir], { stdio: 'inherit' });
      return;
    } catch (tarErr) {
      console.warn(`[xray:download] tar extraction failed (${tarErr.message}); falling back to Expand-Archive`);
    }
    let psStderr = '';
    try {
      execFileSync(
        'powershell.exe',
        [
          '-NoProfile',
          '-NonInteractive',
          '-Command',
          // $ErrorActionPreference=Stop so Expand-Archive failures throw instead of exiting 0
          `$ErrorActionPreference='Stop'; Expand-Archive -Path '${zipPath.replace(/'/g, "''")}' -DestinationPath '${targetDir.replace(/'/g, "''")}' -Force`,
        ],
        { stdio: ['ignore', 'inherit', 'pipe'] },
      );
    } catch (psErr) {
      psStderr = String(psErr.stderr || '');
      throw new Error(
        `Extraction failed (tar + Expand-Archive): ${psErr.message}${psStderr ? ` | powershell: ${psStderr.slice(0, 400).trim()}` : ''}`,
      );
    }
  } else {
    execFileSync('unzip', ['-o', zipPath, '-d', targetDir], { stdio: 'inherit' });
  }
}

/** Best-effort list of archive entry names (for diagnostics). */
function listZipEntries(zipPath) {
  try {
    if (process.platform === 'win32') {
      const out = execFileSync(
        'powershell.exe',
        [
          '-NoProfile',
          '-NonInteractive',
          '-Command',
          `Add-Type -AssemblyName System.IO.Compression.FileSystem; ([System.IO.Compression.ZipFile]::OpenRead('${zipPath.replace(/'/g, "''")}')).Entries | ForEach-Object { $_.FullName }`,
        ],
        { encoding: 'utf8' },
      );
      return out.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
    }
    const out = execFileSync('unzip', ['-Z1', zipPath], { encoding: 'utf8' });
    return out.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
  } catch {
    return [];
  }
}

/** Depth-limited recursive search for a file name (case-insensitive). */
function findFileRecursive(dir, fileName, maxDepth = 4) {
  const wanted = fileName.toLowerCase();
  const walk = (d, depth) => {
    let entries;
    try {
      entries = fs.readdirSync(d, { withFileTypes: true });
    } catch {
      return null;
    }
    for (const ent of entries) {
      const p = path.join(d, ent.name);
      if (ent.isFile() && ent.name.toLowerCase() === wanted) return p;
    }
    if (depth > 0) {
      for (const ent of entries) {
        if (ent.isDirectory()) {
          const found = walk(path.join(d, ent.name), depth - 1);
          if (found) return found;
        }
      }
    }
    return null;
  };
  return walk(dir, 0);
}

async function main() {
  const { platform, arch, version } = parseArgs(process.argv.slice(2));
  const assetName = getAssetName(platform, arch);
  const binName = platform === 'win32' ? 'xray.exe' : 'xray';
  const outDir = path.join(rootDir, 'resources', 'bin', platform);
  const binPath = path.join(outDir, binName);

  const apiUrl =
    version === 'latest'
      ? 'https://api.github.com/repos/XTLS/Xray-core/releases/latest'
      : `https://api.github.com/repos/XTLS/Xray-core/releases/tags/${version}`;

  console.log(`[xray:download] Fetching release info from ${apiUrl}...`);
  const release = await fetchJson(apiUrl);
  const asset = release.assets.find((a) => a.name === assetName);
  if (!asset) {
    throw new Error(`Asset ${assetName} not found in release ${release.tag_name}`);
  }

  const dgstAsset = release.assets.find((a) => a.name === `${assetName}.dgst`);
  const tmpDir = path.join(rootDir, '.tmp-xray');
  fs.mkdirSync(tmpDir, { recursive: true });
  const zipPath = path.join(tmpDir, assetName);

  try {
    console.log(`[xray:download] Downloading ${asset.name} (${release.tag_name}, ${asset.size} bytes)...`);
    const buf = await downloadFile(asset.browser_download_url, zipPath, asset.size);

    if (dgstAsset) {
      const dgstRes = await fetch(dgstAsset.browser_download_url, {
        headers: { 'User-Agent': 'Sponge-Bob-TUN-Builder/1.0' },
      });
      if (dgstRes.ok) {
        const dgstText = await dgstRes.text();
        const sha256Match = dgstText.match(/SHA2-?256\s*=\s*([a-fA-F0-9]{64})/);
        if (sha256Match) {
          const expected = sha256Match[1].toLowerCase();
          const actual = crypto.createHash('sha256').update(buf).digest('hex').toLowerCase();
          if (actual !== expected) {
            throw new Error(
              `SHA-256 mismatch for ${assetName}: expected ${expected}, got ${actual} (dgst head: ${dgstText.slice(0, 200).replace(/\n/g, ' | ')})`,
            );
          }
          console.log(`[xray:download] SHA-256 verified: ${actual}`);
        } else {
          console.warn(
            `[xray:download] No SHA-256 line in dgst (head: ${dgstText.slice(0, 200).replace(/\n/g, ' | ')}) — skipping verification`,
          );
        }
      }
    }

    extractZip(zipPath, outDir);

    // Keep xray binary (and optional geo dat files if small/useful, though we avoid depending on them).
    // Tolerate upstream archive layout drift (nested folder, ./ prefixes): find the binary
    // anywhere under outDir and normalize it to the expected location.
    let foundBin = fs.existsSync(binPath) ? binPath : findFileRecursive(outDir, binName);
    if (!foundBin) {
      const entries = listZipEntries(zipPath);
      throw new Error(
        `Extracted archive has no ${binName} under ${outDir}. ` +
          `Zip entries (${entries.length}): ${entries.slice(0, 40).join(' | ') || 'unavailable'}`,
      );
    }
    if (path.resolve(foundBin) !== path.resolve(binPath)) {
      fs.renameSync(foundBin, binPath);
    }
    if (platform !== 'win32') {
      fs.chmodSync(binPath, 0o755);
    }

    // Write minimal version metadata
    fs.writeFileSync(
      path.join(outDir, 'xray-version.json'),
      JSON.stringify({ version: release.tag_name, asset: assetName }, null, 2),
    );
    console.log(`[xray:download] Ready at ${binPath} (${release.tag_name})`);
    writeStepSummary(
      `✅ Xray core \`${release.tag_name}\` → \`${binName}\` (${assetName}, ${(buf.length / 1048576).toFixed(1)} MB)`,
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error('[xray:download] Error:', err.message);
  if (process.env.GITHUB_ACTIONS) {
    console.log(
      `::error title=xray:download::${String(err && err.message).replace(/\r?\n/g, ' ').slice(0, 800)}`,
    );
  }
  writeStepSummary(`❌ \`download-xray.mjs\` failed: **${err.message}**`);
  process.exit(1);
});
