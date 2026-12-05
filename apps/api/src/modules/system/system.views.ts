export class LedgerHealthView {
  status: 'up' | 'down';
  chainId: number;
  contractAddress: string;
  blockNumber: number | null;
}

export class HealthView {
  status: 'ok' | 'degraded';
  database: 'up' | 'down';
  ledger: LedgerHealthView;
  checkedAt: Date;
}

export class MetaView {
  legalNotice: string;
  chainId: number;
  contractAddress: string;
  documentTypes: string[];
}
