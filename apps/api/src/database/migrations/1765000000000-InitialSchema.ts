import type { MigrationInterface, QueryRunner } from 'typeorm';

export class InitialSchema1765000000000 implements MigrationInterface {
  name = 'InitialSchema1765000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    const statements = [
      `CREATE TYPE organization_kind AS ENUM ('REGISTRY_OFFICE', 'LAW_FIRM', 'REAL_ESTATE', 'AUDIT_FIRM')`,
      `CREATE TYPE user_role AS ENUM ('ADMIN', 'REGISTRAR', 'CONVEYANCER', 'AGENT', 'AUDITOR')`,
      `CREATE TYPE party_kind AS ENUM ('PERSON', 'COMPANY', 'TRUST', 'GOVERNMENT')`,
      `CREATE TYPE land_use AS ENUM ('RESIDENTIAL', 'COMMERCIAL', 'AGRICULTURAL', 'INDUSTRIAL', 'MIXED', 'OTHER')`,
      `CREATE TYPE ownership_source AS ENUM ('REGISTRATION', 'TRANSFER')`,
      `CREATE TYPE document_type AS ENUM ('DEED', 'SURVEY', 'MORTGAGE', 'DISCHARGE', 'COURT_ORDER', 'OTHER')`,
      `CREATE TYPE transfer_status AS ENUM ('PENDING', 'COMPLETED', 'CANCELLED')`,
      `CREATE TYPE cancel_reason AS ENUM ('WITHDRAWN', 'DISPUTED', 'ENTERED_IN_ERROR', 'OTHER')`,

      `CREATE TABLE organizations (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        name text NOT NULL UNIQUE,
        kind organization_kind NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now()
      )`,

      `CREATE TABLE users (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        email text NOT NULL UNIQUE CONSTRAINT users_email_lowercase CHECK (email = lower(email)),
        name text NOT NULL,
        password_hash text NOT NULL,
        role user_role NOT NULL,
        organization_id uuid NOT NULL REFERENCES organizations (id),
        signer_key_ref text,
        signer_address varchar(42) UNIQUE,
        is_active boolean NOT NULL DEFAULT true,
        last_login_at timestamptz,
        created_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT users_signer_pair CHECK ((signer_key_ref IS NULL) = (signer_address IS NULL))
      )`,

      `CREATE TABLE parties (
        id uuid PRIMARY KEY,
        kind party_kind NOT NULL,
        display_name text,
        contact_email text,
        ref char(66) NOT NULL UNIQUE,
        erased_at timestamptz,
        created_by uuid NOT NULL REFERENCES users (id),
        created_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT parties_named_unless_erased CHECK (erased_at IS NOT NULL OR display_name IS NOT NULL)
      )`,

      `CREATE TABLE parcels (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        jurisdiction varchar(16) NOT NULL,
        title_number varchar(64) NOT NULL,
        onchain_id char(66) NOT NULL UNIQUE,
        address text NOT NULL,
        area_sq_m numeric(14, 2) NOT NULL CHECK (area_sq_m > 0),
        land_use land_use NOT NULL,
        current_owner_id uuid NOT NULL REFERENCES parties (id),
        metadata_hash char(66) NOT NULL,
        registered_tx_hash char(66) NOT NULL,
        registered_block bigint NOT NULL,
        registered_by uuid NOT NULL REFERENCES users (id),
        version integer NOT NULL DEFAULT 1,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT parcels_title_unique UNIQUE (jurisdiction, title_number)
      )`,
      `CREATE INDEX parcels_current_owner_idx ON parcels (current_owner_id)`,

      `CREATE TABLE ownership_records (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        parcel_id uuid NOT NULL REFERENCES parcels (id),
        party_id uuid NOT NULL REFERENCES parties (id),
        source ownership_source NOT NULL,
        transfer_id uuid,
        tx_hash char(66) NOT NULL,
        effective_from date NOT NULL,
        effective_to date,
        recorded_at timestamptz NOT NULL,
        superseded_at timestamptz,
        CONSTRAINT ownership_records_dates CHECK (effective_to IS NULL OR effective_to >= effective_from)
      )`,
      `CREATE INDEX ownership_records_parcel_idx ON ownership_records (parcel_id, effective_from)`,
      // A parcel has exactly one current owner at any time.
      `CREATE UNIQUE INDEX ownership_records_one_current ON ownership_records (parcel_id) WHERE superseded_at IS NULL`,

      `CREATE TABLE documents (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        parcel_id uuid NOT NULL REFERENCES parcels (id),
        doc_type document_type NOT NULL,
        file_name text NOT NULL,
        mime_type text NOT NULL,
        size_bytes integer NOT NULL CHECK (size_bytes >= 0),
        sha256 char(64) NOT NULL UNIQUE,
        description text,
        storage_key text NOT NULL,
        anchored_tx_hash char(66) NOT NULL,
        anchored_block bigint NOT NULL,
        anchored_at timestamptz NOT NULL,
        uploaded_by uuid NOT NULL REFERENCES users (id),
        created_at timestamptz NOT NULL DEFAULT now()
      )`,
      `CREATE INDEX documents_parcel_idx ON documents (parcel_id)`,

