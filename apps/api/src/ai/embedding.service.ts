export abstract class EmbeddingService {
  abstract readonly dimension: number;
  abstract embed(texts: string[]): Promise<number[][]>;
}
