import { Injectable } from '@nestjs/common';
import { EmbeddingService } from './embedding.service';

const STOPWORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'but', 'for', 'to', 'of', 'in', 'on', 'at',
  'by', 'with', 'from', 'is', 'are', 'was', 'were', 'be', 'been', 'being',
  'this', 'that', 'these', 'those', 'it', 'its', 'as', 'we', 'you', 'they',
  'i', 'he', 'she', 'do', 'does', 'did', 'how', 'what', 'when', 'where',
  'which', 'who', 'why', 'can', 'could', 'should', 'would', 'will', 'shall',
  'may', 'might', 'must', 'not', 'no', 'yes', 'so', 'than', 'then', 'there',
  'here', 'also', 'into', 'about', 'over', 'under', 'up', 'down', 'out', 'if',
  'all', 'any', 'some', 'more', 'most', 'such', 'only', 'own', 'same', 'too',
  'very', 'just', 'please', 'tell', 'give',
]);

/**
 * Key-free deterministic embedding. Good enough to exercise the pipeline and
 * retrieval plumbing; swap to OpenAI for real semantic quality. Changing this
 * algorithm invalidates stored vectors, so reprocess documents afterwards.
 */
@Injectable()
export class LocalEmbeddingProvider extends EmbeddingService {
  readonly dimension = 1536;

  async embed(texts: string[]): Promise<number[][]> {
    return texts.map((text) => this.embedOne(text));
  }

  private embedOne(text: string): number[] {
    const vector = new Array<number>(this.dimension).fill(0);
    for (const token of this.tokenize(text)) {
      let hash = 2166136261;
      for (let i = 0; i < token.length; i++) {
        hash ^= token.charCodeAt(i);
        hash = Math.imul(hash, 16777619);
      }
      const index = Math.abs(hash) % this.dimension;
      vector[index] += 1;
    }
    const norm =
      Math.sqrt(vector.reduce((sum, value) => sum + value * value, 0)) || 1;
    return vector.map((value) => value / norm);
  }

  private tokenize(text: string): string[] {
    const tokens = text.toLowerCase().match(/[a-z0-9]+/g) ?? [];
    return tokens.filter(
      (token) => token.length > 1 && !STOPWORDS.has(token),
    );
  }
}
