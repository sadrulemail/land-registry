import { getDeployment, landRegistryAbi } from '@landreg/contracts';
import { Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  type Address,
  type Chain,
  createPublicClient,
  createWalletClient,
  defineChain,
  type Hex,
  http,
  keccak256,
  parseEventLogs,
  type PublicClient,
  stringToHex,
  type TransactionReceipt,
  type Transport,
  type WalletClient,
} from 'viem';
import type { PrivateKeyAccount } from 'viem/accounts';
import { LedgerRevertError, LedgerUnavailableError } from '../../common/errors';
import { KeyedMutex } from '../../common/keyed-mutex';
import type { Env } from '../../config/env';
import { toLedgerError } from './ledger-errors';
import { SignerRegistry } from './signer-registry';

/** Where and when a transaction landed. */
export interface LedgerReceipt {
  txHash: Hex;
  blockNumber: number;
  timestamp: Date;
}

/** Ledger roles the application assigns to signing accounts. */
export type LedgerRole = 'REGISTRAR' | 'CONVEYANCER';

type Wallet = WalletClient<Transport, Chain, PrivateKeyAccount>;

/**
 * The only component that talks to the LandRegistry contract. Writes are signed with the acting user's
 * key, serialised per account (no nonce races) and awaited until mined; contract reverts become
 * LedgerRevertError with a readable message.
 */
@Injectable()
export class ChainService implements OnModuleInit {
  private readonly logger = new Logger(ChainService.name);
  private readonly mutex = new KeyedMutex();
  private readonly wallets = new Map<Address, Wallet>();
  private chain: Chain;
  private transport: Transport;
  private publicClient: PublicClient<Transport, Chain>;
  private address: Address;

  constructor(
    private readonly config: ConfigService<Env, true>,
    private readonly signers: SignerRegistry,
  ) {}

