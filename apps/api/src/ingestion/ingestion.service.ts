import { Injectable, Logger } from '@nestjs/common';
import { DocumentStatus } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { EmbeddingService } from '../ai/embedding.service';
import { PrismaService } from '../prisma/prisma.service';
import { StorageService } from '../storage/storage.service';
import { chunkText } from './chunking';
import { TextExtractorService } from './text-extractor.service';

@Injectable()
export class IngestionService {
  private readonly logger = new Logger(IngestionService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly extractor: TextExtractorService,
    private readonly embeddings: EmbeddingService,
  ) {}

  enqueue(documentId: string): void {
    void this.process(documentId).catch((error: unknown) => {
      this.logger.error(
        `Ingestion crashed for ${documentId}: ${(error as Error)?.message ?? error}`,
      );
    });
  }

  async process(documentId: string): Promise<void> {
    const document = await this.prisma.document.findUnique({
      where: { id: documentId },
    });
    if (!document) {
      return;
    }

    try {
      await this.prisma.document.update({
        where: { id: documentId },
        data: { status: DocumentStatus.PROCESSING },
      });

      const buffer = await this.storage.getObject(document.storageKey);
      const text = await this.extractor.extract(
        document.mimeType,
        document.filename,
        buffer,
      );
      const chunks = chunkText(text);
      const vectors = await this.embeddings.embed(chunks);

      await this.prisma.documentChunk.deleteMany({
        where: { documentId },
      });
      for (let i = 0; i < chunks.length; i++) {
        await this.insertChunk(
          document.id,
          document.orgId,
          document.projectId,
          chunks[i],
          vectors[i],
        );
      }

      await this.prisma.document.update({
        where: { id: documentId },
        data: { status: DocumentStatus.INDEXED },
      });
      this.logger.log(`Indexed ${chunks.length} chunks for ${documentId}`);
    } catch (error) {
      this.logger.error(
        `Ingestion failed for ${documentId}: ${(error as Error)?.message ?? error}`,
      );
      await this.prisma.document
        .update({
          where: { id: documentId },
          data: { status: DocumentStatus.FAILED },
        })
        .catch(() => undefined);
    }
  }

  private async insertChunk(
    documentId: string,
    orgId: string,
    projectId: string,
    content: string,
    vector: number[],
  ): Promise<void> {
    const literal = `[${vector.join(',')}]`;
    await this.prisma.$executeRawUnsafe(
      'INSERT INTO "document_chunks" ("id","documentId","orgId","projectId","content","embedding") VALUES ($1::uuid,$2::uuid,$3::uuid,$4::uuid,$5,$6::vector)',
      randomUUID(),
      documentId,
      orgId,
      projectId,
      content,
      literal,
    );
  }
}
