import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Bangladesh land records. Parcels become plots identified as Bangladeshi records identify them (district,
 * upazila, mouza JL number, survey, dag) with the khatian and an area in decimals; parties gain Bangla names,
 * father's or husband's name and identity numbers; transfers record their instrument (deed, decree,
 * succession); and three new records sit beside each parcel: mutation (namjari) cases, land development tax
 * receipts and encumbrances.
 *
 * Parcels identified the old way cannot be converted (their ledger ids derive from the old identity), so
 * this migration requires an empty parcels table. Version 0.1 only ever held demonstration data: reset the
 * local stack as the README describes, then migrate again.
 */
export class BangladeshLandRecords1766000000000 implements MigrationInterface {
  name = 'BangladeshLandRecords1766000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await requireNoParcels(queryRunner);
    const statements = [
      // Parcels: Bangladeshi plot identity and particulars.
      `CREATE TYPE survey_type AS ENUM ('CS', 'SA', 'PS', 'RS', 'DIARA', 'BS', 'CITY', 'BDS')`,
      `ALTER TABLE parcels DROP CONSTRAINT parcels_title_unique`,
      `ALTER TABLE parcels DROP COLUMN jurisdiction, DROP COLUMN title_number, DROP COLUMN area_sq_m`,
      `ALTER TABLE parcels
        ADD COLUMN district_code char(5) NOT NULL
          CONSTRAINT parcels_district_code_format CHECK (district_code ~ '^BD-(0[1-9]|[1-5][0-9]|6[0-4])$'),
        ADD COLUMN upazila text NOT NULL,
        ADD COLUMN mouza text NOT NULL,
        ADD COLUMN jl_number integer NOT NULL CONSTRAINT parcels_jl_number_range CHECK (jl_number BETWEEN 1 AND 9999),
        ADD COLUMN survey_type survey_type NOT NULL,
        ADD COLUMN dag_number varchar(32) NOT NULL,
        ADD COLUMN khatian_number varchar(32) NOT NULL,
        ADD COLUMN plot_key text NOT NULL CONSTRAINT parcels_plot_key_unique UNIQUE,
        ADD COLUMN area_decimals numeric(14, 4) NOT NULL CONSTRAINT parcels_area_positive CHECK (area_decimals > 0),
        ADD COLUMN land_class text`,
      `CREATE INDEX parcels_location_idx ON parcels (district_code, upazila, jl_number)`,

      // Parties: how Bangladeshi deeds identify people and organisations.
      `CREATE TYPE guardian_relation AS ENUM ('FATHER', 'MOTHER', 'HUSBAND')`,
      `CREATE TYPE party_id_type AS ENUM ('NID', 'BIRTH_REGISTRATION', 'PASSPORT', 'COMPANY_REGISTRATION', 'OTHER')`,
      `ALTER TABLE parties
        ADD COLUMN name_bn text,
        ADD COLUMN guardian_name text,
        ADD COLUMN guardian_relation guardian_relation,
        ADD COLUMN id_type party_id_type,
        ADD COLUMN id_number text,
        ADD COLUMN id_number_index char(64) CONSTRAINT parties_id_number_index_key UNIQUE,
        ADD COLUMN tin char(12) CONSTRAINT parties_tin_format CHECK (tin ~ '^[0-9]{12}$'),
        ADD COLUMN phone varchar(16) CONSTRAINT parties_phone_format CHECK (phone ~ '^\\+8801[3-9][0-9]{8}$'),
        ADD COLUMN postal_address text,
        ADD CONSTRAINT parties_guardian_complete CHECK ((guardian_name IS NULL) = (guardian_relation IS NULL)),
        ADD CONSTRAINT parties_id_complete CHECK ((id_type IS NULL) = (id_number IS NULL)),
        ADD CONSTRAINT parties_id_indexed CHECK ((id_number IS NULL) = (id_number_index IS NULL))`,

      // Transfers: the instrument behind each one.
      `CREATE TYPE instrument_type AS ENUM ('SALE', 'GIFT', 'HEBA_BIL_EWAZ', 'EXCHANGE', 'PARTITION',
        'INHERITANCE', 'COURT_DECREE', 'GOVERNMENT_SETTLEMENT', 'AUCTION', 'WAQF', 'OTHER')`,
      `ALTER TABLE transfers
        ADD COLUMN instrument_type instrument_type NOT NULL,
        ADD COLUMN instrument_number varchar(40),
        ADD COLUMN instrument_year smallint
          CONSTRAINT transfers_instrument_year_range CHECK (instrument_year BETWEEN 1800 AND 2200),
        ADD COLUMN issuing_office text,
        ADD CONSTRAINT transfers_instrument_reference_complete
          CHECK ((instrument_number IS NULL) = (instrument_year IS NULL)
            AND (instrument_number IS NULL) = (issuing_office IS NULL))`,

      // Documents: the records Bangladeshi due diligence relies on.
      ...[
        'KHATIAN',
        'MUTATION_ORDER',
        'DCR',
        'LAND_TAX_RECEIPT',
        'MOUZA_MAP',
        'SUCCESSION_CERTIFICATE',
        'POWER_OF_ATTORNEY',
      ].map((value) => `ALTER TYPE document_type ADD VALUE '${value}'`),

      // Mutation (namjari) cases.
      `CREATE TYPE mutation_status AS ENUM ('APPLIED', 'APPROVED', 'REJECTED')`,
      `CREATE TABLE mutations (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        parcel_id uuid NOT NULL REFERENCES parcels (id),
        party_id uuid NOT NULL REFERENCES parties (id),
        transfer_id uuid REFERENCES transfers (id),
        case_number varchar(64) NOT NULL,
        office text NOT NULL,
        applied_on date NOT NULL,
        status mutation_status NOT NULL DEFAULT 'APPLIED',
        decided_on date,
        new_khatian_number varchar(32),
        dcr_number varchar(64),
        decision_note text,
        decided_tx_hash char(66),
        recorded_by uuid NOT NULL REFERENCES users (id),
        decided_by uuid REFERENCES users (id),
        version integer NOT NULL DEFAULT 1,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT mutations_decision_complete
          CHECK ((status = 'APPLIED') = (decided_on IS NULL) AND (status = 'APPLIED') = (decided_by IS NULL)),
        CONSTRAINT mutations_approval_has_khatian CHECK (status <> 'APPROVED' OR new_khatian_number IS NOT NULL),
        CONSTRAINT mutations_tx_only_when_approved CHECK (decided_tx_hash IS NULL OR status = 'APPROVED'),
        CONSTRAINT mutations_decided_after_applied CHECK (decided_on IS NULL OR decided_on >= applied_on)
      )`,
      `CREATE INDEX mutations_parcel_idx ON mutations (parcel_id, applied_on)`,
      // One open case per parcel, as at the land office.
      `CREATE UNIQUE INDEX mutations_one_open_per_parcel ON mutations (parcel_id) WHERE status = 'APPLIED'`,

      // Land development tax receipts (dakhila) and exemptions, one valid record per fiscal year.
      `CREATE TABLE land_tax_payments (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        parcel_id uuid NOT NULL REFERENCES parcels (id),
        fiscal_year smallint NOT NULL CONSTRAINT land_tax_fiscal_year_range CHECK (fiscal_year BETWEEN 1972 AND 2200),
        amount numeric(14, 2) NOT NULL CONSTRAINT land_tax_amount_not_negative CHECK (amount >= 0),
        exempt boolean NOT NULL DEFAULT false,
        receipt_number varchar(64),
        paid_on date NOT NULL,
        document_id uuid REFERENCES documents (id),
        recorded_by uuid NOT NULL REFERENCES users (id),
        voided_at timestamptz,
        voided_by uuid REFERENCES users (id),
        void_reason text,
        created_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT land_tax_receipt_unless_exempt CHECK (exempt OR receipt_number IS NOT NULL),
        CONSTRAINT land_tax_exempt_pays_nothing CHECK (NOT exempt OR amount = 0),
        CONSTRAINT land_tax_void_complete
          CHECK ((voided_at IS NULL) = (voided_by IS NULL) AND (voided_at IS NULL) = (void_reason IS NULL))
      )`,
      `CREATE INDEX land_tax_payments_parcel_idx ON land_tax_payments (parcel_id, fiscal_year)`,
      `CREATE UNIQUE INDEX land_tax_one_valid_per_year ON land_tax_payments (parcel_id, fiscal_year)
        WHERE voided_at IS NULL`,

      // Encumbrances: mortgages, injunctions, attachments, pending suits, acquisition notices.
      `CREATE TYPE encumbrance_kind AS ENUM ('MORTGAGE', 'COURT_INJUNCTION', 'ATTACHMENT', 'LIS_PENDENS',
        'ACQUISITION', 'GOVERNMENT_CLAIM', 'LEASE', 'PRE_EMPTION', 'OTHER')`,
      `CREATE TABLE encumbrances (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        parcel_id uuid NOT NULL REFERENCES parcels (id),
        kind encumbrance_kind NOT NULL,
        blocks_transfer boolean NOT NULL,
        reference varchar(100) NOT NULL,
        authority text NOT NULL,
        details text,
        effective_from date NOT NULL,
        document_id uuid REFERENCES documents (id),
        recorded_by uuid NOT NULL REFERENCES users (id),
        released_on date,
        release_reference varchar(100),
        release_document_id uuid REFERENCES documents (id),
        released_by uuid REFERENCES users (id),
        released_at timestamptz,
        version integer NOT NULL DEFAULT 1,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT encumbrances_release_complete
          CHECK ((released_at IS NULL) = (released_on IS NULL) AND (released_at IS NULL) = (released_by IS NULL)),
        CONSTRAINT encumbrances_release_after_start CHECK (released_on IS NULL OR released_on >= effective_from)
      )`,
      `CREATE INDEX encumbrances_parcel_idx ON encumbrances (parcel_id, effective_from)`,
      `CREATE INDEX encumbrances_active_idx ON encumbrances (parcel_id) WHERE released_at IS NULL`,
    ];
    for (const statement of statements) await queryRunner.query(statement);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await requireNoParcels(queryRunner);
    const statements = [
      'DROP TABLE encumbrances',
      'DROP TYPE encumbrance_kind',
      'DROP TABLE land_tax_payments',
      'DROP TABLE mutations',
      'DROP TYPE mutation_status',

      // Postgres cannot drop enum values: rebuild document_type with the original ones.
      'ALTER TYPE document_type RENAME TO document_type_bd',
      `CREATE TYPE document_type AS ENUM ('DEED', 'SURVEY', 'MORTGAGE', 'DISCHARGE', 'COURT_ORDER', 'OTHER')`,
      'ALTER TABLE documents ALTER COLUMN doc_type TYPE document_type USING doc_type::text::document_type',
      'DROP TYPE document_type_bd',

      `ALTER TABLE transfers
        DROP CONSTRAINT transfers_instrument_reference_complete,
        DROP COLUMN issuing_office,
        DROP COLUMN instrument_year,
        DROP COLUMN instrument_number,
        DROP COLUMN instrument_type`,
      'DROP TYPE instrument_type',

      `ALTER TABLE parties
        DROP CONSTRAINT parties_id_indexed,
        DROP CONSTRAINT parties_id_complete,
        DROP CONSTRAINT parties_guardian_complete,
        DROP COLUMN postal_address,
        DROP COLUMN phone,
        DROP COLUMN tin,
        DROP COLUMN id_number_index,
        DROP COLUMN id_number,
        DROP COLUMN id_type,
        DROP COLUMN guardian_relation,
        DROP COLUMN guardian_name,
        DROP COLUMN name_bn`,
      'DROP TYPE party_id_type',
      'DROP TYPE guardian_relation',

      'DROP INDEX parcels_location_idx',
      `ALTER TABLE parcels
        DROP COLUMN land_class,
        DROP COLUMN area_decimals,
        DROP COLUMN plot_key,
        DROP COLUMN khatian_number,
        DROP COLUMN dag_number,
        DROP COLUMN survey_type,
        DROP COLUMN jl_number,
        DROP COLUMN mouza,
        DROP COLUMN upazila,
        DROP COLUMN district_code`,
      'DROP TYPE survey_type',
      `ALTER TABLE parcels
        ADD COLUMN jurisdiction varchar(16) NOT NULL,
        ADD COLUMN title_number varchar(64) NOT NULL,
        ADD COLUMN area_sq_m numeric(14, 2) NOT NULL CHECK (area_sq_m > 0),
        ADD CONSTRAINT parcels_title_unique UNIQUE (jurisdiction, title_number)`,
    ];
    for (const statement of statements) await queryRunner.query(statement);
  }
}

async function requireNoParcels(queryRunner: QueryRunner): Promise<void> {
  const rows = (await queryRunner.query('SELECT count(*) AS count FROM parcels')) as { count: string }[];
  if (Number(rows[0]?.count ?? 0) > 0) {
    throw new Error(
      'This migration changes how parcels are identified and needs an empty parcels table. Version 0.1 ' +
        'held demonstration data only: reset the database and the chain together (README, "Starting over"), ' +
        'then run the migrations again.',
    );
  }
}
