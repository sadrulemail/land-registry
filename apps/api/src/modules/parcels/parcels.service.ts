import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { hexToString } from 'viem';
import { Brackets, DataSource, IsNull, Repository } from 'typeorm';
import { toAsciiDigits } from '../../common/bangla';
import { asBytes32, digestToBytes32, parcelOnchainId, sha256Hex } from '../../common/crypto';
import { escapeLike, lockRow } from '../../common/db';
import { conflict, notFound, unprocessable } from '../../common/http-errors';
import { persistAfterLedger, requireSigner } from '../../common/ledger-write';
import { type Page, toPage } from '../../common/pagination.dto';
import { actorOf, type RequestContext } from '../../common/request-context';
import { todayIso } from '../../common/validation';
import { AuditService } from '../audit/audit.service';
import { ChainService } from '../chain/chain.service';
import { RegistryDocument } from '../documents/registry-document.entity';
import { loadLandRecordSummary } from '../land-records/land-record-summary';
import { PartiesService } from '../parties/parties.service';
import { DocumentStore } from '../storage/document-store';
import { Transfer, TransferStatus } from '../transfers/transfer.entity';
import { compareDocument, compareParcel } from './integrity';
import { OwnershipRecord, OwnershipSource } from './ownership-record.entity';
import { type ParcelDetails, parcelMetadataHash, plotKey } from './parcel-metadata';
import { Parcel } from './parcel.entity';
import type { ParcelListQueryDto, RegisterParcelDto, UpdateParcelDto } from './parcels.dto';
import {
  type DocumentIntegrityView,
  type IntegrityReportView,
  type OwnershipRecordView,
  type ParcelDetailView,
  type ParcelView,
  toOwnershipRecordView,
  toParcelView,
} from './parcels.views';

@Injectable()
export class ParcelsService {
  private readonly logger = new Logger(ParcelsService.name);

  constructor(
    @InjectRepository(Parcel) private readonly parcels: Repository<Parcel>,
    @InjectRepository(OwnershipRecord) private readonly ownership: Repository<OwnershipRecord>,
    @InjectRepository(RegistryDocument) private readonly documents: Repository<RegistryDocument>,
    @InjectRepository(Transfer) private readonly transfers: Repository<Transfer>,
    private readonly dataSource: DataSource,
    private readonly chain: ChainService,
    private readonly parties: PartiesService,
    private readonly audit: AuditService,
    private readonly store: DocumentStore,
  ) {}

  /** Records a plot and its current owner on the ledger, as the khatian and the deeds show them. */
  async register(dto: RegisterParcelDto, context: RequestContext): Promise<ParcelView> {
    const signer = requireSigner(context.user);
    if (dto.ownedSince > todayIso()) {
      throw unprocessable('DATE_IN_FUTURE', 'The ownership start date cannot be in the future.');
    }
    const details: ParcelDetails = {
      districtCode: dto.districtCode,
      upazila: dto.upazila,
      mouza: dto.mouza,
      jlNumber: dto.jlNumber,
      surveyType: dto.surveyType,
      dagNumber: dto.dagNumber,
      khatianNumber: dto.khatianNumber,
      address: dto.address,
      areaDecimals: dto.areaDecimals,
      landUse: dto.landUse,
      landClass: dto.landClass ?? null,
    };
    const key = plotKey(details);
    if (await this.parcels.existsBy({ plotKey: key })) {
      throw conflict(
        'PARCEL_ALREADY_REGISTERED',
        `Dag ${dto.dagNumber} (${dto.surveyType}) of JL ${dto.jlNumber}, ${dto.upazila} is already registered.`,
      );
    }
    const owner = await this.parties.requireActive(dto.ownerPartyId);
    const onchainId = parcelOnchainId(key);
    const metadataHash = parcelMetadataHash(details);

    const receipt = await this.chain.registerParcel(
      signer.ref,
      onchainId,
      asBytes32(owner.ref),
      metadataHash,
    );
    const parcel = await persistAfterLedger(this.logger, receipt.txHash, () =>
      this.dataSource.transaction(async (manager) => {
        const created = await manager.save(
          manager.create(Parcel, {
            ...details,
            plotKey: key,
            onchainId,
            currentOwnerId: owner.id,
            metadataHash,
            registeredTxHash: receipt.txHash,
            registeredBlock: receipt.blockNumber,
            registeredById: context.user.id,
          }),
        );
        await manager.insert(OwnershipRecord, {
          parcelId: created.id,
          partyId: owner.id,
          source: OwnershipSource.Registration,
          transferId: null,
          txHash: receipt.txHash,
          effectiveFrom: dto.ownedSince,
          effectiveTo: null,
          recordedAt: receipt.timestamp,
          supersededAt: null,
        });
        await this.audit.record(
          manager,
          {
            action: 'PARCEL_REGISTERED',
            entityType: 'PARCEL',
            entityId: created.id,
            details: {
              plotKey: key,
              khatianNumber: dto.khatianNumber,
              ownerPartyId: owner.id,
              ownedSince: dto.ownedSince,
              metadataHash,
              txHash: receipt.txHash,
            },
          },
          actorOf(context),
        );
        return created;
      }),
    );
    return toParcelView({ ...parcel, currentOwner: owner });
  }

