/** Application roles. Each maps to one kind of organisation (see users/role-policy.ts). */
export enum Role {
  /** Platform administrator: manages organisations and users. */
  Admin = 'ADMIN',
  /** Registry office staff: register parcels, approve transfers, anchor audit checkpoints. */
  Registrar = 'REGISTRAR',
  /** Legal firm staff: record parties and documents, initiate transfers. */
  Conveyancer = 'CONVEYANCER',
  /** Real estate company staff: read ownership history and documents for due diligence. */
  Agent = 'AGENT',
  /** Independent auditors: read everything, including the audit log. */
  Auditor = 'AUDITOR',
}

/** Roles whose actions are signed on the ledger and therefore need a signing key. */
export const LEDGER_SIGNING_ROLES: readonly Role[] = [Role.Registrar, Role.Conveyancer];
