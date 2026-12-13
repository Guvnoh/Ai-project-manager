import { RetrievalService } from './retrieval.service';

describe('RetrievalService', () => {
  let service: RetrievalService;
  let prisma: any;
  let embeddings: any;

  beforeEach(() => {
    prisma = { $queryRawUnsafe: jest.fn() };
    embeddings = {
      dimension: 1536,
      embed: jest.fn().mockResolvedValue([[0.5, -0.5, 0.25]]),
    };
    service = new RetrievalService(prisma, embeddings);
  });

  it('embeds the question and queries nearest chunks in the project', async () => {
    const rows = [
      {
        id: 'k1',
        documentId: 'd1',
        filename: 'spec.pdf',
        content: 'text',
        similarity: 0.9,
      },
    ];
    prisma.$queryRawUnsafe.mockResolvedValue(rows);

    const result = await service.retrieve('p1', 'what is x', 6);

    expect(embeddings.embed).toHaveBeenCalledWith(['what is x']);
    const [sql, literal, projectId] = prisma.$queryRawUnsafe.mock.calls[0];
    expect(sql).toContain('<=> $1::vector');
    expect(sql).toContain('c."projectId" = $2');
    expect(sql).toContain('LIMIT 6');
    expect(literal).toBe('[0.5,-0.5,0.25]');
    expect(projectId).toBe('p1');
    expect(result).toEqual(rows);
  });

  it('returns no results when the embedding provider yields nothing', async () => {
    embeddings.embed.mockResolvedValue([]);

    const result = await service.retrieve('p1', 'q');

    expect(result).toEqual([]);
    expect(prisma.$queryRawUnsafe).not.toHaveBeenCalled();
  });

  it('clamps an excessive limit', async () => {
    prisma.$queryRawUnsafe.mockResolvedValue([]);

    await service.retrieve('p1', 'q', 9999);

    const [sql] = prisma.$queryRawUnsafe.mock.calls[0];
    expect(sql).toContain('LIMIT 50');
  });
});
