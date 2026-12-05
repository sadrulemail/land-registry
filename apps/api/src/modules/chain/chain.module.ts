import { Global, Module } from '@nestjs/common';
import { ChainService } from './chain.service';
import { SignerRegistry } from './signer-registry';

@Global()
@Module({
  providers: [ChainService, SignerRegistry],
  exports: [ChainService, SignerRegistry],
})
export class ChainModule {}
