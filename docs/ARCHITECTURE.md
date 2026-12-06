# Architecture

This document explains how the registry is put together and why. For setup, see the [README](../README.md); for the
security design, see [SECURITY.md](../SECURITY.md).

## Principles

1. **Evidence, not title.** The system records evidence of ownership and transactions. It never claims to establish
   legal title, and the legal notice travels with every ownership view, the OpenAPI description and the contract's
   NatSpec.
2. **The database is complete; the ledger makes it tamper-evident.** PostgreSQL holds the full registry: names,
   addresses, files, history. The `LandRegistry` contract holds only fingerprints, pseudonymous references and the
   transfer workflow, so a change made to the database after the fact shows up as a mismatch.
3. **Rules are enforced where they cannot be bypassed.** Every transfer rule exists in the contract. The API repeats
   them first so users get a clear error instead of a reverted transaction, and the web app mirrors them only to hide
   actions a user cannot take.
4. **No personal data on-chain.** A ledger cannot forget. Parties appear there only as HMAC references, documents only
   as SHA-256 fingerprints.

## Components

```mermaid
flowchart TB
  subgraph Browser
    UI[Registry console]
    V[Public /verify page<br/>hashes files locally]
  end
  subgraph Web["apps/web (Next.js 16)"]
    RSC[Server Components<br/>apiGet + session cookie]
    PX[proxy.ts<br/>sign-in redirect]
    RW["rewrite /api/* → API"]
  end
  subgraph API["apps/api (NestJS 11)"]
    G[Guards: rate limit → auth → roles]
    S[Domain services<br/>parcels · parties · documents · transfers<br/>land records · audit]
    CS[ChainService<br/>the only contract client]
    SR[SignerRegistry]
    DS[DocumentStore]
  end
  PG[(PostgreSQL 17)]
  FS[(Files, content-addressed)]
  C[LandRegistry.sol]

  UI --> PX --> RSC --> G
  UI -- mutations --> RW --> G
  V -- fingerprint only --> RW
  G --> S
  S --> PG
  S --> DS --> FS
  S --> CS --> C
  CS --> SR
```

| Package              | Responsibility                                                                                                                                 |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `contracts/`         | `LandRegistry.sol`: roles, parcel anchors, document anchors, the transfer workflow, audit checkpoints. Foundry unit, fuzz and invariant tests. |
| `packages/contracts` | Generated ABI and deployment addresses plus shared constants (`LEGAL_NOTICE`, `DOCUMENT_TYPES`), so both apps compile against one source.      |
| `apps/api`           | REST API (`/api/v1`, OpenAPI at `/api/docs`). Owns the database, the document store and every ledger write.                                    |
| `apps/web`           | Registry console and public verification. Server-rendered; talks only to the API.                                                              |

## What lives where

| Fact                   | PostgreSQL                                                                             | Ledger                                                                                         |
| ---------------------- | -------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Plot identity          | District, upazila, JL number, survey and dag, and the `plot_key` built from them       | `parcelId = keccak256(plotKey)`, e.g. `keccak256("BD-13:SAVAR/JL-56/RS/DAG-1234")`             |
| Plot details           | Mouza, khatian, address, area in decimals, land use, land class; optimistic `version`  | `metadataHash` = SHA-256 of the canonical JSON of those fields (schema `landreg.parcel.bd.v1`) |
| Recorded owner         | Party with names, guardian, identity number, e-TIN and contact details                 | `ownerRef` = HMAC-SHA256(pepper, party id)                                                     |
| Ownership history      | Every period, with legal and recorded dates                                            | Events (`ParcelRegistered`, `TransferCompleted`)                                               |
| Documents              | File, name, type (deed, khatian, dakhila, mortgage deed …), size, description          | SHA-256 fingerprint → parcel, type, recorder, time                                             |
| Transfers              | Parties, instrument type, deed number, year and office, completion date, consideration | Status, deed fingerprint, approvals, initiator                                                 |
| Mutation               | Case number, AC (Land) office, dates, new khatian, DCR number                          | An approval that changes the khatian updates `metadataHash`                                    |
| Land tax, encumbrances | Every dakhila or exemption per fiscal year; every encumbrance and its release          | Not written directly: covered by audit checkpoints; receipts and orders anchor as documents    |
| Audit log              | Every entry, hash-chained                                                              | Periodic checkpoints: head hash and entry count                                                |

