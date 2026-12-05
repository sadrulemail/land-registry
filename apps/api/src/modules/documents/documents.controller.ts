import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  StreamableFile,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBody, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { DOCUMENT_TYPES } from '@landreg/contracts';
import { Ctx, Roles } from '../../common/auth/decorators';
import { Role } from '../../common/auth/role';
import { badRequest } from '../../common/http-errors';
import type { RequestContext } from '../../common/request-context';
import { UploadDocumentDto } from './documents.dto';
import { DocumentsService } from './documents.service';
import type { DocumentView } from './documents.views';
import { attachmentDisposition } from './uploads';

@ApiTags('documents')
@Controller()
export class DocumentsController {
  constructor(private readonly documents: DocumentsService) {}

  @Get('parcels/:parcelId/documents')
  list(@Param('parcelId', ParseUUIDPipe) parcelId: string): Promise<DocumentView[]> {
    return this.documents.listForParcel(parcelId);
  }

  /** Stores a document and anchors its SHA-256 fingerprint to the parcel on the ledger. */
  @Post('parcels/:parcelId/documents')
  @Roles(Role.Registrar, Role.Conveyancer)
  @UseInterceptors(FileInterceptor('file'))
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file', 'docType'],
      properties: {
        file: { type: 'string', format: 'binary' },
        docType: { type: 'string', enum: [...DOCUMENT_TYPES] },
        description: { type: 'string', maxLength: 500 },
      },
    },
  })
  upload(
    @Param('parcelId', ParseUUIDPipe) parcelId: string,
    @UploadedFile() file: Express.Multer.File | undefined,
    @Body() dto: UploadDocumentDto,
    @Ctx() context: RequestContext,
  ): Promise<DocumentView> {
    if (!file) throw badRequest('FILE_REQUIRED', 'Attach the document in the "file" field.');
    return this.documents.upload(parcelId, file, dto, context);
  }

  @Get('documents/:id')
  get(@Param('id', ParseUUIDPipe) id: string): Promise<DocumentView> {
    return this.documents.get(id);
  }

  /** Downloads the stored file after re-checking it against its fingerprint. */
  @Get('documents/:id/content')
  async content(@Param('id', ParseUUIDPipe) id: string): Promise<StreamableFile> {
    const { document, data } = await this.documents.readContent(id);
    return new StreamableFile(data, {
      type: document.mimeType,
      length: data.length,
      disposition: attachmentDisposition(document.fileName),
    });
  }
}
