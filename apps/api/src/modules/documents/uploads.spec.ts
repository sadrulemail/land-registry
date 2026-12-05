import { attachmentDisposition, cleanFileName, detectFileType } from './uploads';

describe('detectFileType', () => {
  it('recognises the accepted formats by their leading bytes', () => {
    expect(detectFileType(Buffer.from('%PDF-1.7\n'))).toBe('application/pdf');
    expect(detectFileType(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]))).toBe(
      'image/png',
    );
    expect(detectFileType(Buffer.from([0xff, 0xd8, 0xff, 0xe0]))).toBe('image/jpeg');
    expect(detectFileType(Buffer.from([0x49, 0x49, 0x2a, 0x00, 0x08]))).toBe('image/tiff');
    expect(detectFileType(Buffer.from([0x4d, 0x4d, 0x00, 0x2a, 0x00]))).toBe('image/tiff');
  });

  it('rejects anything else, whatever its name or declared type', () => {
    expect(detectFileType(Buffer.from('<html><script>alert(1)</script>'))).toBeNull();
    expect(detectFileType(Buffer.from([0x4d, 0x5a, 0x90, 0x00]))).toBeNull();
    expect(detectFileType(Buffer.from('%PD'))).toBeNull();
    expect(detectFileType(Buffer.alloc(0))).toBeNull();
  });
});

describe('cleanFileName', () => {
  it('drops any path a client sends', () => {
    expect(cleanFileName('../../etc/passwd')).toBe('passwd');
    expect(cleanFileName('C:\\Users\\clerk\\deed.pdf')).toBe('deed.pdf');
  });

  it('replaces control and reserved characters', () => {
    expect(cleanFileName('deed\u0000"final"?.pdf')).toBe('deed__final__.pdf');
  });

  it('restores UTF-8 names that arrived decoded as Latin-1', () => {
    const latin1 = Buffer.from('দলিল.pdf', 'utf8').toString('latin1');
    expect(cleanFileName(latin1)).toBe('দলিল.pdf');
  });

  it('never returns an empty name', () => {
    expect(cleanFileName('   ')).toBe('document');
    expect(cleanFileName('folder/')).toBe('document');
  });
});

describe('attachmentDisposition', () => {
  it('gives an ASCII fallback and the exact UTF-8 name', () => {
    expect(attachmentDisposition('Deed "A".pdf')).toBe(
      `attachment; filename="Deed _A_.pdf"; filename*=UTF-8''Deed%20%22A%22.pdf`,
    );
    expect(attachmentDisposition('দলিল.pdf')).toContain(`filename*=UTF-8''${encodeURIComponent('দলিল.pdf')}`);
  });
});