  onModuleInit(): void {
    const chainId = this.config.get('CHAIN_ID', { infer: true });
    const rpcUrl = this.config.get('RPC_URL', { infer: true });
    this.chain = defineChain({
      id: chainId,
      name: `Chain ${chainId}`,
      nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 },
      rpcUrls: { default: { http: [rpcUrl] } },
    });
    this.transport = http(rpcUrl, { retryCount: 2, timeout: 15_000 });
    this.publicClient = createPublicClient({ chain: this.chain, transport: this.transport });
    this.address = getDeployment(chainId).landRegistry;
    this.logger.log(`LandRegistry ${this.address} on chain ${chainId}`);
  }

  get contractAddress(): Address {
    return this.address;
  }

  get chainId(): number {
    return this.chain.id;
  }

  // -- writes -------------------------------------------------------------------------------------------

  registerParcel(signerRef: string, parcelId: Hex, ownerRef: Hex, metadataHash: Hex): Promise<LedgerReceipt> {
    return this.write(signerRef, (wallet) =>
      wallet.writeContract({
        address: this.address,
        abi: landRegistryAbi,
        functionName: 'registerParcel',
        args: [parcelId, ownerRef, metadataHash],
      }),
    );
  }

  updateParcelMetadata(signerRef: string, parcelId: Hex, metadataHash: Hex): Promise<LedgerReceipt> {
    return this.write(signerRef, (wallet) =>
      wallet.writeContract({
        address: this.address,
        abi: landRegistryAbi,
        functionName: 'updateParcelMetadata',
        args: [parcelId, metadataHash],
      }),
    );
  }

  anchorDocument(signerRef: string, parcelId: Hex, docHash: Hex, docType: Hex): Promise<LedgerReceipt> {
    return this.write(signerRef, (wallet) =>
      wallet.writeContract({
        address: this.address,
        abi: landRegistryAbi,
        functionName: 'anchorDocument',
        args: [parcelId, docHash, docType],
      }),
    );
  }

  async initiateTransfer(
    signerRef: string,
    parcelId: Hex,
    toRef: Hex,
    deedHash: Hex,
  ): Promise<LedgerReceipt & { transferId: number }> {
    const { ledger, receipt } = await this.send(signerRef, (wallet) =>
      wallet.writeContract({
        address: this.address,
        abi: landRegistryAbi,
        functionName: 'initiateTransfer',
        args: [parcelId, toRef, deedHash],
      }),
    );
    const [event] = parseEventLogs({
      abi: landRegistryAbi,
      eventName: 'TransferInitiated',
      logs: receipt.logs,
    });
    if (!event) throw new LedgerUnavailableError(`No TransferInitiated event in ${ledger.txHash}.`);
    return { ...ledger, transferId: Number(event.args.transferId) };
  }

  /** Approves a transfer; `completed` is true when this approval reached the threshold and moved title. */
  async approveTransfer(
    signerRef: string,
    transferId: number,
  ): Promise<LedgerReceipt & { approvals: number; completed: boolean }> {
    const { ledger, receipt } = await this.send(signerRef, (wallet) =>
      wallet.writeContract({
        address: this.address,
        abi: landRegistryAbi,
        functionName: 'approveTransfer',
        args: [BigInt(transferId)],
      }),
    );
    const [approved] = parseEventLogs({
      abi: landRegistryAbi,
      eventName: 'TransferApproved',
      logs: receipt.logs,
    });
    const completed = parseEventLogs({
      abi: landRegistryAbi,
      eventName: 'TransferCompleted',
      logs: receipt.logs,
    });
    return { ...ledger, approvals: approved ? approved.args.approvals : 0, completed: completed.length > 0 };
  }

  /** Completes a transfer that already has enough approvals (after the threshold was lowered). */
  finalizeTransfer(signerRef: string, transferId: number): Promise<LedgerReceipt> {
    return this.write(signerRef, (wallet) =>
      wallet.writeContract({
        address: this.address,
        abi: landRegistryAbi,
        functionName: 'finalizeTransfer',
        args: [BigInt(transferId)],
      }),
    );
  }

  cancelTransfer(signerRef: string, transferId: number, reasonCode: Hex): Promise<LedgerReceipt> {
    return this.write(signerRef, (wallet) =>
      wallet.writeContract({
        address: this.address,
        abi: landRegistryAbi,
        functionName: 'cancelTransfer',
        args: [BigInt(transferId), reasonCode],
      }),
    );
  }

  recordAuditCheckpoint(signerRef: string, headHash: Hex, entryCount: number): Promise<LedgerReceipt> {
    return this.write(signerRef, (wallet) =>
      wallet.writeContract({
        address: this.address,
        abi: landRegistryAbi,
        functionName: 'recordAuditCheckpoint',
        args: [headHash, BigInt(entryCount)],
      }),
    );
  }

  // -- reads --------------------------------------------------------------------------------------------

  getParcel(parcelId: Hex) {
    return this.read(() =>
      this.publicClient.readContract({
        address: this.address,
        abi: landRegistryAbi,
        functionName: 'getParcel',
        args: [parcelId],
      }),
    );
  }

  getDocument(docHash: Hex) {
    return this.read(() =>
      this.publicClient.readContract({
        address: this.address,
        abi: landRegistryAbi,
        functionName: 'getDocument',
        args: [docHash],
      }),
    );
  }

  getTransfer(transferId: number) {
    return this.read(() =>
      this.publicClient.readContract({
        address: this.address,
        abi: landRegistryAbi,
        functionName: 'getTransfer',
        args: [BigInt(transferId)],
      }),
    );
  }

  /** Whether an account holds a ledger role. Role ids follow the contract: keccak256("<NAME>_ROLE"). */
  hasLedgerRole(role: LedgerRole, account: Address): Promise<boolean> {
    return this.read(() =>
      this.publicClient.readContract({
        address: this.address,
        abi: landRegistryAbi,
        functionName: 'hasRole',
        args: [keccak256(stringToHex(`${role}_ROLE`)), account],
      }),
    );
  }

  async requiredApprovals(): Promise<number> {
    const value = await this.read(() =>
      this.publicClient.readContract({
        address: this.address,
        abi: landRegistryAbi,
        functionName: 'requiredApprovals',
      }),
    );
    return Number(value);
  }

  /** The most recent audit checkpoint on the ledger, or null before the first one. */
  async latestCheckpoint(): Promise<{
    index: number;
    headHash: Hex;
    entryCount: number;
    recordedAt: Date;
  } | null> {
    const count = await this.read(() =>
      this.publicClient.readContract({
        address: this.address,
        abi: landRegistryAbi,
        functionName: 'checkpointCount',
      }),
    );
    if (count === 0n) return null;
    const index = count - 1n;
    const checkpoint = await this.read(() =>
      this.publicClient.readContract({
        address: this.address,
        abi: landRegistryAbi,
        functionName: 'getCheckpoint',
        args: [index],
      }),
    );
    return {
      index: Number(index),
      headHash: checkpoint.headHash,
      entryCount: Number(checkpoint.entryCount),
      recordedAt: new Date(Number(checkpoint.recordedAt) * 1000),
    };
  }

  async blockNumber(): Promise<number> {
    return Number(await this.read(() => this.publicClient.getBlockNumber()));
  }

  // -- plumbing -----------------------------------------------------------------------------------------

  private async write(signerRef: string, submit: (wallet: Wallet) => Promise<Hex>): Promise<LedgerReceipt> {
    return (await this.send(signerRef, submit)).ledger;
  }

  private send(
    signerRef: string,
    submit: (wallet: Wallet) => Promise<Hex>,
  ): Promise<{ ledger: LedgerReceipt; receipt: TransactionReceipt }> {
    const account = this.signers.resolve(signerRef);
    return this.mutex.run(account.address, async () => {
      let hash: Hex;
      try {
        hash = await submit(this.walletFor(account));
      } catch (error) {
        throw toLedgerError(error);
      }
      const receipt = await this.read(() => this.publicClient.waitForTransactionReceipt({ hash }));
      if (receipt.status !== 'success') {
        throw new LedgerRevertError('TransactionReverted', `Transaction ${hash} was reverted.`);
      }
      const block = await this.read(() => this.publicClient.getBlock({ blockNumber: receipt.blockNumber }));
      return {
        receipt,
        ledger: {
          txHash: hash,
          blockNumber: Number(receipt.blockNumber),
          timestamp: new Date(Number(block.timestamp) * 1000),
        },
      };
    });
  }

  private async read<T>(call: () => Promise<T>): Promise<T> {
    try {
      return await call();
    } catch (error) {
      throw toLedgerError(error);
    }
  }

  private walletFor(account: PrivateKeyAccount): Wallet {
    let wallet = this.wallets.get(account.address);
    if (!wallet) {
      wallet = createWalletClient({ account, chain: this.chain, transport: this.transport });
      this.wallets.set(account.address, wallet);
    }
    return wallet;
  }
}
