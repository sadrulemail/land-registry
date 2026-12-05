#!/usr/bin/env node
// Runs a Foundry binary (forge, anvil, cast) inside contracts/, whether or not Foundry is on PATH.
// Usage: node scripts/forge.mjs <forge args...>
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..');
export const contractsDir = join(repoRoot, 'contracts');

/** Resolves a Foundry binary: $FOUNDRY_BIN, then ~/.foundry/bin, then PATH. */
export function foundryBin(name) {
  const exe = process.platform === 'win32' ? `${name}.exe` : name;
  const candidates = [
    process.env.FOUNDRY_BIN ? join(process.env.FOUNDRY_BIN, exe) : undefined,
    join(homedir(), '.foundry', 'bin', exe),
  ].filter(Boolean);
  return candidates.find((candidate) => existsSync(candidate)) ?? name;
}

/** Runs a Foundry binary to completion and returns its exit code. */
export function runFoundry(name, args, options = {}) {
  const result = spawnSync(foundryBin(name), args, { cwd: contractsDir, stdio: 'inherit', ...options });
  if (result.error) throw result.error;
  return result.status ?? 1;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  process.exit(runFoundry('forge', process.argv.slice(2)));
}
