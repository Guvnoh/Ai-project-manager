import { LocalEmbeddingProvider } from './local-embedding.provider';

function dot(a: number[], b: number[]): number {
  return a.reduce((sum, value, i) => sum + value * b[i], 0);
}

describe('LocalEmbeddingProvider', () => {
  const provider = new LocalEmbeddingProvider();

  it('is deterministic and the right dimension', async () => {
    const [a] = await provider.embed(['ingestion pipeline embeddings']);
    const [b] = await provider.embed(['ingestion pipeline embeddings']);

    expect(a).toHaveLength(1536);
    expect(a).toEqual(b);
  });

  it('drops stopwords so keyword-free text produces a zero vector', async () => {
    const [vector] = await provider.embed(['the and of to is']);
    expect(vector.every((value) => value === 0)).toBe(true);
  });

  it('scores overlapping text higher than unrelated text', async () => {
    const [document] = await provider.embed([
      'ingestion pipeline stores embeddings for planning',
    ]);
    const [relevant] = await provider.embed(['ingestion embeddings planning']);
    const [unrelated] = await provider.embed(['weather forecast mars tomorrow']);

    expect(dot(relevant, document)).toBeGreaterThan(dot(unrelated, document));
    expect(dot(unrelated, document)).toBe(0);
  });
});
