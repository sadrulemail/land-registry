# Security

## Reporting a vulnerability

Please report vulnerabilities privately through GitHub's **Report a vulnerability** button on this repository's
Security tab, not in a public issue. Include the affected component (contract, API or web app), steps to reproduce,
and the impact you expect. You should get an acknowledgement within three working days.

| Version | Supported |
| ------- | :-------: |
| 0.1.x   |     ✓     |

## Scope of the guarantees

The system makes records **tamper-evident**, not tamper-proof: a change to the database, a stored file or the audit log
after the fact is detected by the integrity check and audit verification, not prevented. It also records **evidence,
not legal title**: a matching fingerprint proves a file is unchanged, not who owns a property.

## Security design

### Authentication

- Passwords are hashed with scrypt (N=2^15, r=8, p=1, 16-byte salt), normalised to NFKC and compared in constant time.
  The cost parameters are stored with each hash so they can be raised later.
- Unknown, wrong and deactivated accounts get the same answer after the same amount of work, so sign-in reveals
  nothing about which e-mail addresses exist.
- Sessions are HS256 JWTs with a pinned algorithm, issuer and audience, carried in an `httpOnly`, `SameSite=Lax`
  cookie (`Secure` when `NODE_ENV=production`). API clients may send the same token as a Bearer header.
- The user is reloaded on every request, so deactivating an account takes effect immediately.
- The configuration is validated at start-up: the API refuses to run with a `JWT_SECRET` under 32 characters or a
  `PARTY_REF_PEPPER` under 16.

### Authorisation

- Deny by default: every route needs a session unless it is marked public. The public routes are sign-in, sign-out,
  document verification, health and metadata.
- Global guards run in a fixed order: rate limit, then authentication, then role checks (`@Roles`). Services then apply
  record-level rules, such as "only the initiating conveyancer or a registrar may cancel".
- Separation of duties for transfers is enforced by the contract itself: the initiating account cannot approve, and
  each registrar approves once. Each user signs with their own ledger key, so this holds even against the API.
- Land records follow the same split: conveyancers apply for mutation and record tax paid; only registrars decide a
  mutation case, void a tax record, or record and release an encumbrance. A blocking encumbrance stops a transfer at
  initiation, approval and finalisation.
- Roles are tied to organisation types (for example, only registry-office staff can be registrars), and only
  registrars and conveyancers may hold a signing key.

### Requests and input

- Rate limits: 300 requests a minute per client address, 10 sign-in attempts a minute, and 20 title search reports a
  minute (each one re-hashes every stored file of the plot).
- Every request body is validated against a DTO; unknown properties are rejected, not ignored. Ids in paths must be
  UUIDs, and page sizes are capped at 100.
- Text is normalised before it is validated, compared or hashed: Unicode NFC for names and places, and Bangla digits
  to ASCII for reference and identity numbers. Two spellings of the same value therefore cannot slip past a
  uniqueness check or produce different fingerprints.
- Cross-site requests: the web app calls the API on its own origin, and the session cookie is `SameSite=Lax`, so other
  sites cannot make authenticated requests. The API's CORS policy allows only `WEB_ORIGIN`.
- Headers: Helmet on the API. The web app sends `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, a strict
  referrer policy and a restrictive permissions policy.
- The `next` parameter after sign-in accepts only same-site paths, which prevents open redirects.

### Documents

- Uploads are limited to one file of at most `MAX_UPLOAD_MB` (25 MB by default). The type is detected from the file's
  leading bytes (PDF, PNG, JPEG, TIFF only); the declared type is ignored.
- File names are re-decoded, stripped of paths and control characters, and returned with an RFC 6266
  `Content-Disposition: attachment` header.
- Files are stored under their SHA-256 fingerprint. Storage keys are validated, so a path cannot escape the storage
  directory, and the store refuses content that does not match its fingerprint.
- Every download is re-hashed before it is served. A file that no longer matches is withheld, and the mismatch is logged
  as an error.

### Data integrity

- The audit log is hash-chained, append-only (a database trigger rejects `UPDATE`, `DELETE` and `TRUNCATE`), and
  checkpointed on the ledger. Verification catches edited, missing and reordered entries, and a log rewritten
  wholesale.
- Database rows are locked before a ledger write, so concurrent requests cannot both pass a policy check.
- If a database write fails after a successful ledger transaction, the API logs `RECONCILIATION REQUIRED` with the
  transaction hash instead of failing silently.

### Privacy

- No personal data goes on-chain. Parties are referenced by `HMAC-SHA256(PARTY_REF_PEPPER, partyId)`; documents only by
  their fingerprint.
- Identity numbers (NID, birth registration, passport) are sensitive. Full numbers, e-TIN and contact details are
  shown only to administrators, registrars and conveyancers; agents and auditors see the last four characters, in
  every view including the title search report. Only those three roles may search by identity number.
- Duplicate identities are found through `id_number_index`, an HMAC of the type and number under the party-reference
  pepper, so the uniqueness check does not need an index over the numbers themselves.
- An administrator can erase a party's names, guardian, identity number, e-TIN and contact details once they no longer
  own a parcel or take part in a pending transfer. History and hashes stay valid.
- Free-text notes never enter the permanent audit log.
- Rejected sign-ins are logged with the request id and client address, not the e-mail address entered.

### Smart contract

- OpenZeppelin `AccessControl` and `Pausable`. The contract holds no funds, has no payable functions and makes no
  external calls.
- The approval threshold is bounded (1 to 5) so a typo cannot freeze transfers.
- Custom errors, unit tests for every rule and revert, fuzz tests, and invariant tests over random call sequences.

### Keys and secrets

- `.env` is git-ignored. `.env.example` holds only local development values. Its private keys are Anvil's published
  test keys, which must never be used on a real network.
- In development, `SignerRegistry` reads signing keys from environment variables. Production must replace it with a KMS
  or HSM-backed provider so keys never enter the API's memory.

## Known limitations

These are deliberate gaps for a first release, listed so they can be planned:

- **Session revocation.** Sessions are stateless. Deactivating a user ends their access at once, but there is no
  "sign out everywhere" for an active user whose cookie was stolen; keep `JWT_TTL_SECONDS` short.
- **Multi-factor authentication** is not implemented.
- **Content Security Policy.** The web app sets no CSP yet. Add a nonce-based policy before exposing it to the internet.
- **Rate limits are per instance** (in memory). Use a shared store such as Redis when running more than one API
  instance.
- **Contract administration** is a single `DEFAULT_ADMIN_ROLE` account. In production, give that role to a multisig
  behind a timelock.
- **No independent audit.** The contract has not been audited by a third party.
- **Identity numbers at rest.** They are stored in plain text in PostgreSQL so authorised staff can read them. In
  production, encrypt the database volume and backups, and consider column-level encryption with keys in a KMS.
- **Land records are not on the ledger.** Tax receipts and encumbrances are protected by the audit log and its
  ledger checkpoints, and their supporting files are anchored, but the records themselves are not individually
  anchored the way parcels, documents and transfers are.
