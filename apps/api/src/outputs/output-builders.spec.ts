import { AiOutputType } from '@prisma/client';
import {
  normalizeModelContent,
  parseJsonObject,
  scaffoldContent,
  toSources,
} from './output-builders';

describe('output-builders', () => {
  it('parses JSON wrapped in markdown fences and prose', () => {
    const parsed = parseJsonObject(
      'Here you go:\n```json\n{"title":"T","summary":"S"}\n```\nThanks',
    );
    expect(parsed).toEqual({ title: 'T', summary: 'S' });
  });

  it('rejects a response with no JSON object', () => {
    expect(() => parseJsonObject('no json here')).toThrow('JSON object');
  });

  it('rejects model output that misses required fields', () => {
    expect(() =>
      normalizeModelContent('P', AiOutputType.SUMMARY, {}, []),
    ).toThrow('missing summary');
  });

  it('maps retrieved chunks into sources', () => {
    const sources = toSources([
      {
        id: 'k1',
        documentId: 'd1',
        filename: 'a.txt',
        content: 'hello',
        similarity: 0.123456,
      },
    ]);
    expect(sources[0]).toEqual({
      chunkId: 'k1',
      documentId: 'd1',
      filename: 'a.txt',
      snippet: 'hello',
      similarity: 0.1235,
    });
  });

  it('scaffolds every output type with a title', () => {
    for (const type of Object.values(AiOutputType)) {
      const content = scaffoldContent('P', type, []);
      expect(content.title).toContain('P');
      expect(content.sources).toEqual([]);
    }
  });
});
