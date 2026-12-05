import { plainToInstance } from 'class-transformer';
import {
  IsEmail,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUrl,
  Matches,
  Max,
  Min,
  MinLength,
  validateSync,
} from 'class-validator';

/** Validated runtime configuration. Every value comes from the environment or the repository's .env file. */
export class Env {
  @IsIn(['development', 'test', 'production'])
  NODE_ENV: 'development' | 'test' | 'production' = 'development';

  @IsInt()
  @Min(1)
  @Max(65535)
  API_PORT: number = 4100;

  @Matches(/^postgres(ql)?:\/\//, { message: 'DATABASE_URL must be a postgres:// connection string' })
  DATABASE_URL: string;

  @IsUrl({ require_tld: false, protocols: ['http', 'https'] })
  RPC_URL: string;

  @IsInt()
  @Min(1)
  CHAIN_ID: number;

  @IsString()
  @MinLength(32)
  JWT_SECRET: string;

  @IsInt()
  @Min(300)
  @Max(7 * 24 * 3600)
  JWT_TTL_SECONDS: number = 8 * 3600;

  @IsString()
  @MinLength(16)
  PARTY_REF_PEPPER: string;

  @IsString()
  STORAGE_DIR: string = './storage';

  @IsInt()
  @Min(1)
  @Max(200)
  MAX_UPLOAD_MB: number = 25;

  @IsUrl({ require_tld: false, protocols: ['http', 'https'] })
  WEB_ORIGIN: string = 'http://localhost:3100';

  @IsOptional()
  @IsEmail({ require_tld: false })
  BOOTSTRAP_ADMIN_EMAIL?: string;

  @IsOptional()
  @IsString()
  @MinLength(10)
  BOOTSTRAP_ADMIN_PASSWORD?: string;
}

/** Used by ConfigModule: fails fast at startup with every invalid variable listed. */
export function validateEnv(raw: Record<string, unknown>): Env {
  const env = plainToInstance(Env, raw, { enableImplicitConversion: true, exposeDefaultValues: true });
  const errors = validateSync(env, { skipMissingProperties: false });
  if (errors.length > 0) {
    const details = errors
      .map((error) => `${error.property}: ${Object.values(error.constraints ?? {}).join('; ')}`)
      .join('\n  ');
    throw new Error(`Invalid environment configuration:\n  ${details}`);
  }
  return env;
}
