import { DOCUMENT_TYPES, type DocumentType } from '@landreg/contracts';
import { IsIn, IsOptional, IsString, Matches, MaxLength } from 'class-validator';
import { Trim } from '../../common/validation';

/** Form fields sent with the file (multipart/form-data, file field "file"). */
export class UploadDocumentDto {
  @IsIn(DOCUMENT_TYPES)
  docType: DocumentType;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(500)
  description?: string;
}

export class Sha256ParamDto {
  @Matches(/^[0-9a-fA-F]{64}$/, { message: 'sha256 must be 64 hexadecimal characters' })
  sha256: string;
}
