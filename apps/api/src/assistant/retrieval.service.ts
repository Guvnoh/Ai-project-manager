import { Injectable } from '@nestjs/common';
import { EmbeddingService } from '../ai/embedding.service';
import { PrismaService } from '../prisma/prisma.service';

export interface RetrievedChunk {
  id: string;
  documentId: string;
  filename: string;
  content: string;
  similarity: number;
}

@Injectable()
export class RetrievalService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly embeddings: EmbeddingService,
  ) {}

  async retrieve(
    projectId: string,
    question: string,
    limit = 6,
  ): Promise<RetrievedChunk[]> {
    const [vector] = await this.embeddings.embed([question]);
    if (!vector) {
      return [];
    }
    const literal = `[${vector.join(',')}]`;
    const safeLimit = Math.max(1, Math.min(50, Math.floor(limit)));

    return this.prisma.$queryRawUnsafe<RetrievedChunk[]>(
      `SELECT c."id",
              c."documentId",
              d."filename",
              c."content",
              (1 - (c."embedding" <=> $1::vector))::float8 AS "similarity"
       FROM "document_chunks" c
       JOIN "documents" d ON d."id" = c."documentId"
       WHERE c."projectId" = $2 AND c."embedding" IS NOT NULL
       ORDER BY c."embedding" <=> $1::vector
       LIMIT ${safeLimit}`,
      literal,
      projectId,
    );
  }
}
