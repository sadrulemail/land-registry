# Land Registry Ledger

[![Latest release](https://img.shields.io/github/v/release/sadrulemail/land-registry)](https://github.com/sadrulemail/land-registry/releases/latest)

Land ownership history, tamper-evident document records and transfer audit trails for Bangladesh: sub-registry and
land offices, law firms (deed writers and advocates), real estate companies and auditors. Plots are recorded the way
Bangladeshi land records describe them (district, upazila, mouza, JL number, survey, dag and khatian), with mutation
(namjari), land development tax (dakhila) and encumbrances beside them. The whole interface works in Bangla and English.
The registry database is anchored to a smart contract, so any later change to a record, a document or the audit log can
be detected.

**সংক্ষেপে:** ভূমি রেজিস্ট্রি লেজার বাংলাদেশের জমির মালিকানার ইতিহাস, দলিলের রেকর্ড ও হস্তান্তরের নিরীক্ষা লগ
এমনভাবে রাখে যে পরে কোনো রেকর্ড বদলালে তা ধরা পড়ে। এটি সাব-রেজিস্ট্রি ও ভূমি অফিস, আইনজীবী ও দলিল লেখক, আবাসন
প্রতিষ্ঠান এবং নিরীক্ষকদের জন্য। জমি নথিভুক্ত হয় ভূমি রেকর্ডের মতো করেই: জেলা, উপজেলা, মৌজা, জে.এল. নম্বর, জরিপ,
দাগ ও খতিয়ান। পাশে থাকে নামজারি, ভূমি উন্নয়ন কর (দাখিলা), দায়-দেনা ও বিধিনিষেধ, আর প্রতিটি জমির স্বত্ব যাচাই
প্রতিবেদন। পুরো অ্যাপ বাংলা ও ইংরেজিতে চলে।

> **Legal notice.** Blockchain records alone do not establish legal ownership. This system keeps _evidence_ of
> ownership and transactions. In Bangladesh, title rests on deeds registered under the Registration Act 1908, the
> government's record of rights (khatian), and the courts when it is disputed. The application shows this notice
> wherever ownership is displayed.

![Sign-in page in Bangla, listing the demo accounts](docs/screenshots/sign-in-bn.png)

## Screenshots

| A plot in Savar, Dhaka                                                                                         | Title search report                                                                                   |
| -------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| ![Plot page in Bangla: ownership history, mutation, land tax and plot details](docs/screenshots/parcel-bn.png) | ![Title search report in Bangla, blocked by an active mortgage](docs/screenshots/title-report-bn.png) |
| Ownership history, mutation (namjari), land development tax and the plot's particulars, in Bangla.             | A plot in Shibganj, Bogura, blocked by an active bank mortgage; ready to print.                       |
| ![The same plot page in English](docs/screenshots/parcel-en.png)                                               | ![Public document verification in Bangla, showing an exact match](docs/screenshots/verify-bn.png)     |
| The same plot in English: one click in the header switches language.                                           | Public verification: the deed is fingerprinted in the browser and matched on the ledger.              |

## What it does

| Who                            | What they can do                                                                                                                                                                                      |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Registry office**            | Register plots against their recorded owner, approve or cancel transfers, decide mutation cases, record encumbrances and their release, void a wrong tax record, anchor the audit log.                |
| **Law firms (conveyancers)**   | Record parties, upload deeds, khatians and dakhilas (their SHA-256 fingerprints are anchored on the ledger), initiate transfers backed by an anchored deed, apply for mutation, record land tax paid. |
| **Real estate companies**      | Read ownership history, documents, transfers and the title search report for due diligence; identity numbers are masked and contact details hidden.                                                   |
| **Auditors**                   | Read the hash-chained audit log, verify it end to end against the latest ledger checkpoint, review users.                                                                                             |
| **Anyone (no account needed)** | Check a document at `/verify`: the file is hashed in the browser and only its fingerprint is sent, so the document never leaves the machine.                                                          |

Highlights:

- **Two clocks for ownership.** Every ownership period has its legal dates (from the register and the deed) and the
  dates this registry recorded it. A late-registered transfer never rewrites history silently.
- **Per-parcel integrity check.** Compares the database with the ledger field by field, and re-hashes every stored
  file, reporting every check rather than just the first failure.
- **Separation of duties, enforced twice.** The contract and the API both stop the initiator of a transfer from
  approving it, require an anchored deed for the same parcel, and allow one pending transfer per parcel.
- **No personal data on-chain.** Parties appear on the ledger only as HMAC references; documents only as fingerprints.
  An administrator can erase a former party's personal details without breaking any hash.

## Built for Bangladesh

| Area                     | What the registry records and checks                                                                                                                                                                                                                                                                          |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Plot particulars**     | District (ISO 3166-2:BD, all 64, grouped by division), upazila, mouza, JL number, survey (CS, SA, PS, RS, Diara, BS/BRS, City, BDS), dag and khatian numbers, land use and the khatian's land class. The ledger key is built from district, upazila, JL, survey and dag, so one dag can be registered once.   |
| **Area**                 | Stored in decimals (shatangsho). Forms take decimals, katha, bigha, acres, square feet or square metres and convert as you type; pages show decimals with acres or square feet beside them.                                                                                                                   |
| **Parties**              | Name in English (as on the deed) and in Bangla (as on the khatian); father's, mother's or husband's name; NID (10, 13 or 17 digits), birth registration (17), passport, RJSC registration or other ID; e-TIN (12 digits); mobile number, stored as +880. One identity number cannot be recorded twice.        |
| **Deeds**                | Instrument type (sale (saf kabala), gift (heba), heba-bil-ewaz, exchange, partition, inheritance, court decree, government settlement (khas), auction, waqf, other); deed number, year and sub-registry office, required for registered instruments; consideration in BDT.                                    |
| **Mutation (namjari)**   | Application to the AC (Land) office with case number and date; approval with the new khatian and DCR number, or rejection. After a completed transfer the plot shows "mutation not applied for", then "mutation pending" while a case is open, until the new owner's case is approved.                        |
| **Land development tax** | One dakhila per Bangla fiscal year (July–June), or an exemption; shows paid, due or years in arrears. A wrong record is voided with a reason, never deleted.                                                                                                                                                  |
| **Encumbrances**         | Mortgage, court injunction, attachment, pending suit (lis pendens), government acquisition, government claim (khas or vested), lease, pre-emption and others, each with its authority and reference. Those that block a transfer stop one in both the API and the form until a registrar records the release. |
| **Title search report**  | `/parcels/{id}/report`: verdict (clear, review or blocked) with findings, plot and owner, chain of title with each deed's reference, mutation and tax standing, active encumbrances and the ledger integrity check, laid out for printing.                                                                    |
| **Language**             | Every screen in Bangla (default) or English, switched from the header and remembered in a cookie. Bangla digits throughout, dates in Bangladesh time with the Bangla calendar date (বঙ্গাব্দ) where it matters, amounts in taka with lakh/crore grouping. API errors are shown in Bangla too.                   |
| **Input**                | Every number field takes Bangla or ASCII digits; reference numbers are stored with ASCII digits, so either spelling finds the same record. Bengali text is normalised to Unicode NFC before it is compared or hashed.                                                                                         |

Known limits, kept deliberately simple:

- A plot has one recorded owner and one dag. Joint ownership with shares, and plots spanning several dags, are not yet
  modelled.
- The upazila is free English text as the land office spells it; a different spelling gives a different plot key.
- The contract requires a deed-type document for every transfer, so an inheritance (succession certificate or
  warish certificate) or a court decree is uploaded as the transfer's deed.
- Katha and bigha use the standard values (1 katha = 720 sq ft, 1 bigha = 20 katha); local measures vary, so forms
  remind users to check against the deed.
- Date pickers use the browser's own date format; the dates the app displays follow the chosen language.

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

| Layer    | Technology                                                                                                                                                              |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Contract | Solidity 0.8.28, OpenZeppelin AccessControl + Pausable, Foundry (unit, fuzz and invariant tests)                                                                        |
| API      | NestJS 11, TypeORM with reviewed SQL migrations, PostgreSQL 17, viem, class-validator, Helmet, rate limiting                                                            |
| Web      | Next.js 16 (App Router, Server Components), React 19, Tailwind CSS 4, strict TypeScript; Bangla and English from one typed dictionary, Noto Sans and Noto Serif Bengali |
| Shared   | `@landreg/contracts`: generated ABI, deployment addresses and constants used by both apps                                                                               |
| Tooling  | pnpm workspaces, ESLint 9, Prettier, `forge fmt`                                                                                                                        |

## Repository layout

```
apps/
  api/          NestJS API: auth, parcels, parties, documents, transfers, land records (mutation, land tax,
                encumbrances, title search report), audit log, public verification
  web/          Next.js registry console (Bangla and English) and public verification page
packages/
  contracts/    ABI, deployment addresses and shared constants (generated from Foundry output)
contracts/      Foundry project: LandRegistry.sol, tests, deploy script
scripts/        Node helpers: run Foundry, start the local chain, deploy, export the ABI
docs/           Architecture notes and the README screenshots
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

| E-mail                         | Name           | Role        | Organisation           |
| ------------------------------ | -------------- | ----------- | ---------------------- |
| `registrar1@registry.test`     | Nusrat Jahan   | Registrar   | Land Registry Office   |
| `registrar2@registry.test`     | Tanvir Hasan   | Registrar   | Land Registry Office   |
| `conveyancer@lawpartners.test` | Farhana Haque  | Conveyancer | Demo Law Chambers      |
| `conveyancer@estates.test`     | Rafiqul Islam  | Conveyancer | Demo Properties Ltd    |
| `agent@estates.test`           | Mahmudul Alam  | Agent       | Demo Properties Ltd    |
| `auditor@assurance.test`       | Shirin Sultana | Auditor     | Demo Audit & Assurance |

The sign-in page lists these accounts outside production builds only. The seed also records three plots in Savar
(Dhaka), Gazipur Sadar (Gazipur) and Shibganj (Bogura), each in a different state: one clear, one with a pending sale
and this year's tax due, one blocked by a bank mortgage. Open their title search reports to see the three verdicts.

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
| Read the title search report       |   ✓   |     ✓     |      ✓      |   ✓   |    ✓    |
| Register and correct parcels       |       |     ✓     |             |       |         |
| Record parties, upload documents   |       |     ✓     |      ✓      |       |         |
| See full ID numbers, contacts      |   ✓   |     ✓     |      ✓      |       |         |
| Search parties by ID number        |   ✓   |     ✓     |      ✓      |       |         |
| Initiate a transfer                |       |           |      ✓      |       |         |
| Approve a transfer, cancel any     |       |     ✓     |             |       |         |
| Cancel a transfer they initiated   |       |           |      ✓      |       |         |
| Apply for mutation, record tax     |       |     ✓     |      ✓      |       |         |
| Decide mutation, void a tax record |       |     ✓     |             |       |         |
| Record and release encumbrances    |       |     ✓     |             |       |         |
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

What the tests cover:

- **Contract (Foundry):** every rule and its revert, fuzzed inputs, and invariants over random call sequences.
- **API (Jest):** transfer and role policies; the mutation, land tax and encumbrance rules and the report's findings
  and verdict; NID, birth registration, passport, e-TIN and mobile number rules; Bangla digit and Unicode
  normalisation; request validation; the plot key and metadata fingerprint; the audit chain and integrity checks.
- **Web (`node:test`):** permissions, every form `pattern` compiled with the `v` flag as browsers do, area
  conversion, the Bangla calendar, Bangla and English formatting, and that the two dictionaries have the same keys.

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
6. **Reference data.** Replace the free-text upazila with the official list of upazilas and their geocodes, so a
   spelling difference cannot split one plot into two.
7. **Official land records.** The registry keeps its own copies of khatians, mutation decisions and dakhilas. Before a
   registry office relies on them, reconcile them with the land offices' own records and online services (mutation,
   land development tax and certified khatian copies).
8. **Personal data.** Encrypt the database and backups at rest; identity numbers are stored in plain text so that
   authorised staff can read them (see [SECURITY.md](SECURITY.md)).

## Licence

[MIT](LICENSE)
