import { NotFoundException } from '@nestjs/common';
import {
  AssistantService,
  NOT_FOUND_ANSWER,
} from './assistant.service';

describe('AssistantService', () => {
  let service: AssistantService;
  let prisma: any;
  let projects: any;
  let retrieval: any;
  let chat: any;
  let config: any;

  const conversation = {
    id: 'c1',
    projectId: 'p1',
    orgId: 'o1',
    userId: 'u1',
  };

  const chunk = {
    id: 'k1',
    documentId: 'd1',
    filename: 'notes.txt',
    content: 'The ingestion pipeline stores embeddings for project planning.',
    similarity: 0.8,
  };

  beforeEach(() => {
    prisma = {
      conversation: {
        create: jest.fn().mockResolvedValue(conversation),
        findUnique: jest.fn(),
        findMany: jest.fn(),
        update: jest.fn().mockResolvedValue({}),
        delete: jest.fn().mockResolvedValue({}),
      },
      message: {
        create: jest.fn().mockResolvedValue({ id: 'm2' }),
        findMany: jest.fn(),
      },
    };
    projects = { get: jest.fn().mockResolvedValue({ id: 'p1', orgId: 'o1' }) };
    retrieval = { retrieve: jest.fn().mockResolvedValue([chunk]) };
    chat = { enabled: false, complete: jest.fn() };
    config = { get: jest.fn().mockReturnValue(undefined) };
    service = new AssistantService(
      prisma,
      projects,
      retrieval,
      chat,
      config,
    );
  });

  it('creates a conversation, answers extractively when no chat model is set', async () => {
    const result = await service.query('u1', 'p1', {
      question: 'How does ingestion store embeddings?',
    });

    expect(projects.get).toHaveBeenCalledWith('u1', 'p1');
    expect(prisma.conversation.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        projectId: 'p1',
        orgId: 'o1',
        userId: 'u1',
      }),
    });
    expect(prisma.message.create).toHaveBeenCalledTimes(2);
    expect(prisma.message.create).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        data: expect.objectContaining({ role: 'USER', content: 'How does ingestion store embeddings?' }),
      }),
    );
    expect(prisma.message.create).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        data: expect.objectContaining({ role: 'ASSISTANT' }),
      }),
    );
    expect(result.conversationId).toBe('c1');
    expect(result.answer).toContain('most relevant excerpts');
    expect(result.citations).toHaveLength(1);
    expect(result.citations[0]).toEqual(
      expect.objectContaining({ documentId: 'd1', filename: 'notes.txt' }),
    );
  });

  it('continues an existing conversation owned by the user', async () => {
    prisma.conversation.findUnique.mockResolvedValue(conversation);

    await service.query('u1', 'p1', {
      question: 'And where are they stored?',
      conversationId: 'c1',
    });

    expect(prisma.conversation.create).not.toHaveBeenCalled();
    expect(prisma.conversation.findUnique).toHaveBeenCalledWith({
      where: { id: 'c1' },
    });
  });

  it('rejects a conversation from another project', async () => {
    prisma.conversation.findUnique.mockResolvedValue({
      ...conversation,
      projectId: 'other',
    });

    await expect(
      service.query('u1', 'p1', { question: 'hi there', conversationId: 'c1' }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('returns the not-found answer when nothing is relevant', async () => {
    retrieval.retrieve.mockResolvedValue([]);

    const result = await service.query('u1', 'p1', {
      question: 'totally unrelated question',
    });

    expect(result.answer).toBe(NOT_FOUND_ANSWER);
    expect(result.citations).toEqual([]);
  });

  it('filters chunks below the minimum similarity', async () => {
    retrieval.retrieve.mockResolvedValue([{ ...chunk, similarity: 0.001 }]);

    const result = await service.query('u1', 'p1', {
      question: 'weakly related question',
    });

    expect(result.answer).toBe(NOT_FOUND_ANSWER);
  });

  it('uses the chat model when configured and passes numbered context', async () => {
    chat.enabled = true;
    chat.complete.mockResolvedValue('Embeddings are stored [1].');

    const result = await service.query('u1', 'p1', {
      question: 'How are embeddings stored?',
    });

    expect(chat.complete).toHaveBeenCalledTimes(1);
    const [messages] = chat.complete.mock.calls[0];
    expect(messages[0].content).toContain(NOT_FOUND_ANSWER);
    expect(messages[1].content).toContain('[1] notes.txt');
    expect(result.answer).toBe('Embeddings are stored [1].');
    expect(result.citations).toHaveLength(1);
  });

  it('falls back to extractive if the chat model errors', async () => {
    chat.enabled = true;
    chat.complete.mockRejectedValue(new Error('upstream down'));

    const result = await service.query('u1', 'p1', {
      question: 'How are embeddings stored?',
    });

    expect(result.answer).toContain('most relevant excerpts');
  });

  it('lists only the current user conversations for a project', async () => {
    prisma.conversation.findMany.mockResolvedValue([]);

    await service.listConversations('u1', 'p1');

    expect(prisma.conversation.findMany).toHaveBeenCalledWith({
      where: { projectId: 'p1', userId: 'u1' },
      orderBy: { updatedAt: 'desc' },
    });
  });

  it('returns a conversation with its messages', async () => {
    prisma.conversation.findUnique.mockResolvedValue(conversation);
    prisma.message.findMany.mockResolvedValue([{ id: 'm1' }, { id: 'm2' }]);

    const result = await service.getConversation('u1', 'c1');

    expect(result.messages).toHaveLength(2);
  });

  it('deletes an owned conversation', async () => {
    prisma.conversation.findUnique.mockResolvedValue(conversation);

    const result = await service.removeConversation('u1', 'c1');

    expect(prisma.conversation.delete).toHaveBeenCalledWith({
      where: { id: 'c1' },
    });
    expect(result.success).toBe(true);
  });
});
