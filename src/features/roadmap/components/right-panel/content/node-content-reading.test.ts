import { afterEach, describe, expect, it, vi } from 'vitest';
import { createHash } from 'node:crypto';
import { mapReadingManifest, normalizeVisibleText, textFingerprint, visibleFractions } from './node-content-reading';

function stubSha256() {
  const digest = vi.fn(async (_algorithm: AlgorithmIdentifier, data: BufferSource) => {
    const bytes = data instanceof ArrayBuffer
      ? Buffer.from(data)
      : Buffer.from(data.buffer, data.byteOffset, data.byteLength);
    const hash = createHash('sha256').update(bytes).digest();
    return hash.buffer.slice(hash.byteOffset, hash.byteOffset + hash.byteLength);
  });
  vi.stubGlobal('crypto', { subtle: { digest } });
}

describe('node content reading manifest mapping', () => {
  afterEach(() => { vi.unstubAllGlobals(); });

  it('normalizes visible whitespace consistently', () => {
    expect(normalizeVisibleText('  Java\u00a0  foundations\n  ')).toBe('Java foundations');
  });

  it('maps whole normalized heading text without losing punctuation, symbols, or Unicode', async () => {
    stubSha256();
    const cases = [
      { html: '<h1>Java Foundations</h1>', text: 'Java Foundations' },
      { html: '<h2>Version 2.0: C++ &amp; C#?</h2>', text: 'Version 2.0: C++ & C#?' },
      { html: '<h3>◆—…</h3>', text: '◆—…' },
      { html: '<h4>Cấu trúc dữ liệu – Độ phức tạp</h4>', text: 'Cấu trúc dữ liệu – Độ phức tạp' },
      { html: '<h5>✨ Tiến độ học tập 🚀</h5>', text: '✨ Tiến độ học tập 🚀' },
      { html: '<h6>Java <em>Generics</em> &amp; APIs</h6>', text: 'Java Generics & APIs' },
      { html: '<h2>\n Java&nbsp;   APIs &amp; UTF-8 \t</h2>', text: 'Java APIs & UTF-8' },
      { html: '<h3>e&#x301; — Unicode</h3>', text: 'é — Unicode' },
    ];
    const root = document.createElement('div');
    root.innerHTML = cases.map((testCase) => testCase.html).join('');
    const requiredMillis = cases.map((_, index) => 3_000 + index * 1_000);
    const manifest = await Promise.all(cases.map(async (testCase, index) => ({
      blockIndex: index,
      type: 'heading',
      textFingerprint: await textFingerprint(normalizeVisibleText(testCase.text)),
      requiredMillis: requiredMillis[index],
    })));

    const report = vi.fn();
    const units = await mapReadingManifest(root, manifest, report);

    expect(units).toHaveLength(cases.length);
    expect(units?.map((unit) => unit.block.blockIndex)).toEqual(cases.map((_, index) => index));
    expect(units?.map((unit) => unit.block.type)).toEqual(cases.map(() => 'heading'));
    expect(units?.map((unit) => unit.block.requiredMillis)).toEqual(requiredMillis);
    expect(units?.reduce((sum, unit) => sum + unit.block.requiredMillis, 0))
      .toBe(requiredMillis.reduce((sum, value) => sum + value, 0));
    expect(units?.map((unit) => unit.label)).toEqual(cases.map((testCase) => normalizeVisibleText(testCase.text)));
    expect(report).toHaveBeenLastCalledWith({
      result: 'MATCH', reason: 'NONE', expectedCount: cases.length, actualCount: cases.length, firstMismatch: null,
    });
    expect(await textFingerprint('Version 2.0: C++ & C#?'))
      .not.toBe(await textFingerprint('Version 20 C C'));

    const mismatch = vi.fn();
    expect(await mapReadingManifest(root, [{ ...manifest[0], textFingerprint: 'incorrect' }], mismatch)).toBeNull();
    expect(mismatch).toHaveBeenCalledWith(expect.objectContaining({
      result: 'MISMATCH', reason: 'FINGERPRINT', expectedCount: 1, actualCount: cases.length,
      firstMismatch: expect.objectContaining({ index: 0, expectedType: 'heading', actualType: 'heading' }),
    }));
  });

  it('adds heading grouping and short display labels without changing the manifest block', async () => {
    const digest = vi.fn(async (_algorithm: AlgorithmIdentifier, data: BufferSource) => {
      const bytes = new Uint8Array(data as ArrayBuffer);
      const hash = new Uint8Array(32);
      bytes.forEach((byte, index) => { hash[index % hash.length] ^= byte; });
      return hash.buffer;
    });
    vi.stubGlobal('crypto', { subtle: { digest } });
    const root = document.createElement('div');
    root.innerHTML = '<h2>Java basics</h2><p>Learn classes and objects.</p>';
    const manifestBlock = { blockIndex: 0, type: 'paragraph', textFingerprint: await textFingerprint('Learn classes and objects'), requiredMillis: 9_000 };
    const headingBlock = { blockIndex: 0, type: 'heading', textFingerprint: await textFingerprint('Java basics'), requiredMillis: 3000 };
    const mapped = await mapReadingManifest(root, [headingBlock, { ...manifestBlock, blockIndex: 1 }]);
    expect(mapped).toHaveLength(2);
    expect(mapped?.[1].heading).toBe('Java basics');
    expect(mapped?.[1].headingKey).toBeTruthy();
    expect(mapped?.[1].label).toBe('Learn classes and objects');
    expect(mapped?.[1].block).toEqual({ ...manifestBlock, blockIndex: 1 });
  });

  it('maps rendered text to a server block by type and fingerprint', async () => {
    const digest = vi.fn(async (_algorithm: AlgorithmIdentifier, data: BufferSource) => {
      const bytes = new Uint8Array(data as ArrayBuffer);
      const hash = new Uint8Array(32);
      bytes.forEach((byte, index) => { hash[index % hash.length] ^= byte; });
      return hash.buffer;
    });
    vi.stubGlobal('crypto', { subtle: { digest } });

    const root = document.createElement('div');
    root.innerHTML = '<p>Hello <strong>world</strong></p>';
    const fingerprint = await textFingerprint('Hello world');
    const blocks = await mapReadingManifest(root, [{
      blockIndex: 0,
      type: 'paragraph',
      textFingerprint: fingerprint,
      requiredMillis: 3000,
    }]);

    expect(blocks).toHaveLength(1);
    expect(blocks?.[0].block.blockIndex).toBe(0);
    root.innerHTML = '<p>Cover <img src="/logo.png" alt="logo"> page</p>';
    const paragraphWithInlineImage = await mapReadingManifest(root, [{
      blockIndex: 0,
      type: 'paragraph',
      textFingerprint: await textFingerprint('Cover page'),
      requiredMillis: 3000,
    }]);
    expect(paragraphWithInlineImage).toHaveLength(1);
    expect(await mapReadingManifest(root, [{
      blockIndex: 0,
      type: 'paragraph',
      textFingerprint: 'different',
      requiredMillis: 3000,
    }])).toBeNull();

    root.innerHTML = '<blockquote><p>A cited lesson</p></blockquote>';
    const quote = await mapReadingManifest(root, [{
      blockIndex: 0,
      type: 'blockquote',
      textFingerprint: await textFingerprint('A cited lesson'),
      requiredMillis: 3000,
    }]);
    expect(quote).toHaveLength(1);
  });

  it('reports the first frontend block that cannot map to the backend manifest', async () => {
    const digest = vi.fn(async (_algorithm: AlgorithmIdentifier, data: BufferSource) => {
      const bytes = new Uint8Array(data as ArrayBuffer);
      const hash = new Uint8Array(32);
      bytes.forEach((byte, index) => { hash[index % hash.length] ^= byte; });
      return hash.buffer;
    });
    vi.stubGlobal('crypto', { subtle: { digest } });

    const root = document.createElement('div');
    root.innerHTML = '<h2>Expected heading</h2><p>Actual paragraph</p>';
    const report = vi.fn();
    const headingFingerprint = await textFingerprint('Expected heading');
    const result = await mapReadingManifest(root, [{
      blockIndex: 0,
      type: 'heading',
      textFingerprint: headingFingerprint,
      requiredMillis: 3000,
    }], report);

    expect(result).toBeNull();
    expect(report).toHaveBeenCalledWith(expect.objectContaining({
      result: 'MISMATCH',
      reason: 'BLOCK_COUNT',
      expectedCount: 1,
      actualCount: 2,
      firstMismatch: expect.objectContaining({
        index: 1,
        expectedBlockIndex: null,
        actualType: 'paragraph',
        expectedFingerprint: null,
        actualFingerprint: expect.any(String),
        requiredMillis: null,
      }),
    }));

    const fingerprintReport = vi.fn();
    await mapReadingManifest(root, [
      { blockIndex: 0, type: 'heading', textFingerprint: headingFingerprint, requiredMillis: 3000 },
      { blockIndex: 1, type: 'paragraph', textFingerprint: 'wrong', requiredMillis: 3000 },
    ], fingerprintReport);
    expect(fingerprintReport).toHaveBeenCalledWith(expect.objectContaining({
      result: 'MISMATCH', reason: 'FINGERPRINT',
      firstMismatch: expect.objectContaining({ index: 1, expectedType: 'paragraph', actualType: 'paragraph' }),
    }));
  });

  it('clips block visibility to a nested scroll container', () => {
    const root = document.createElement('div');
    const nested = document.createElement('div');
    const text = document.createElement('p');
    nested.style.overflow = 'auto';
    root.append(nested);
    nested.append(text);
    Object.defineProperties(root, {
      clientLeft: { value: 0 }, clientTop: { value: 0 }, clientWidth: { value: 100 }, clientHeight: { value: 100 },
      getBoundingClientRect: { value: () => new DOMRect(0, 0, 100, 100) },
    });
    Object.defineProperties(nested, {
      clientLeft: { value: 0 }, clientTop: { value: 0 }, clientWidth: { value: 50 }, clientHeight: { value: 100 },
      getBoundingClientRect: { value: () => new DOMRect(0, 0, 100, 100) },
    });
    const unit = {
      block: { blockIndex: 0, type: 'code', textFingerprint: 'fingerprint', requiredMillis: 10_000 },
      observe: text,
      getRects: () => [new DOMRect(0, 0, 100, 100)],
      ready: () => true,
    };

    expect(visibleFractions(unit, root)[0]).toBe(0.5);
  });
});