## The contract

`LandRegistry` uses OpenZeppelin `AccessControl` and `Pausable`.

- **Roles.** `REGISTRAR_ROLE` registers parcels, approves, finalises and cancels transfers, and records audit
  checkpoints. `CONVEYANCER_ROLE` initiates transfers and cancels the ones it initiated. Both can anchor documents.
  `DEFAULT_ADMIN_ROLE` sets the approval threshold (1 to 5) and can pause writes.
- **Documents.** A fingerprint can be anchored once, to one parcel.
- **Transfers.** A transfer must cite a deed anchored to the same parcel, and a deed can back only one transfer. A
  parcel can have one pending transfer. The new owner must differ from the current one. The initiator cannot approve.
  Each registrar approves once, and the approval that reaches the threshold completes the transfer in the same
  transaction. If the threshold is lowered later, `finalizeTransfer` completes transfers that already meet it.
- **Checkpoints.** Each checkpoint must cover more entries than the last, so the anchored log can only grow.

Unit tests cover each rule and its revert, fuzz tests vary the inputs, and invariant tests drive random call sequences
while checking that the pending-transfer pointers stay consistent, transfer counters match completions, the parcel
count matches, and a transfer still pending never holds as many approvals as the threshold.

## The write path

Every state change follows one pattern:

```mermaid
sequenceDiagram
  participant U as User
  participant A as API service
  participant D as PostgreSQL
  participant L as Ledger
  U->>A: request (validated DTO)
  A->>D: BEGIN; lock the row (SELECT … FOR UPDATE)
  A->>A: check the policy (clear error codes)
  A->>L: send tx signed with the user's own key
  L-->>A: receipt (mined)
  A->>D: write the change + append audit entry
  A->>D: COMMIT
```

- **Per-user signing.** Registrars and conveyancers each have a ledger account, so the chain itself records who did
  what. `ChainService` serialises transactions per account (`KeyedMutex`) to avoid nonce races, waits until each is
  mined, and turns reverts into readable errors.
- **The ledger is authoritative after a write.** A ledger transaction cannot be rolled back. If the database write that
  follows it fails, `persistAfterLedger` logs `RECONCILIATION REQUIRED` with the transaction hash and the request
  fails with a distinct error, rather than leaving the mismatch silent.
- **Documents are stored before they are anchored.** Files are content-addressed, so storing is idempotent. An
  anchored fingerprint therefore always has its file, and a file left behind by a failed anchor is harmless.
- **Uploads are identified by their bytes.** PDF, PNG, JPEG and TIFF are recognised by their leading bytes; the type
  the client declares is ignored. File names are cleaned before storage and sent back with an RFC 6266
  `Content-Disposition`.

## Ownership history: two clocks

Each `ownership_records` row carries:

- `effective_from` / `effective_to`: the **legal** period, from the register and the deed's completion date;
- `recorded_at` / `superseded_at`: when **this registry** recorded and closed the row, from the block timestamp.

Completing a transfer closes the seller's period at the deed's completion date and opens the buyer's. A partial unique
index (`WHERE superseded_at IS NULL`) guarantees one current owner per parcel, and another
(`WHERE status = 'PENDING'`) guarantees one pending transfer per parcel, so the database enforces the same rules as the
contract.

## Bangladeshi land records

A registered deed does not finish a transfer in Bangladesh: the buyer must also have the khatian mutated (namjari) at
the AC (Land) office and keep paying land development tax. The registry keeps both beside each plot, with the
encumbrances a buyer must know about. The rules live in `apps/api/src/modules/land-records/land-record-status.ts` as
pure functions with unit tests.

