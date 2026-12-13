import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { DocumentCategory, DocumentStatus, OrgRole } from '@prisma/client';
import { DocumentsService } from './documents.service';

describe('DocumentsService', () => {
  let service: DocumentsService;
  let prisma: any;
  let projects: any;
  let storage: any;
  let ingestion: any;

  beforeEach(() => {
    prisma = {
      document: {
        create: jest.fn(),
        findUnique: jest.fn(),
        findMany: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
      documentChunk: { findMany: jest.fn() },
      membership: { findUnique: jest.fn() },
    };
    projects = { get: jest.fn() };
    storage = {
      presignUpload: jest.fn(),
      presignDownload: jest.fn(),
      headObject: jest.fn(),
      putObject: jest.fn(),
      getObject: jest.fn(),
      deleteObject: jest.fn(),
    };
    ingestion = { enqueue: jest.fn() };
    service = new DocumentsService(prisma, projects, storage, ingestion);
  });

  const dto = {
    filename: 'spec.pdf',
    mimeType: 'application/pdf',
    sizeBytes: 1024,
    category: DocumentCategory.REPORT,
  };

  describe('presignUpload', () => {
    it('creates a pending document and returns an upload target', async () => {
      projects.get.mockResolvedValue({ id: 'p1', orgId: 'o1' });
      prisma.membership.findUnique.mockResolvedValue({ role: OrgRole.MEMBER });
      prisma.document.create.mockResolvedValue({ id: 'd1' });
      storage.presignUpload.mockResolvedValue({
        url: 'http://x/upload',
        method: 'PUT',
      });

      const result = await service.presignUpload('u1', 'p1', dto);

      expect(prisma.document.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          projectId: 'p1',
          orgId: 'o1',
          filename: 'spec.pdf',
          mimeType: 'application/pdf',
          status: DocumentStatus.PENDING,
          uploadedById: 'u1',
        }),
      });
      expect(storage.presignUpload).toHaveBeenCalledWith(
        expect.any(String),
        'application/pdf',
      );
      expect(result.upload.method).toBe('PUT');
    });

    it('rejects viewers', async () => {
      projects.get.mockResolvedValue({ id: 'p1', orgId: 'o1' });
      prisma.membership.findUnique.mockResolvedValue({ role: OrgRole.VIEWER });

      await expect(
        service.presignUpload('u1', 'p1', dto),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(prisma.document.create).not.toHaveBeenCalled();
    });
  });

  describe('complete', () => {
    const doc = {
      id: 'd1',
      projectId: 'p1',
      orgId: 'o1',
      status: DocumentStatus.PENDING,
      storageKey: 'k',
    };

    it('marks the document uploaded when the file exists', async () => {
      prisma.document.findUnique.mockResolvedValue(doc);
      projects.get.mockResolvedValue({ id: 'p1', orgId: 'o1' });
      prisma.membership.findUnique.mockResolvedValue({ role: OrgRole.MEMBER });
      storage.headObject.mockResolvedValue(true);
      prisma.document.update.mockResolvedValue({
        ...doc,
        status: DocumentStatus.UPLOADED,
      });

      const result = await service.complete('u1', 'p1', 'd1');

      expect(prisma.document.update).toHaveBeenCalledWith({
        where: { id: 'd1' },
        data: { status: DocumentStatus.UPLOADED },
      });
      expect(ingestion.enqueue).toHaveBeenCalledWith('d1');
      expect(result.status).toBe(DocumentStatus.UPLOADED);
    });

    it('throws when the file is missing from storage', async () => {
      prisma.document.findUnique.mockResolvedValue(doc);
      projects.get.mockResolvedValue({ id: 'p1', orgId: 'o1' });
      prisma.membership.findUnique.mockResolvedValue({ role: OrgRole.MEMBER });
      storage.headObject.mockResolvedValue(false);

      await expect(service.complete('u1', 'p1', 'd1')).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(prisma.document.update).not.toHaveBeenCalled();
    });

    it('rejects a document that belongs to a different project', async () => {
      prisma.document.findUnique.mockResolvedValue({
        ...doc,
        projectId: 'other',
      });

      await expect(
        service.complete('u1', 'p1', 'd1'),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(projects.get).not.toHaveBeenCalled();
    });
  });

  describe('list', () => {
    it('filters by project and category', async () => {
      projects.get.mockResolvedValue({ id: 'p1', orgId: 'o1' });
      prisma.document.findMany.mockResolvedValue([]);

      await service.list('u1', 'p1', 'REPORT');

      expect(prisma.document.findMany).toHaveBeenCalledWith({
        where: { projectId: 'p1', category: DocumentCategory.REPORT },
        orderBy: { createdAt: 'desc' },
      });
    });

    it('rejects an invalid category', async () => {
      projects.get.mockResolvedValue({ id: 'p1', orgId: 'o1' });

      await expect(service.list('u1', 'p1', 'BOGUS')).rejects.toThrow(
        'Invalid category',
      );
    });
  });

  describe('remove', () => {
    it('deletes the stored object and the document row', async () => {
      prisma.document.findUnique.mockResolvedValue({
        id: 'd1',
        projectId: 'p1',
        orgId: 'o1',
        storageKey: 'k',
        status: DocumentStatus.UPLOADED,
      });
      projects.get.mockResolvedValue({ id: 'p1', orgId: 'o1' });
      prisma.membership.findUnique.mockResolvedValue({ role: OrgRole.MEMBER });

      const result = await service.remove('u1', 'd1');

      expect(storage.deleteObject).toHaveBeenCalledWith('k');
      expect(prisma.document.delete).toHaveBeenCalledWith({
        where: { id: 'd1' },
      });
      expect(result.success).toBe(true);
    });
  });

  describe('reprocess', () => {
    it('re-queues ingestion for a writable member', async () => {
      prisma.document.findUnique.mockResolvedValue({
        id: 'd1',
        projectId: 'p1',
        orgId: 'o1',
        storageKey: 'k',
        status: DocumentStatus.INDEXED,
      });
      projects.get.mockResolvedValue({ id: 'p1', orgId: 'o1' });
      prisma.membership.findUnique.mockResolvedValue({ role: OrgRole.MEMBER });
      prisma.document.update.mockResolvedValue({});

      const result = await service.reprocess('u1', 'd1');

      expect(prisma.document.update).toHaveBeenCalledWith({
        where: { id: 'd1' },
        data: { status: DocumentStatus.PROCESSING },
      });
      expect(ingestion.enqueue).toHaveBeenCalledWith('d1');
      expect(result.queued).toBe(true);
    });
  });
});
