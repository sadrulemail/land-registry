import { DUMMY_PASSWORD_HASH, hashPassword, verifyPassword } from './password';

describe('password hashing', () => {
  it('verifies the right password and rejects a wrong one', async () => {
    const hash = await hashPassword('Correct horse battery staple');
    expect(hash).toMatch(/^scrypt\$32768\$8\$1\$[\w-]+\$[\w-]+$/);
    await expect(verifyPassword('Correct horse battery staple', hash)).resolves.toBe(true);
    await expect(verifyPassword('correct horse battery staple', hash)).resolves.toBe(false);
  });

  it('salts every hash', async () => {
    const [a, b] = await Promise.all([hashPassword('same'), hashPassword('same')]);
    expect(a).not.toBe(b);
  });

  it('fails closed on malformed hashes', async () => {
    await expect(verifyPassword('x', 'not-a-hash')).resolves.toBe(false);
    await expect(verifyPassword('x', 'scrypt$1$1$1$AA$AA')).resolves.toBe(false);
  });

  it('provides a dummy hash that never matches a guess', async () => {
    await expect(verifyPassword('password', await DUMMY_PASSWORD_HASH)).resolves.toBe(false);
  });
});