- **Mutation.** One open case per plot. The applicant must be the current owner when the case is decided, and no
  date may precede the ownership or the application, or lie in the future (Bangladesh time). The plot's mutation state
  looks only at the current owner's cases since they took title, in this order: `UP_TO_DATE` if one was approved,
  `PENDING` if one is open, `REJECTED` if one was rejected; with no case, `UP_TO_DATE` for an owner from first
  registration and `NOT_APPLIED` for one who took title by transfer.
- **Land development tax.** Fiscal years run July to June; `fiscalYearOf("2026-12-06")` is 2026 (2026-27). One live
  record per fiscal year, either a dakhila (receipt number required) or an exemption (amount zero). A payment cannot be
  dated before its fiscal year began. The status is `PAID` when the current year is covered, `DUE` when only the
  current year is outstanding, `ARREARS` when earlier years are, and `NO_RECORD` when nothing is recorded. A wrong
  record is voided with a reason; nothing is deleted.
- **Encumbrances.** Each has a kind, an authority and a reference. Mortgages, injunctions, attachments, acquisitions
  and government claims block transfers by default; a lis pendens, lease or pre-emption claim only warns. A blocking
  encumbrance stops a transfer from being initiated, approved or finalised. The API enforces this; the contract does
  not know about encumbrances. A release records its date, reference and order, and cannot predate the start.
- **Title search report.** `GET /parcels/:id/report` collects the plot, owner, chain of title, mutation, tax,
  encumbrances and a live integrity check, then derives findings: `INTEGRITY_FAILED` and `BLOCKING_ENCUMBRANCE` are
  blockers; a pending transfer, other active encumbrance, mutation not applied, pending or rejected, and tax in arrears
  or never recorded are warnings; this year's tax due and no anchored khatian copy are notes. Any blocker makes the
  verdict `BLOCKED`, any warning `REVIEW`, otherwise `CLEAR`. It is rate-limited (20 a minute) because it re-hashes
  every stored file, and it masks identity numbers for agents and auditors as every other view does.

## Bangladeshi text and identifiers

- **Normalisation before validation.** Text is converted to Unicode NFC, so the same Bengali name typed two ways
  compares and hashes equal. Reference numbers (dag, khatian, deed, case, receipt) have Bangla digits replaced with
  ASCII, spaces removed and letters upper-cased, so `১২৩৪/৫` and `1234/5` are the same record. Mobile numbers are
  stored as `+880…`.
- **Identity numbers.** NID (10, 13 or 17 digits), birth registration (17), passport, RJSC registration or other.
  Personal IDs are for people only, company registrations for organisations only, and one number cannot belong to
  two parties. A guardian (father, mother or husband) can be recorded for a person.
- **Districts.** The 64 districts by ISO 3166-2:BD code with English and Bangla names and their division, shared by
  both apps from `@landreg/contracts`.
- **Today** is the date in `Asia/Dhaka`, so a date entered late in the evening is not rejected as "in the future"
  on a server that runs in UTC.

## The audit log

Every change appends an entry inside the same database transaction as the change itself.

- `hash = SHA-256(prevHash + "\n" + canonicalJson(fields))`. The fields are listed explicitly, so adding a column
  never changes existing hashes.
- Appends are serialised with a transaction-scoped advisory lock, so `seq` has no gaps or forks.
- A trigger rejects `UPDATE`, `DELETE` and `TRUNCATE` on `audit_entries`.
- Registrars anchor the head hash and entry count on the ledger with "Anchor now".
- **Verification** re-hashes the whole chain, then checks that the entry named by the latest ledger checkpoint still
  has the anchored hash. The chain alone detects edits. The checkpoint also detects a log rewritten wholesale with
  fresh hashes.

Free-text notes (which may name people) stay on their records and never enter the audit log, because the log is
permanent.

## Integrity checks

`GET /parcels/:id/integrity` compares, field by field:

- the parcel's stored details, re-hashed now, with the ledger's `metadataHash`;
- the recorded owner's reference, the number of completed transfers and the pending transfer with the ledger;
- each document's registry record with its ledger anchor, and each stored file, re-read and re-hashed, with its
  fingerprint.

