import { Global, Module } from '@nestjs/common';
import { DocumentStore, LocalDocumentStore } from './document-store';

@Global()
@Module({
  providers: [{ provide: DocumentStore, useClass: LocalDocumentStore }],
  exports: [DocumentStore],
})
export class StorageModule {}
