import { type PartySummaryView, toPartySummary } from '../parties/parties.views';
import type { SurveyType } from '@landreg/contracts';
import type { CancelReason, InstrumentType, Transfer, TransferStatus } from './transfer.entity';

export class TransferApprovalView {
  approverId: string;
  approverName: string;
  approverAddress: string;
  txHash: string;
  createdAt: Date;
}

export class TransferParcelView {
  id: string;
  districtCode: string;
  upazila: string;
  mouza: string;
  jlNumber: number;
  surveyType: SurveyType;
  dagNumber: string;
  khatianNumber: string;
  plotKey: string;
  address: string;
}

export class TransferDeedView {
  id: string;
  fileName: string;
  sha256: string;
}

export class TransferInitiatorView {
  id: string;
  name: string;
  organizationName: string;
}

export class TransferView {
  id: string;
  /** Transfer id on the ledger. */
  onchainId: number;
  status: TransferStatus;
  parcel: TransferParcelView;
  from: PartySummaryView;
  to: PartySummaryView;
  deed: TransferDeedView;
  instrumentType: InstrumentType;
  instrumentNumber: string | null;
  instrumentYear: number | null;
  issuingOffice: string | null;
  consideration: number | null;
  currency: string | null;
  completionDate: string;
  approvalsRequired: number;
  approvals: TransferApprovalView[];
  initiatedBy: TransferInitiatorView;
  initiatedTxHash: string;
  closingTxHash: string | null;
  cancelReason: CancelReason | null;
  cancelNote: string | null;
  closedAt: Date | null;
  createdAt: Date;
  version: number;
}

/** Expects `parcel`, `deedDocument`, `initiatedBy` and `approvals` to be loaded. */
export function toTransferView(transfer: Transfer): TransferView {
  return {
    id: transfer.id,
    onchainId: transfer.onchainId,
    status: transfer.status,
    parcel: {
      id: transfer.parcel.id,
      districtCode: transfer.parcel.districtCode,
      upazila: transfer.parcel.upazila,
      mouza: transfer.parcel.mouza,
      jlNumber: transfer.parcel.jlNumber,
      surveyType: transfer.parcel.surveyType,
      dagNumber: transfer.parcel.dagNumber,
      khatianNumber: transfer.parcel.khatianNumber,
      plotKey: transfer.parcel.plotKey,
      address: transfer.parcel.address,
    },
    from: toPartySummary(transfer.fromParty),
    to: toPartySummary(transfer.toParty),
    deed: {
      id: transfer.deedDocument.id,
      fileName: transfer.deedDocument.fileName,
      sha256: transfer.deedDocument.sha256,
    },
    instrumentType: transfer.instrumentType,
    instrumentNumber: transfer.instrumentNumber,
    instrumentYear: transfer.instrumentYear,
    issuingOffice: transfer.issuingOffice,
    consideration: transfer.consideration,
    currency: transfer.currency,
    completionDate: transfer.completionDate,
    approvalsRequired: transfer.approvalsRequired,
    approvals: [...transfer.approvals]
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
      .map((approval) => ({
        approverId: approval.approverId,
        approverName: approval.approver.name,
        approverAddress: approval.approverAddress,
        txHash: approval.txHash,
        createdAt: approval.createdAt,
      })),
    initiatedBy: {
      id: transfer.initiatedBy.id,
      name: transfer.initiatedBy.name,
      organizationName: transfer.initiatedBy.organization.name,
    },
    initiatedTxHash: transfer.initiatedTxHash,
    closingTxHash: transfer.closingTxHash,
    cancelReason: transfer.cancelReason,
    cancelNote: transfer.cancelNote,
    closedAt: transfer.closedAt,
    createdAt: transfer.createdAt,
    version: transfer.version,
  };
}