  /** Corrects descriptive details and re-anchors their fingerprint. The plot's identity never changes. */
  async update(id: string, dto: UpdateParcelDto, context: RequestContext): Promise<ParcelView> {
    const signer = requireSigner(context.user);
    return this.dataSource.transaction(async (manager) => {
      if (!(await lockRow(manager, 'parcels', id))) throw notFound('The parcel');
      const parcel = await manager.findOneByOrFail(Parcel, { id });
      if (parcel.version !== dto.version) {
        throw conflict('STALE_RECORD', 'Someone else changed this parcel. Reload it and try again.');
      }
      const next = {
        mouza: dto.mouza ?? parcel.mouza,
        khatianNumber: dto.khatianNumber ?? parcel.khatianNumber,
        address: dto.address ?? parcel.address,
        areaDecimals: dto.areaDecimals ?? parcel.areaDecimals,
        landUse: dto.landUse ?? parcel.landUse,
        landClass: dto.landClass === undefined ? parcel.landClass : dto.landClass || null,
      };
      const changed = (Object.keys(next) as (keyof typeof next)[]).filter((key) => next[key] !== parcel[key]);
      if (changed.length === 0) throw unprocessable('NO_CHANGES', 'The details are already as given.');

      const metadataHash = parcelMetadataHash({ ...parcel, ...next });
      const receipt = await this.chain.updateParcelMetadata(
        signer.ref,
        asBytes32(parcel.onchainId),
        metadataHash,
      );
      return persistAfterLedger(this.logger, receipt.txHash, async () => {
        await manager.update(Parcel, { id }, { ...next, metadataHash });
        await this.audit.record(
          manager,
          {
            action: 'PARCEL_DETAILS_UPDATED',
            entityType: 'PARCEL',
            entityId: id,
            details: { changed, metadataHash, txHash: receipt.txHash },
          },
          actorOf(context),
        );
        return toParcelView(await manager.findOneByOrFail(Parcel, { id }));
      });
    });
  }

  async list(query: ParcelListQueryDto): Promise<Page<ParcelView>> {
    const builder = this.parcels
      .createQueryBuilder('parcel')
      .innerJoinAndSelect('parcel.currentOwner', 'owner')
      .orderBy('parcel.districtCode', 'ASC')
      .addOrderBy('parcel.upazila', 'ASC')
      .addOrderBy('parcel.jlNumber', 'ASC')
      .addOrderBy('parcel.dagNumber', 'ASC')
      .skip(query.skip)
      .take(query.pageSize);
    if (query.search) {
      // Numbers are stored with ASCII digits; names and addresses as typed. Match both spellings.
      const patterns = {
        pattern: `%${escapeLike(query.search)}%`,
        asciiPattern: `%${escapeLike(toAsciiDigits(query.search))}%`,
      };
      builder.andWhere(
        new Brackets((where) => {
          where
            .where('parcel.plotKey ILIKE :asciiPattern', patterns)
            .orWhere('parcel.khatianNumber ILIKE :asciiPattern', patterns)
            .orWhere('parcel.mouza ILIKE :pattern', patterns)
            .orWhere('parcel.address ILIKE :pattern', patterns);
        }),
      );
    }
    if (query.districtCode)
      builder.andWhere('parcel.districtCode = :district', { district: query.districtCode });
    if (query.surveyType) builder.andWhere('parcel.surveyType = :survey', { survey: query.surveyType });
    if (query.ownerPartyId) builder.andWhere('parcel.currentOwnerId = :owner', { owner: query.ownerPartyId });
    const [parcels, total] = await builder.getManyAndCount();
    return toPage(parcels.map(toParcelView), total, query);
  }