The response lists every check with what each side holds, so a reviewer sees exactly what diverged.

## Public verification

`/verify` needs no account. The browser hashes the file with Web Crypto and sends only the fingerprint to
`GET /verify/documents/:sha256`. The API answers from the ledger first; the registry record only adds context (type,
parcel, anchoring transaction). A match proves the file is unchanged since it was anchored. It does not prove who owns
the property, and the page says so.

## Privacy and erasure

- `ref = HMAC-SHA256(PARTY_REF_PEPPER, partyId)`. Without the pepper, a reference cannot be linked to a party, even by
  someone who knows every party id. The pepper must never change, or existing references stop matching.
- An administrator can erase a party who no longer owns a parcel and is not part of a pending transfer. Name and
  contact details are cleared; the reference, history and every hash stay valid.
- Contact details, e-TIN and full identity numbers are shown only to administrators, registrars and conveyancers;
  agents and auditors see the last four characters of an identity number. Only those three roles may search parties
  by identity number.

## Web application

- **Server Components first.** Pages fetch from the API on the server (`apiGet`), forwarding the session cookie, with
  no caching for registry data. A 401 redirects to sign-in and a 404 renders the not-found page.
- **Same-origin API.** The browser calls `/api/v1/...` on the web origin, and Next.js rewrites it to the API. The
  session cookie stays first-party and httpOnly, and no CORS is involved.
- **`proxy.ts`** sends signed-out visitors to `/login?next=…`. The `next` value is checked against open redirects.
- **Writes** go through a small `api()` client and a `useSubmit` hook (pending state, error mapping, refresh).
- **Forms validate twice.** Inputs carry HTML constraints for fast feedback; the API's validation is authoritative.
  The `pattern` attributes live in `lib/patterns.ts` and are tested compiled with the `v` flag, as browsers compile
  them. Number fields are text inputs with `inputMode`, because `type="number"` rejects Bangla digits.
- **Two languages.** Bangla is the default; English is one click away in the header, and the choice is kept in the
  `lr_lang` cookie so the server renders the right language from the first byte. Dictionaries (`lib/i18n/en.ts`,
  `bn.ts`) share one type, so a missing translation fails the build. Server components call `getI18n()`; client
  components call `useI18n()`, and only the locale crosses the server/client boundary. Numbers, dates (in
  `Asia/Dhaka`), the Bangla calendar date, taka amounts with lakh/crore grouping, fiscal years and areas are formatted
  by one `Formatter`, deterministically, so server and browser render the same text and hydration never disagrees.
- **API errors in Bangla.** The API answers in English with a stable `code`; the web app shows the Bangla message
  for that code (`bn.errors.codes`, which covers every code the API and the contract can raise) and the API's own
  message in English.

## Errors

API errors are JSON `{ code, message }` with the right HTTP status: `VALIDATION_FAILED`, `INVALID_CREDENTIALS`,
policy codes such as `TRANSFER_ALREADY_PENDING` or `INITIATOR_CANNOT_APPROVE`, `NO_SIGNING_KEY`, and ledger reverts
translated into plain language. Every response carries an `X-Request-Id`, which also appears in logs and audit entries.

## Design decisions

| Decision                                      | Why                                                                                                         |
| --------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Store fingerprints, not documents, on-chain   | Cost, size, and privacy: deeds contain personal data, and a public ledger cannot erase.                     |
| Per-user signing keys, not one service key    | The ledger then shows which registrar approved, and separation of duties holds even against the API itself. |
| Database rows locked before the ledger write  | Two concurrent approvals cannot both pass the policy check and race on the chain.                           |
| Reviewed SQL migrations, `synchronize: false` | The schema, including triggers and partial indexes, changes only through code review.                       |
| Hash-chained log plus ledger checkpoints      | A chain detects edits; a checkpoint detects a full rewrite. Together they need no trusted database admin.   |
| HMAC party references                         | Stable across transfers and unlinkable without the pepper; allows erasure of personal data.                 |
