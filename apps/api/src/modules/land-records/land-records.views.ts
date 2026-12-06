import type { DocumentView } from '../documents/documents.views';
import type { IntegrityCheckView, ParcelDetailView } from '../parcels/parcels.views';
import { type PartySummaryView, type PartyView, toPartySummary } from '../parties/parties.views';
import type { InstrumentType } from '../transfers/transfer.entity';
import type { Encumbrance } from './encumbrance.entity';
import {
  type DueDiligenceVerdict,
  type EncumbranceKind,
  type Finding,
  fiscalYearLabel,
  type LandTaxStatus,
  type MutationStatus,
} from './land-record-status';
import type { LandTaxPayment } from './land-tax-payment.entity';
import type { Mutation } from './mutation.entity';

export class MutationView {
  id: string;
  parcelId: string;
  party: PartySummaryView;
  transferId: string | null;
  caseNumber: string;
  office: string;
  appliedOn: string;
  status: MutationStatus;
  decidedOn: string | null;
  newKhatianNumber: string | null;
  dcrNumber: string | null;
  decisionNote: string | null;
  /** Ledger transaction that re-anchored the parcel with the new khatian. */
  decidedTxHash: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export class LandTaxPaymentView {
  id: string;
  fiscalYear: number;
  /** "2025-26". */
  fiscalYearLabel: string;
  amount: number;
  exempt: boolean;
  receiptNumber: string | null;
  paidOn: string;
  documentId: string | null;
  voided: boolean;
  voidedAt: Date | null;
  voidReason: string | null;
  createdAt: Date;
}

export class LandTaxView {
  status: LandTaxStatus;
  /** Newest fiscal year first, voided records included. */
  payments: LandTaxPaymentView[];
}

export class EncumbranceView {
  id: string;
  kind: EncumbranceKind;
  blocksTransfer: boolean;
  active: boolean;
  reference: string;
  authority: string;
  details: string | null;
  effectiveFrom: string;
  documentId: string | null;
  releasedOn: string | null;
  releaseReference: string | null;
  releaseDocumentId: string | null;
  releasedAt: Date | null;
  createdAt: Date;
}

/** One link in the chain of title (the "baya dolil" chain), oldest first. */
export class ChainOfTitleEntryView {
  party: PartySummaryView;
  source: 'REGISTRATION' | 'TRANSFER';
  effectiveFrom: string;
  effectiveTo: string | null;
  transfer: {
    id: string;
    instrumentType: InstrumentType;
    instrumentNumber: string | null;
    instrumentYear: number | null;
    issuingOffice: string | null;
    consideration: number | null;
    currency: string | null;
  } | null;
}

export class ReportIntegrityView {
  ok: boolean;
  blockNumber: number;
  failedChecks: IntegrityCheckView[];
  documentsChecked: number;
  documentsFailed: number;
}

/** A due-diligence (title search) report: everything a buyer's lawyer checks, in one place. */
export class DueDiligenceReportView {
  generatedAt: Date;
  verdict: DueDiligenceVerdict;
  findings: Finding[];
  parcel: ParcelDetailView;
  owner: PartyView;
  chainOfTitle: ChainOfTitleEntryView[];
  mutations: MutationView[];
  landTax: LandTaxView;
  encumbrances: EncumbranceView[];
  documents: DocumentView[];
  integrity: ReportIntegrityView;
  legalNotice: string;
}

export function toMutationView(mutation: Mutation): MutationView {
  return {
    id: mutation.id,
    parcelId: mutation.parcelId,
    party: toPartySummary(mutation.party),
    transferId: mutation.transferId,
    caseNumber: mutation.caseNumber,
    office: mutation.office,
    appliedOn: mutation.appliedOn,
    status: mutation.status,
    decidedOn: mutation.decidedOn,
    newKhatianNumber: mutation.newKhatianNumber,
    dcrNumber: mutation.dcrNumber,
    decisionNote: mutation.decisionNote,
    decidedTxHash: mutation.decidedTxHash,
    createdAt: mutation.createdAt,
    updatedAt: mutation.updatedAt,
  };
}

export function toLandTaxPaymentView(payment: LandTaxPayment): LandTaxPaymentView {
  return {
    id: payment.id,
    fiscalYear: payment.fiscalYear,
    fiscalYearLabel: fiscalYearLabel(payment.fiscalYear),
    amount: payment.amount,
    exempt: payment.exempt,
    receiptNumber: payment.receiptNumber,
    paidOn: payment.paidOn,
    documentId: payment.documentId,
    voided: payment.voidedAt !== null,
    voidedAt: payment.voidedAt,
    voidReason: payment.voidReason,
    createdAt: payment.createdAt,
  };
}

export function toEncumbranceView(encumbrance: Encumbrance): EncumbranceView {
  return {
    id: encumbrance.id,
    kind: encumbrance.kind,
    blocksTransfer: encumbrance.blocksTransfer,
    active: encumbrance.releasedAt === null,
    reference: encumbrance.reference,
    authority: encumbrance.authority,
    details: encumbrance.details,
    effectiveFrom: encumbrance.effectiveFrom,
    documentId: encumbrance.documentId,
    releasedOn: encumbrance.releasedOn,
    releaseReference: encumbrance.releaseReference,
    releaseDocumentId: encumbrance.releaseDocumentId,
    releasedAt: encumbrance.releasedAt,
    createdAt: encumbrance.createdAt,
  };
}
