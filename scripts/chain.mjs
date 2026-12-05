#!/usr/bin/env node
// Starts a local Anvil chain for development. State is saved to .chain/state.json so the chain and the
// Postgres database stay in step across restarts. Delete .chain/ together with the database to start over.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { foundryBin, repoRoot } from './forge.mjs';

// Listen where the API will look: the port in RPC_URL (from .env), unless ANVIL_PORT overrides it.
const envFile = join(repoRoot, '.env');
if (existsSync(envFile)) process.loadEnvFile(envFile);
const port = process.env.ANVIL_PORT || (process.env.RPC_URL && new URL(process.env.RPC_URL).port) || '8547';
const stateDir = join(repoRoot, '.chain');
mkdirSync(stateDir, { recursive: true });

const args = [
  '--port',
  port,
  '--chain-id',
  '31337',
  '--state',
  join(stateDir, 'state.json'),
  '--state-interval',
  '10',
];
const child = spawn(foundryBin('anvil'), args, { stdio: 'inherit' });

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => child.kill(signal));
}
child.on('exit', (code) => process.exit(code ?? 0));
