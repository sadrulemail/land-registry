#!/usr/bin/env node
// Deploys LandRegistry with `forge script`, grants roles to the API's signer accounts, then regenerates the
// TypeScript ABI package. Usage: node scripts/deploy.mjs --network anvil|polygon_amoy
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { foundryBin, repoRoot, runFoundry } from './forge.mjs';

const { values } = parseArgs({ options: { network: { type: 'string', default: 'anvil' } } });
const network = values.network;

const envFile = join(repoRoot, '.env');
if (existsSync(envFile)) process.loadEnvFile(envFile);

const required = (name) => {
  const value = process.env[name];
  if (!value) {
    console.error(`Missing ${name}. Copy .env.example to .env and fill it in.`);
    process.exit(1);
  }
  return value;
};

/** Derives the account address of a private key with `cast`, so keys and roles can never drift apart. */
const addressOf = (privateKey) =>
  execFileSync(foundryBin('cast'), ['wallet', 'address', '--private-key', privateKey], {
    encoding: 'utf8',
  }).trim();

const keysWithPrefix = (prefix) =>
  Object.entries(process.env)
    .filter(([name, value]) => name.startsWith(prefix) && value)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([, value]) => value);

const deployerKey = required('DEPLOYER_PRIVATE_KEY');
const rpcUrl = network === 'anvil' ? required('RPC_URL') : required(`RPC_URL_${network.toUpperCase()}`);
const registrars = keysWithPrefix('SIGNER_KEY_REGISTRAR_').map(addressOf);
const conveyancers = keysWithPrefix('SIGNER_KEY_CONVEYANCER_').map(addressOf);

console.log(`Deploying to ${network} (${rpcUrl})`);
console.log(`  registrars:   ${registrars.join(', ') || 'none'}`);
console.log(`  conveyancers: ${conveyancers.join(', ') || 'none'}`);

const status = runFoundry('forge', ['script', 'script/Deploy.s.sol', '--rpc-url', rpcUrl, '--broadcast'], {
  env: {
    ...process.env,
    DEPLOYER_PRIVATE_KEY: deployerKey,
    REQUIRED_APPROVALS: process.env.REQUIRED_APPROVALS ?? '1',
    REGISTRAR_ADDRESSES: registrars.join(','),
    CONVEYANCER_ADDRESSES: conveyancers.join(','),
  },
});
if (status !== 0) process.exit(status);

execFileSync('node', [join(repoRoot, 'scripts', 'export-abi.mjs')], { stdio: 'inherit' });
execFileSync('pnpm', ['--filter', '@landreg/contracts', 'build'], {
  cwd: repoRoot,
  stdio: 'inherit',
  shell: process.platform === 'win32',
});
