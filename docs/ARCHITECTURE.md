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
    S[Domain services<br/>parcels · parties · documents · transfers · audit]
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

| Fact              | PostgreSQL                                          | Ledger                                                       |
| ----------------- | --------------------------------------------------- | ------------------------------------------------------------ |
| Parcel identity   | Jurisdiction, title number, address, area, land use | `parcelId = keccak256("JURISDICTION:TITLE")`                 |
| Parcel details    | Full record, optimistic `version`                   | `metadataHash` = SHA-256 of the canonical JSON of the record |
| Recorded owner    | Party with name and contact details                 | `ownerRef` = HMAC-SHA256(pepper, party id)                   |
| Ownership history | Every period, with legal and recorded dates         | Events (`ParcelRegistered`, `TransferCompleted`)             |
| Documents         | File, name, type, size, description                 | SHA-256 fingerprint → parcel, type, recorder, time           |
| Transfers         | Parties, completion date, consideration, notes      | Status, deed fingerprint, approvals, initiator               |
| Audit log         | Every entry, hash-chained                           | Periodic checkpoints: head hash and entry count              |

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
- Contact details are shown only to administrators, registrars and conveyancers.

## Web application

- **Server Components first.** Pages fetch from the API on the server (`apiGet`), forwarding the session cookie, with
  no caching for registry data. A 401 redirects to sign-in and a 404 renders the not-found page.
- **Same-origin API.** The browser calls `/api/v1/...` on the web origin, and Next.js rewrites it to the API. The
  session cookie stays first-party and httpOnly, and no CORS is involved.
- **`proxy.ts`** sends signed-out visitors to `/login?next=…`. The `next` value is checked against open redirects.
- **Mutations** go through a small `api()` client and a `useSubmit` hook (pending state, error mapping, refresh).
- **Forms validate twice.** Inputs carry HTML constraints for fast feedback; the API's validation is authoritative and
  its messages are shown as they are.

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
