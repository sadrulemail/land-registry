import { validateEnv } from './env';

const valid = {
  DATABASE_URL: 'postgres://landreg:landreg@localhost:5434/landreg',
  RPC_URL: 'http://127.0.0.1:8547',
  CHAIN_ID: '31337',
  JWT_SECRET: 'x'.repeat(40),
  PARTY_REF_PEPPER: 'p'.repeat(20),
};

describe('validateEnv', () => {
  it('converts numeric strings and applies defaults', () => {
    const env = validateEnv(valid);
    expect(env.CHAIN_ID).toBe(31337);
    expect(env.API_PORT).toBe(4100);
    expect(env.MAX_UPLOAD_MB).toBe(25);
    expect(env.NODE_ENV).toBe('development');
  });

  it('rejects a short JWT secret', () => {
    expect(() => validateEnv({ ...valid, JWT_SECRET: 'short' })).toThrow(/JWT_SECRET/);
  });

  it('rejects a database URL that is not Postgres', () => {
    expect(() => validateEnv({ ...valid, DATABASE_URL: 'mysql://localhost/db' })).toThrow(/DATABASE_URL/);
  });

  it('lists every missing variable at once', () => {
    expect(() => validateEnv({})).toThrow(/DATABASE_URL[\s\S]*RPC_URL[\s\S]*CHAIN_ID/);
  });
});