      `CREATE TABLE transfers (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        parcel_id uuid NOT NULL REFERENCES parcels (id),
        onchain_id bigint NOT NULL UNIQUE,
        from_party_id uuid NOT NULL REFERENCES parties (id),
        to_party_id uuid NOT NULL REFERENCES parties (id),
        deed_document_id uuid NOT NULL REFERENCES documents (id),
        status transfer_status NOT NULL DEFAULT 'PENDING',
        consideration numeric(18, 2) CHECK (consideration IS NULL OR consideration >= 0),
        currency char(3),
        completion_date date NOT NULL,
        approvals_required smallint NOT NULL CHECK (approvals_required BETWEEN 1 AND 5),
        initiated_by uuid NOT NULL REFERENCES users (id),
        initiated_tx_hash char(66) NOT NULL,
        closing_tx_hash char(66),
        cancel_reason cancel_reason,
        cancel_note text,
        closed_at timestamptz,
        version integer NOT NULL DEFAULT 1,
        created_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT transfers_distinct_parties CHECK (from_party_id <> to_party_id),
        CONSTRAINT transfers_amount_has_currency CHECK ((consideration IS NULL) = (currency IS NULL))
      )`,
      `CREATE INDEX transfers_parcel_idx ON transfers (parcel_id)`,
      `CREATE INDEX transfers_status_idx ON transfers (status)`,
      // Mirrors the contract: one pending transfer per parcel.
      `CREATE UNIQUE INDEX transfers_one_pending_per_parcel ON transfers (parcel_id) WHERE status = 'PENDING'`,

      `CREATE TABLE transfer_approvals (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        transfer_id uuid NOT NULL REFERENCES transfers (id),
        approver_id uuid NOT NULL REFERENCES users (id),
        approver_address varchar(42) NOT NULL,
        tx_hash char(66) NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT transfer_approvals_unique UNIQUE (transfer_id, approver_address)
      )`,

      `CREATE TABLE audit_entries (
        seq bigint PRIMARY KEY,
        occurred_at timestamptz NOT NULL,
        actor_user_id uuid,
        actor_email text,
        action varchar(64) NOT NULL,
        entity_type varchar(32) NOT NULL,
        entity_id text NOT NULL,
        details jsonb NOT NULL DEFAULT '{}'::jsonb,
        request_id text,
        ip text,
        prev_hash char(64) NOT NULL,
        hash char(64) NOT NULL UNIQUE
      )`,
      `CREATE INDEX audit_entries_entity_idx ON audit_entries (entity_type, entity_id)`,
      `CREATE FUNCTION audit_entries_append_only() RETURNS trigger LANGUAGE plpgsql AS $$
        BEGIN
          RAISE EXCEPTION 'audit_entries is append-only: % is not allowed', TG_OP;
        END
      $$`,
      `CREATE TRIGGER audit_entries_no_update_delete BEFORE UPDATE OR DELETE ON audit_entries
        FOR EACH ROW EXECUTE FUNCTION audit_entries_append_only()`,
      `CREATE TRIGGER audit_entries_no_truncate BEFORE TRUNCATE ON audit_entries
        FOR EACH STATEMENT EXECUTE FUNCTION audit_entries_append_only()`,

      `CREATE TABLE audit_checkpoints (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        entry_seq bigint NOT NULL REFERENCES audit_entries (seq),
        head_hash char(64) NOT NULL,
        tx_hash char(66) NOT NULL,
        block_number bigint NOT NULL,
        recorded_by uuid NOT NULL REFERENCES users (id),
        created_at timestamptz NOT NULL DEFAULT now()
      )`,
    ];
    for (const statement of statements) await queryRunner.query(statement);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    const statements = [
      'DROP TABLE audit_checkpoints',
      'DROP TRIGGER audit_entries_no_truncate ON audit_entries',
      'DROP TRIGGER audit_entries_no_update_delete ON audit_entries',
      'DROP FUNCTION audit_entries_append_only',
      'DROP TABLE audit_entries',
      'DROP TABLE transfer_approvals',
      'DROP TABLE transfers',
      'DROP TABLE documents',
      'DROP TABLE ownership_records',
      'DROP TABLE parcels',
      'DROP TABLE parties',
      'DROP TABLE users',
      'DROP TABLE organizations',
      'DROP TYPE cancel_reason',
      'DROP TYPE transfer_status',
      'DROP TYPE document_type',
      'DROP TYPE ownership_source',
      'DROP TYPE land_use',
      'DROP TYPE party_kind',
      'DROP TYPE user_role',
      'DROP TYPE organization_kind',
    ];
    for (const statement of statements) await queryRunner.query(statement);
  }
}
