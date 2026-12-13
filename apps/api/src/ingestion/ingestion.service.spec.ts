import { DocumentStatus } from '@prisma/client';
import { chunkText } from './chunking';
import { IngestionService } from './ingestion.service';

describe('IngestionService', () => {
  let service: IngestionService;
  let prisma: any;
  let storage: any;
  let extractor: any;
  let embeddings: any;

  const document = {
    id: 'd1',
    orgId: 'o1',
    projectId: 'p1',
    storageKey: 'k',
    mimeType: 'text/plain',
    filename: 'notes.txt',
    status: DocumentStatus.UPLOADED,
  };

  beforeEach(() => {
    prisma = {
      document: {
        findUnique: jest.fn(),
        update: jest.fn().mockResolvedValue({}),
      },
      documentChunk: {
        deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
      $executeRawUnsafe: jest.fn().mockResolvedValue(1),
    };
    storage = { getObject: jest.fn() };
    extractor = { extract: jest.fn() };
    embeddings = {
      dimension: 1536,
      embed: jest.fn((texts: string[]) =>
        Promise.resolve(texts.map(() => new Array(1536).fill(0))),
      ),
    };
    service = new IngestionService(prisma, storage, extractor, embeddings);
  });

  it('extracts, embeds and stores chunks, then marks INDEXED', async () => {
    const text = 'hello world '.repeat(200);
    prisma.document.findUnique.mockResolvedValue(document);
    storage.getObject.mockResolvedValue(Buffer.from(text));
    extractor.extract.mockResolvedValue(text);

    await service.process('d1');

    const expectedChunks = chunkText(text).length;
    expect(prisma.document.update).toHaveBeenNthCalledWith(1, {
      where: { id: 'd1' },
      data: { status: DocumentStatus.PROCESSING },
    });
    expect(prisma.documentChunk.deleteMany).toHaveBeenCalledWith({
      where: { documentId: 'd1' },
    });
    expect(prisma.$executeRawUnsafe).toHaveBeenCalledTimes(expectedChunks);
    expect(prisma.document.update).toHaveBeenLastCalledWith({
      where: { id: 'd1' },
      data: { status: DocumentStatus.INDEXED },
    });
  });

  it('marks FAILED when extraction fails', async () => {
    prisma.document.findUnique.mockResolvedValue(document);
    storage.getObject.mockResolvedValue(Buffer.from('x'));
    extractor.extract.mockRejectedValue(new Error('boom'));

    await service.process('d1');

    expect(prisma.$executeRawUnsafe).not.toHaveBeenCalled();
    expect(prisma.document.update).toHaveBeenLastCalledWith({
      where: { id: 'd1' },
      data: { status: DocumentStatus.FAILED },
    });
  });

  it('does nothing when the document no longer exists', async () => {
    prisma.document.findUnique.mockResolvedValue(null);

    await service.process('missing');

    expect(prisma.document.update).not.toHaveBeenCalled();
  });
});
