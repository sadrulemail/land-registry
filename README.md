# Land Registry Ledger

Property ownership history, tamper-evident document records and transfer audit trails for registry offices, law firms,
real estate companies and auditors. The registry database is anchored to a smart contract, so any later change to a
record, a document or the audit log can be detected.

> **Legal notice.** Blockchain records alone do not establish legal ownership. This system keeps _evidence_ of
> ownership and transactions. Legal title is established by the jurisdiction's official land register and by deeds
> executed under its law. The application shows this notice wherever ownership is displayed.

## What it does

| Who                            | What they can do                                                                                                                               |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| **Registry office**            | Register parcels against their recorded owner, approve or cancel transfers, correct parcel details, anchor the audit log on the ledger.        |
| **Law firms (conveyancers)**   | Record parties, upload deeds and plans (their SHA-256 fingerprints are anchored on the ledger), initiate transfers backed by an anchored deed. |
| **Real estate companies**      | Read ownership history, documents and transfers for due diligence.                                                                             |
| **Auditors**                   | Read the hash-chained audit log, verify it end to end against the latest ledger checkpoint, review users.                                      |
| **Anyone (no account needed)** | Check a document at `/verify`: the file is hashed in the browser and only its fingerprint is sent, so the document never leaves the machine.   |

Highlights:

- **Two clocks for ownership.** Every ownership period has its legal dates (from the register and the deed) and the
  dates this registry recorded it. A late-registered transfer never rewrites history silently.
- **Per-parcel integrity check.** Compares the database with the ledger field by field, and re-hashes every stored
  file, reporting every check rather than just the first failure.
- **Separation of duties, enforced twice.** The contract and the API both stop the initiator of a transfer from
  approving it, require an anchored deed for the same parcel, and allow one pending transfer per parcel.
- **No personal data on-chain.** Parties appear on the ledger only as HMAC references; documents only as fingerprints.
  An administrator can erase a former party's personal details without breaking any hash.

## Architecture at a glance

```mermaid
flowchart LR
  Browser -->|same-origin /api| Web[Next.js web app<br/>apps/web]
  Web -->|rewrite| API[NestJS API<br/>apps/api]
  API --> PG[(PostgreSQL<br/>registry + audit log)]
  API --> Files[(Document store<br/>content-addressed)]
  API -->|viem, per-user signer| Chain[LandRegistry contract<br/>contracts/]
```

