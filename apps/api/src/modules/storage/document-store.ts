import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { Injectable, type OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { isSha256Hex, sha256Hex } from '../../common/crypto';
import type { Env } from '../../config/env';

/**
 * Off-chain document storage, addressed by SHA-256. Implementations must refuse content that does not
 * match its fingerprint, so a stored file can never silently differ from what the ledger anchors.
 */
export abstract class DocumentStore {
  /** Stores the bytes and returns their storage key. Idempotent for identical content. */
  abstract put(sha256: string, data: Buffer): Promise<string>;
  abstract read(key: string): Promise<Buffer>;
}

const KEY_PATTERN = /^[0-9a-f]{2}\/[0-9a-f]{64}$/;

/** Local filesystem store for development and single-node installs. Swap for S3/Azure Blob in production. */
@Injectable()
export class LocalDocumentStore extends DocumentStore implements OnModuleInit {
  private readonly root: string;

  constructor(config: ConfigService<Env, true>) {
    super();
    this.root = resolve(config.get('STORAGE_DIR', { infer: true }));
  }

  async onModuleInit(): Promise<void> {
    await mkdir(this.root, { recursive: true });
  }

  async put(sha256: string, data: Buffer): Promise<string> {
    if (!isSha256Hex(sha256) || sha256Hex(data) !== sha256) {
      throw new Error('Document content does not match its fingerprint.');
    }
    const key = `${sha256.slice(0, 2)}/${sha256}`;
    const path = this.pathOf(key);
    await mkdir(dirname(path), { recursive: true });
    try {
      await writeFile(path, data, { flag: 'wx' });
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
    }
    return key;
  }

  read(key: string): Promise<Buffer> {
    return readFile(this.pathOf(key));
  }

  private pathOf(key: string): string {
    if (!KEY_PATTERN.test(key)) throw new Error(`Invalid storage key: ${key}`);
    return join(this.root, ...key.split('/'));
  }
}
