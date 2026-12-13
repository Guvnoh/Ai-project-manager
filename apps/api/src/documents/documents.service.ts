import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  DocumentCategory,
  DocumentStatus,
  OrgRole,
  Prisma,
} from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { basename } from 'node:path';
import { IngestionService } from '../ingestion/ingestion.service';
import { PrismaService } from '../prisma/prisma.service';
import { ProjectsService } from '../projects/projects.service';
import { StorageService } from '../storage/storage.service';
import { PresignUploadDto } from './dto/presign-upload.dto';
import { UpdateDocumentDto } from './dto/update-document.dto';

@Injectable()
export class DocumentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly projects: ProjectsService,
    private readonly storage: StorageService,
    private readonly ingestion: IngestionService,
  ) {}

  async presignUpload(
    userId: string,
    projectId: string,
    dto: PresignUploadDto,
  ) {
    const project = await this.projects.get(userId, projectId);
    await this.assertCanWrite(userId, project.orgId);

    const storageKey = this.buildKey(project.orgId, projectId, dto.filename);
    const document = await this.prisma.document.create({
      data: {
        projectId,
        orgId: project.orgId,
        filename: dto.filename,
        mimeType: dto.mimeType,
        sizeBytes: dto.sizeBytes,
        storageKey,
        category: dto.category ?? DocumentCategory.OTHER,
        status: DocumentStatus.PENDING,
        uploadedById: userId,
      },
    });

    const upload = await this.storage.presignUpload(
      storageKey,
      dto.mimeType,
    );
    return { document, upload };
  }

  async complete(userId: string, projectId: string, documentId: string) {
    const document = await this.getDocumentForUser(
      userId,
      documentId,
      projectId,
    );
    await this.assertCanWrite(userId, document.orgId);

    const exists = await this.storage.headObject(document.storageKey);
    if (!exists) {
      throw new NotFoundException('Uploaded file not found in storage');
    }

    if (document.status === DocumentStatus.PENDING) {
      const updated = await this.prisma.document.update({
        where: { id: document.id },
        data: { status: DocumentStatus.UPLOADED },
      });
      this.ingestion.enqueue(document.id);
      return updated;
    }
    return document;
  }

  async list(userId: string, projectId: string, category?: string) {
    await this.projects.get(userId, projectId);

    const where: Prisma.DocumentWhereInput = { projectId };
    if (category) {
      where.category = this.parseCategory(category);
    }

    return this.prisma.document.findMany({
      where,
      orderBy: { createdAt: 'desc' },
    });
  }

  getOne(userId: string, documentId: string) {
    return this.getDocumentForUser(userId, documentId);
  }

  async downloadUrl(userId: string, documentId: string) {
    const document = await this.getDocumentForUser(userId, documentId);
    return this.storage.presignDownload(
      document.storageKey,
      document.filename,
    );
  }

  async update(userId: string, documentId: string, dto: UpdateDocumentDto) {
    const document = await this.getDocumentForUser(userId, documentId);
    await this.assertCanWrite(userId, document.orgId);

    return this.prisma.document.update({
      where: { id: document.id },
      data: { filename: dto.filename, category: dto.category },
    });
  }

  async remove(userId: string, documentId: string) {
    const document = await this.getDocumentForUser(userId, documentId);
    await this.assertCanWrite(userId, document.orgId);

    await this.storage.deleteObject(document.storageKey);
    await this.prisma.document.delete({ where: { id: document.id } });
    return { success: true };
  }

  async reprocess(userId: string, documentId: string) {
    const document = await this.getDocumentForUser(userId, documentId);
    await this.assertCanWrite(userId, document.orgId);

    await this.prisma.document.update({
      where: { id: document.id },
      data: { status: DocumentStatus.PROCESSING },
    });
    this.ingestion.enqueue(document.id);
    return { queued: true, documentId: document.id };
  }

  async listChunks(userId: string, documentId: string) {
    const document = await this.getDocumentForUser(userId, documentId);
    return this.prisma.documentChunk.findMany({
      where: { documentId: document.id },
      select: { id: true, content: true, createdAt: true },
      orderBy: { createdAt: 'asc' },
    });
  }

  private async getDocumentForUser(
    userId: string,
    documentId: string,
    projectId?: string,
  ) {
    const document = await this.prisma.document.findUnique({
      where: { id: documentId },
    });
    if (!document) {
      throw new NotFoundException('Document not found');
    }
    if (projectId && document.projectId !== projectId) {
      throw new NotFoundException('Document not found in this project');
    }
    await this.projects.get(userId, document.projectId);
    return document;
  }

  private async assertCanWrite(userId: string, orgId: string): Promise<void> {
    const membership = await this.prisma.membership.findUnique({
      where: { userId_orgId: { userId, orgId } },
    });
    if (!membership) {
      throw new ForbiddenException('Not a member of this organization');
    }
    if (membership.role === OrgRole.VIEWER) {
      throw new ForbiddenException('Viewers cannot modify documents');
    }
  }

  private parseCategory(category: string): DocumentCategory {
    if ((Object.values(DocumentCategory) as string[]).includes(category)) {
      return category as DocumentCategory;
    }
    throw new BadRequestException(`Invalid category: ${category}`);
  }

  private buildKey(orgId: string, projectId: string, filename: string): string {
    const safe =
      basename(filename)
        .replace(/[^a-zA-Z0-9._-]/g, '_')
        .slice(0, 200) || 'file';
    return `org_${orgId}/project_${projectId}/${randomUUID()}-${safe}`;
  }
}
