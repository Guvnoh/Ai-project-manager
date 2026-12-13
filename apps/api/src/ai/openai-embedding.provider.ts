import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EmbeddingService } from './embedding.service';

interface OpenAIEmbeddingResponse {
  data: { embedding: number[] }[];
}

@Injectable()
export class OpenAIEmbeddingProvider extends EmbeddingService {
  readonly dimension = 1536;
  private readonly apiKey: string;
  private readonly model: string;
  private readonly baseUrl: string;

  constructor(config: ConfigService) {
    super();
    this.apiKey = config.get<string>('OPENAI_API_KEY') ?? '';
    this.model =
      config.get<string>('OPENAI_EMBEDDING_MODEL') ??
      'text-embedding-3-small';
    this.baseUrl =
      config.get<string>('OPENAI_BASE_URL') ?? 'https://api.openai.com/v1';
  }

  async embed(texts: string[]): Promise<number[][]> {
    if (texts.length === 0) {
      return [];
    }
    const response = await fetch(`${this.baseUrl}/embeddings`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({ model: this.model, input: texts }),
    });
    if (!response.ok) {
      const detail = await response.text();
      throw new Error(`OpenAI embeddings failed: ${response.status} ${detail}`);
    }
    const payload = (await response.json()) as OpenAIEmbeddingResponse;
    return payload.data.map((item) => item.embedding);
  }
}
