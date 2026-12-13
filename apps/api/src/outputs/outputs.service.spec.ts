import { AiOutputType, OrgRole } from '@prisma/client';
import { OutputsService } from './outputs.service';

describe('OutputsService', () => {
  let service: OutputsService;
  let prisma: any;
  let projects: any;
  let organizations: any;
  let retrieval: any;
  let chat: any;

  const chunk = {
    id: 'k1',
    documentId: 'd1',
    filename: 'brief.txt',
    content: 'The project scope covers concrete works and handover.',
    similarity: 0.75,
  };

  beforeEach(() => {
    prisma = {
      aiOutput: {
        create: jest.fn((args) => Promise.resolve({ id: 'o1', ...args.data })),
        findUnique: jest.fn(),
        findMany: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
    };
    projects = {
      get: jest.fn().mockResolvedValue({ id: 'p1', orgId: 'o1', name: 'Bridge' }),
    };
    organizations = { requireRole: jest.fn().mockResolvedValue(undefined) };
    retrieval = { retrieve: jest.fn().mockResolvedValue([chunk]) };
    chat = { enabled: false, complete: jest.fn() };
    service = new OutputsService(
      prisma,
      projects,
      organizations,
      retrieval,
      chat,
    );
  });

  function createdContent(mock: jest.Mock): any {
    return mock.mock.calls[0][0].data.content;
  }

  it('generates a grounded scaffold when no chat model is configured', async () => {
    const result = await service.generate('u1', 'p1', AiOutputType.SUMMARY);

    expect(projects.get).toHaveBeenCalledWith('u1', 'p1');
    expect(organizations.requireRole).toHaveBeenCalledWith('u1', 'o1', [
      OrgRole.OWNER,
      OrgRole.ADMIN,
      OrgRole.MEMBER,
    ]);
    expect(retrieval.retrieve).toHaveBeenCalledWith(
      'p1',
      expect.stringContaining('summary'),
      6,
    );
    const content = createdContent(prisma.aiOutput.create);
    expect(content.generatedBy).toBe('local');
    expect(content.title).toContain('Bridge');
    expect(content.summary).toContain('indexed project documents');
    expect(content.sources).toHaveLength(1);
    expect(result.id).toBe('o1');
  });

  it('builds a WBS scaffold with phases', async () => {
    await service.generate('u1', 'p1', AiOutputType.WBS);

    const content = createdContent(prisma.aiOutput.create);
    expect(content.generatedBy).toBe('local');
    expect(content.items.length).toBeGreaterThan(0);
    expect(content.items[0]).toEqual(
      expect.objectContaining({ code: '1', level: 1 }),
    );
  });

  it('blocks viewers from generating outputs', async () => {
    organizations.requireRole.mockRejectedValue(new Error('forbidden'));

    await expect(
      service.generate('u1', 'p1', AiOutputType.SUMMARY),
    ).rejects.toThrow('forbidden');
    expect(prisma.aiOutput.create).not.toHaveBeenCalled();
  });

  it('parses and normalizes model JSON when a chat model is configured', async () => {
    chat.enabled = true;
    chat.complete.mockResolvedValue(
      '```json\n{"title":"Bridge Summary","summary":"Concrete works and handover.","keyPoints":["Scope"]}\n```',
    );

    await service.generate('u1', 'p1', AiOutputType.SUMMARY);

    const content = createdContent(prisma.aiOutput.create);
    expect(content.generatedBy).toBe('openai');
    expect(content.title).toBe('Bridge Summary');
    expect(content.summary).toBe('Concrete works and handover.');
    expect(content.keyPoints).toEqual(['Scope']);
    expect(content.sources).toHaveLength(1);
  });

  it('falls back to a scaffold when the model returns invalid JSON', async () => {
    chat.enabled = true;
    chat.complete.mockResolvedValue('not json at all');

    await service.generate('u1', 'p1', AiOutputType.RISK_REGISTER);

    const content = createdContent(prisma.aiOutput.create);
    expect(content.generatedBy).toBe('local');
    expect(content.rows[0]).toEqual(
      expect.objectContaining({ risk: expect.any(String) }),
    );
  });

  it('lists outputs filtered by type', async () => {
    prisma.aiOutput.findMany.mockResolvedValue([]);

    await service.list('u1', 'p1', 'WBS');

    expect(prisma.aiOutput.findMany).toHaveBeenCalledWith({
      where: { projectId: 'p1', type: AiOutputType.WBS },
      orderBy: { createdAt: 'desc' },
    });
  });

  it('rejects an invalid list type', async () => {
    await expect(service.list('u1', 'p1', 'BOGUS')).rejects.toThrow(
      'Invalid output type',
    );
  });

  it('updates output content for a writer', async () => {
    prisma.aiOutput.findUnique.mockResolvedValue({
      id: 'o1',
      projectId: 'p1',
    });
    prisma.aiOutput.update.mockResolvedValue({ id: 'o1' });

    await service.update('u1', 'o1', { title: 'Edited' });

    expect(organizations.requireRole).toHaveBeenCalled();
    expect(prisma.aiOutput.update).toHaveBeenCalledWith({
      where: { id: 'o1' },
      data: { content: { title: 'Edited' } },
    });
  });

  it('deletes an output for a writer', async () => {
    prisma.aiOutput.findUnique.mockResolvedValue({
      id: 'o1',
      projectId: 'p1',
    });
    prisma.aiOutput.delete.mockResolvedValue({});

    const result = await service.remove('u1', 'o1');

    expect(prisma.aiOutput.delete).toHaveBeenCalledWith({
      where: { id: 'o1' },
    });
    expect(result.success).toBe(true);
  });

  it('throws when the output does not exist', async () => {
    prisma.aiOutput.findUnique.mockResolvedValue(null);

    await expect(service.get('u1', 'missing')).rejects.toThrow(
      'Output not found',
    );
  });
});
