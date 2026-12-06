import { LEGAL_NOTICE } from '@landreg/contracts';
import {
  Injectable,
  InternalServerErrorException,
  Logger,
  UnsupportedMediaTypeException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { hexToString } from 'viem';
import { DataSource, Repository } from 'typeorm';
import { asBytes32, asciiToBytes32, digestToBytes32, sha256Hex } from '../../common/crypto';
import { conflict, notFound } from '../../common/http-errors';
import { persistAfterLedger, requireSigner } from '../../common/ledger-write';
import { actorOf, type RequestContext } from '../../common/request-context';
import { AuditService } from '../audit/audit.service';
import { ChainService } from '../chain/chain.service';
import { Parcel } from '../parcels/parcel.entity';
import { DocumentStore } from '../storage/document-store';
import type { UploadDocumentDto } from './documents.dto';
import { type DocumentVerificationView, type DocumentView, toDocumentView } from './documents.views';
import { RegistryDocument } from './registry-document.entity';
import { cleanFileName, detectFileType } from './uploads';

/** The parts of an uploaded file the service needs; independent of the upload library. */
export interface UploadedFileData {
  buffer: Buffer;
  originalname: string;
  size: number;
}

@Injectable()
export class DocumentsService {
  private readonly logger = new Logger(DocumentsService.name);

  constructor(
    @InjectRepository(RegistryDocument) private readonly documents: Repository<RegistryDocument>,
    @InjectRepository(Parcel) private readonly parcels: Repository<Parcel>,
    private readonly dataSource: DataSource,
    private readonly chain: ChainService,
    private readonly store: DocumentStore,
    private readonly audit: AuditService,
  ) {}

  /** Stores the file, then anchors its fingerprint to the parcel on the ledger. */
  async upload(
    parcelId: string,
    file: UploadedFileData,
    dto: UploadDocumentDto,
    context: RequestContext,
  ): Promise<DocumentView> {
    const signer = requireSigner(context.user);
    const parcel = await this.parcels.findOneBy({ id: parcelId });
    if (!parcel) throw notFound('The parcel');

    const mimeType = detectFileType(file.buffer);
    if (!mimeType) {
      throw new UnsupportedMediaTypeException({
        code: 'UNSUPPORTED_FILE_TYPE',
        message: 'Upload a PDF, PNG, JPEG or TIFF file.',
      });
    }
    const sha256 = sha256Hex(file.buffer);
    const existing = await this.documents.findOneBy({ sha256 });
    if (existing) {
      throw conflict(
        'DOCUMENT_ALREADY_RECORDED',
        existing.parcelId === parcelId
          ? 'This exact file is already recorded for this parcel.'
          : 'This exact file is already recorded for another parcel.',
      );
    }

    // Stored before anchoring: an anchored fingerprint must always have its file. Content addressing
    // makes this idempotent, and an unanchored file left by a failed ledger write is harmless.
    const storageKey = await this.store.put(sha256, file.buffer);
    const receipt = await this.chain.anchorDocument(
      signer.ref,
      asBytes32(parcel.onchainId),
      digestToBytes32(sha256),
      asciiToBytes32(dto.docType),
    );
    const document = await persistAfterLedger(this.logger, receipt.txHash, () =>
      this.dataSource.transaction(async (manager) => {
        const created = await manager.save(
          manager.create(RegistryDocument, {
            parcelId,
            docType: dto.docType,
            fileName: cleanFileName(file.originalname),
            mimeType,
            sizeBytes: file.size,
            sha256,
            description: dto.description || null,
            storageKey,
            anchoredTxHash: receipt.txHash,
            anchoredBlock: receipt.blockNumber,
            anchoredAt: receipt.timestamp,
            uploadedById: context.user.id,
          }),
        );
        await this.audit.record(
          manager,
          {
            action: 'DOCUMENT_ANCHORED',
            entityType: 'DOCUMENT',
            entityId: created.id,
            details: { parcelId, docType: dto.docType, sha256, txHash: receipt.txHash },
          },
          actorOf(context),
        );
        return created;
      }),
    );
    return toDocumentView(document);
  }

  async listForParcel(parcelId: string): Promise<DocumentView[]> {
    if (!(await this.parcels.existsBy({ id: parcelId }))) throw notFound('The parcel');
    const documents = await this.documents.find({ where: { parcelId }, order: { createdAt: 'DESC' } });
    return documents.map(toDocumentView);
  }

  async get(id: string): Promise<DocumentView> {
    return toDocumentView(await this.findOrFail(id));
  }

  /** The stored file, checked against its fingerprint before it is handed out. */
  async readContent(id: string): Promise<{ document: RegistryDocument; data: Buffer }> {
    const document = await this.findOrFail(id);
    const data = await this.store.read(document.storageKey);
    if (sha256Hex(data) !== document.sha256) {
      this.logger.error(
        `Stored file for document ${id} no longer matches its fingerprint ${document.sha256}`,
      );
      throw new InternalServerErrorException({
        code: 'STORED_FILE_ALTERED',
        message:
          'The stored copy of this document no longer matches its fingerprint. An operator has been alerted.',
      });
    }
    return { document, data };
  }

  /**
   * Public check of a fingerprint. The caller hashes the file themselves, so the document never leaves
   * their machine. Answers from the ledger first; the registry record only adds context.
   */
  async verify(sha256: string): Promise<DocumentVerificationView> {
    const digest = sha256.toLowerCase();
    const [ledger, document] = await Promise.all([
      this.chain.getDocument(digestToBytes32(digest)),
      this.documents.findOneBy({ sha256: digest }),
    ]);
    const anchored = Number(ledger.recordedAt) > 0;
    const parcel = document ? await this.parcels.findOneBy({ id: document.parcelId }) : null;
    return {
      sha256: digest,
      anchored,
      checkedAt: new Date(),
      ledger: anchored
        ? {
            docType: hexToString(ledger.docType, { size: 32 }),
            parcelOnchainId: ledger.parcelId,
            recordedBy: ledger.recordedBy,
            recordedAt: new Date(Number(ledger.recordedAt) * 1000),
          }
        : null,
      registry:
        document && parcel
          ? {
              docType: document.docType,
              anchoredAt: document.anchoredAt,
              anchoredTxHash: document.anchoredTxHash,
              anchoredBlock: document.anchoredBlock,
              parcel: {
                districtCode: parcel.districtCode,
                upazila: parcel.upazila,
                mouza: parcel.mouza,
                jlNumber: parcel.jlNumber,
                surveyType: parcel.surveyType,
                dagNumber: parcel.dagNumber,
              },
            }
          : null,
      legalNotice: LEGAL_NOTICE,
    };
  }

  private async findOrFail(id: string): Promise<RegistryDocument> {
    const document = await this.documents.findOneBy({ id });
    if (!document) throw notFound('The document');
    return document;
  }
}
