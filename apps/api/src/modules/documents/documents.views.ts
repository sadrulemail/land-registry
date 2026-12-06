import type { DocumentType, SurveyType } from '@landreg/contracts';
import type { RegistryDocument } from './registry-document.entity';

export class DocumentView {
  id: string;
  parcelId: string;
  docType: DocumentType;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  /** SHA-256 fingerprint, as anchored on the ledger. */
  sha256: string;
  description: string | null;
  anchoredTxHash: string;
  anchoredBlock: number;
  anchoredAt: Date;
  createdAt: Date;
}

/** What the ledger itself says about a fingerprint. */
export class LedgerDocumentView {
  docType: string;
  parcelOnchainId: string;
  recordedBy: string;
  recordedAt: Date;
}

/** The plot the document belongs to, as land records identify it. No owner details. */
export class VerifiedParcelView {
  districtCode: string;
  upazila: string;
  mouza: string;
  jlNumber: number;
  surveyType: SurveyType;
  dagNumber: string;
}

/** What this registry recorded about the fingerprint. Personal data is never included. */
export class RegistryRecordView {
  docType: DocumentType;
  anchoredAt: Date;
  anchoredTxHash: string;
  anchoredBlock: number;
  parcel: VerifiedParcelView;
}

export class DocumentVerificationView {
  sha256: string;
  /** True when the ledger holds this exact fingerprint. */
  anchored: boolean;
  checkedAt: Date;
  ledger: LedgerDocumentView | null;
  registry: RegistryRecordView | null;
  legalNotice: string;
}

export function toDocumentView(document: RegistryDocument): DocumentView {
  return {
    id: document.id,
    parcelId: document.parcelId,
    docType: document.docType,
    fileName: document.fileName,
    mimeType: document.mimeType,
    sizeBytes: document.sizeBytes,
    sha256: document.sha256,
    description: document.description,
    anchoredTxHash: document.anchoredTxHash,
    anchoredBlock: document.anchoredBlock,
    anchoredAt: document.anchoredAt,
    createdAt: document.createdAt,
  };
}
