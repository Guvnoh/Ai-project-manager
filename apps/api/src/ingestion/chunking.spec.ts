import { chunkText } from './chunking';

describe('chunkText', () => {
  it('returns no chunks for empty input', () => {
    expect(chunkText('   \n\n  ')).toEqual([]);
  });

  it('keeps a short document as a single chunk', () => {
    expect(chunkText('hello world')).toEqual(['hello world']);
  });

  it('splits long paragraphs into overlapping windows', () => {
    const text = 'a'.repeat(2000);
    const chunks = chunkText(text, 800, 100);

    expect(chunks.length).toBeGreaterThan(1);
    for (const chunk of chunks) {
      expect(chunk.length).toBeLessThanOrEqual(800);
    }
    expect(chunks[0].slice(-100)).toBe(chunks[1].slice(0, 100));
  });

  it('merges short paragraphs up to the limit', () => {
    const chunks = chunkText('one\n\ntwo\n\nthree', 800, 100);
    expect(chunks).toEqual(['one\n\ntwo\n\nthree']);
  });
});