  async get(id: string): Promise<ParcelDetailView> {
    const parcel = await this.findOrFail(id);
    const [current, pending, documentCount, records] = await Promise.all([
      this.ownership.findOneBy({ parcelId: id, supersededAt: IsNull() }),
      this.transfers.findOneBy({ parcelId: id, status: TransferStatus.Pending }),
      this.documents.countBy({ parcelId: id }),
      loadLandRecordSummary(this.dataSource.manager, id),
    ]);
    return {
      ...toParcelView(parcel),
      ownedSince: current?.effectiveFrom ?? null,
      pendingTransferId: pending?.id ?? null,
      documentCount,
      records,
    };
  }

  /** Every ownership period, oldest first by legal date. */
  async history(id: string): Promise<OwnershipRecordView[]> {
    await this.findOrFail(id);
    const records = await this.ownership.find({
      where: { parcelId: id },
      order: { effectiveFrom: 'ASC', recordedAt: 'ASC' },
    });
    return records.map(toOwnershipRecordView);
  }

  /**
   * Compares the database with the ledger for this parcel and every document anchored to it, and
   * re-hashes each stored file. Reports every check so a reviewer can see exactly what diverged.
   */
  async integrity(id: string): Promise<IntegrityReportView> {
    const parcel = await this.findOrFail(id);
    const onchainId = asBytes32(parcel.onchainId);
    const [ledgerParcel, blockNumber, completedTransfers, pending, documents] = await Promise.all([
      this.chain.getParcel(onchainId),
      this.chain.blockNumber(),
      this.transfers.countBy({ parcelId: id, status: TransferStatus.Completed }),
      this.transfers.findOneBy({ parcelId: id, status: TransferStatus.Pending }),
      this.documents.find({ where: { parcelId: id }, order: { createdAt: 'ASC' } }),
    ]);

    const checks = compareParcel(
      {
        ownerRef: parcel.currentOwner.ref,
        storedMetadataHash: parcel.metadataHash,
        computedMetadataHash: parcelMetadataHash(parcel),
        completedTransfers,
        pendingTransferOnchainId: pending?.onchainId ?? null,
      },
      {
        registeredAt: Number(ledgerParcel.registeredAt),
        ownerRef: ledgerParcel.ownerRef,
        metadataHash: ledgerParcel.metadataHash,
        transferCount: Number(ledgerParcel.transferCount),
        pendingTransferId: Number(ledgerParcel.pendingTransferId),
      },
    );
    const documentReports = await Promise.all(
      documents.map((document) => this.documentIntegrity(parcel, document)),
    );
    return {
      parcelId: id,
      ok: checks.every((item) => item.ok) && documentReports.every((report) => report.ok),
      checkedAt: new Date(),
      blockNumber,
      checks,
      documents: documentReports,
    };
  }

  private async documentIntegrity(
    parcel: Parcel,
    document: RegistryDocument,
  ): Promise<DocumentIntegrityView> {
    const [ledgerDocument, storedContentSha256] = await Promise.all([
      this.chain.getDocument(digestToBytes32(document.sha256)),
      this.store.read(document.storageKey).then(
        (data) => sha256Hex(data),
        () => null,
      ),
    ]);
    const anchored = Number(ledgerDocument.recordedAt) > 0;
    const checks = compareDocument(
      {
        parcelOnchainId: parcel.onchainId,
        docType: document.docType,
        sha256: document.sha256,
        storedContentSha256,
      },
      {
        parcelId: ledgerDocument.parcelId,
        docType: anchored ? hexToString(ledgerDocument.docType, { size: 32 }) : '',
        recordedAt: Number(ledgerDocument.recordedAt),
      },
    );
    return {
      documentId: document.id,
      fileName: document.fileName,
      docType: document.docType,
      ok: checks.every((item) => item.ok),
      checks,
    };
  }

  private async findOrFail(id: string): Promise<Parcel> {
    const parcel = await this.parcels.findOneBy({ id });
    if (!parcel) throw notFound('The parcel');
    return parcel;
  }
}