The database holds the full registry; the contract holds the evidence that makes it tamper-evident. See
[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the data model, write path and trust model, and
[SECURITY.md](SECURITY.md) for the security design.

## Tech stack

| Layer    | Technology                                                                                                   |
| -------- | ------------------------------------------------------------------------------------------------------------ |
| Contract | Solidity 0.8.28, OpenZeppelin AccessControl + Pausable, Foundry (unit, fuzz and invariant tests)             |
| API      | NestJS 11, TypeORM with reviewed SQL migrations, PostgreSQL 17, viem, class-validator, Helmet, rate limiting |
| Web      | Next.js 16 (App Router, Server Components), React 19, Tailwind CSS 4, strict TypeScript                      |
| Shared   | `@landreg/contracts`: generated ABI, deployment addresses and constants used by both apps                    |
| Tooling  | pnpm workspaces, ESLint 9, Prettier, `forge fmt`                                                             |

## Repository layout

```
apps/
  api/          NestJS API: auth, parcels, parties, documents, transfers, audit log, public verification
  web/          Next.js registry console and public verification page
packages/
  contracts/    ABI, deployment addresses and shared constants (generated from Foundry output)
contracts/      Foundry project: LandRegistry.sol, tests, deploy script
scripts/        Node helpers: run Foundry, start the local chain, deploy, export the ABI
docs/           Architecture notes
```

## Getting started

### Prerequisites

- Node.js 22.12 or later, and pnpm 10 (`corepack enable` picks the version pinned in `package.json`)
- Docker, for PostgreSQL
- [Foundry](https://book.getfoundry.sh/getting-started/installation) (`forge`, `anvil`, `cast`)

### First run

```bash
git submodule update --init --recursive   # OpenZeppelin and forge-std
pnpm install
cp .env.example .env                       # then set JWT_SECRET and PARTY_REF_PEPPER to long random values

pnpm db:up          # PostgreSQL on localhost:5434
pnpm chain          # local Anvil chain on localhost:8547; leave it running in its own terminal
pnpm deploy:local   # deploys LandRegistry, grants roles to the signer accounts, regenerates the ABI package
pnpm migrate        # creates the database schema
pnpm seed           # optional: demo organisations, users, parcels, documents and transfers
pnpm dev            # API on :4100 and web app on :3100
```

Open <http://localhost:3100>. The OpenAPI reference is at <http://localhost:4100/api/docs>.

| Service       | Address                                                      |
| ------------- | ------------------------------------------------------------ |
| Web app       | http://localhost:3100                                        |
| API           | http://localhost:4100/api/v1 (OpenAPI docs at `/api/docs`)   |
| PostgreSQL    | localhost:5434 (Docker container `land-registry-postgres-1`) |
| Anvil (chain) | http://localhost:8547, chain id 31337                        |

### Demo accounts

`pnpm seed` creates these users. Their password is the `SEED_USER_PASSWORD` value in your `.env`. The first
administrator is created at API start-up from `BOOTSTRAP_ADMIN_EMAIL` and `BOOTSTRAP_ADMIN_PASSWORD`.

| E-mail                         | Role        | Organisation           |
| ------------------------------ | ----------- | ---------------------- |
| `registrar1@registry.test`     | Registrar   | Registry office        |
| `registrar2@registry.test`     | Registrar   | Registry office        |
| `conveyancer@lawpartners.test` | Conveyancer | Demo Law Partners LLP  |
| `conveyancer@estates.test`     | Conveyancer | Demo Estates Ltd       |
| `agent@estates.test`           | Agent       | Demo Estates Ltd       |
| `auditor@assurance.test`       | Auditor     | Demo Audit & Assurance |

The sign-in page lists these accounts outside production builds only.

### Starting over

Reset the chain and the database together, or the integrity checks will (correctly) report that they disagree:

```bash
# stop `pnpm chain` and `pnpm dev` first
docker compose down -v   # removes the database volume
rm -rf .chain            # removes the saved chain state
```

Then repeat the first-run steps from `pnpm db:up`.

## Roles

| Permission                         | Admin | Registrar | Conveyancer | Agent | Auditor |
| ---------------------------------- | :---: | :-------: | :---------: | :---: | :-----: |
| Read parcels, documents, transfers |   ✓   |     ✓     |      ✓      |   ✓   |    ✓    |
| Register and correct parcels       |       |     ✓     |             |       |         |
| Record parties, upload documents   |       |     ✓     |      ✓      |       |         |
| See party contact details          |   ✓   |     ✓     |      ✓      |       |         |
| Initiate a transfer                |       |           |      ✓      |       |         |
| Approve a transfer, cancel any     |       |     ✓     |             |       |         |
| Cancel a transfer they initiated   |       |           |      ✓      |       |         |
| Read and verify the audit log      |   ✓   |     ✓     |             |       |    ✓    |
| Anchor an audit checkpoint         |       |     ✓     |             |       |         |
| Read users                         |   ✓   |           |             |       |    ✓    |
| Manage users and organisations     |   ✓   |           |             |       |         |
| Erase a party's personal details   |   ✓   |           |             |       |         |

Registrars and conveyancers sign their own ledger transactions, so each needs a signing key assigned by an
administrator. The API enforces every rule; the web app mirrors them only to hide actions a user cannot take.

## Scripts

| Command               | What it does                                                                                |
| --------------------- | ------------------------------------------------------------------------------------------- |
| `pnpm dev`            | Runs the API and the web app in watch mode                                                  |
| `pnpm build`          | Builds the shared package, the API and the web app                                          |
| `pnpm test`           | Foundry tests, then the API (Jest) and web (`node:test`) unit tests                         |
| `pnpm typecheck`      | TypeScript in every package                                                                 |
| `pnpm lint`           | ESLint in both apps                                                                         |
| `pnpm format`         | Prettier; `pnpm contracts:fmt` formats the Solidity                                         |
| `pnpm contracts:test` | `forge test` only                                                                           |
| `pnpm migrate`        | Applies database migrations (`pnpm --filter @landreg/api migration:revert` undoes the last) |
| `pnpm abi`            | Regenerates `@landreg/contracts` after a contract change                                    |

## Going to production

This repository runs end to end locally. A production deployment also needs:

1. **Managed signing keys.** Replace `SignerRegistry` (keys read from environment variables) with a provider backed by
   a KMS or HSM. The rest of the API only calls `resolve()`.
2. **Object storage.** Replace `LocalDocumentStore` with an S3 or Azure Blob implementation of `DocumentStore`; keep
   the fingerprint check in `put()`.
3. **A real network.** Deploy with `node scripts/deploy.mjs --network polygon_amoy` (or add your network to
   `foundry.toml`), then set `RPC_URL` and `CHAIN_ID` to match. Use at least two required approvals.
4. **Secrets and TLS.** Generate `JWT_SECRET` and `PARTY_REF_PEPPER` per environment and keep them in a secret store;
   never rotate the pepper. Serve over HTTPS with `NODE_ENV=production`, which marks the session cookie `Secure`.
5. **Operations.** Back up PostgreSQL and the document store together, anchor audit checkpoints on a schedule, and alert
   on log lines containing `RECONCILIATION REQUIRED`.

## Licence

[MIT](LICENSE)
