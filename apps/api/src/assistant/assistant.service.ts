import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import { ChatService } from '../ai/chat.service';
import { PrismaService } from '../prisma/prisma.service';
import { ProjectsService } from '../projects/projects.service';
import { RetrievedChunk, RetrievalService } from './retrieval.service';

export const NOT_FOUND_ANSWER =
  "I couldn't find this in the project documents.";

export interface Citation {
  index: number;
  chunkId: string;
  documentId: string;
  filename: string;
  snippet: string;
  similarity: number;
}

interface ComposedAnswer {
  answer: string;
  citations: Citation[];
}

@Injectable()
export class AssistantService {
  private readonly logger = new Logger(AssistantService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly projects: ProjectsService,
    private readonly retrieval: RetrievalService,
    private readonly chat: ChatService,
    private readonly config: ConfigService,
  ) {}

  async query(
    userId: string,
    projectId: string,
    dto: { question: string; conversationId?: string },
  ) {
    const project = await this.projects.get(userId, projectId);
    const trimmed = dto.question.trim();
    if (!trimmed) {
      throw new BadRequestException('Question cannot be empty');
    }

    const conversation = await this.resolveConversation(
      userId,
      projectId,
      project.orgId,
      trimmed,
      dto.conversationId,
    );

    await this.prisma.message.create({
      data: {
        conversationId: conversation.id,
        role: 'USER',
        content: trimmed,
      },
    });

    const chunks = await this.retrieval.retrieve(projectId, trimmed, this.topK());
    const relevant = chunks.filter(
      (chunk) => Number(chunk.similarity) >= this.minScore(),
    );
    const { answer, citations } = await this.composeAnswer(trimmed, relevant);

    const message = await this.prisma.message.create({
      data: {
        conversationId: conversation.id,
        role: 'ASSISTANT',
        content: answer,
        citations: citations as unknown as Prisma.InputJsonValue,
      },
    });
    await this.prisma.conversation.update({
      where: { id: conversation.id },
      data: { updatedAt: new Date() },
    });

    return {
      conversationId: conversation.id,
      messageId: message.id,
      answer,
      citations,
    };
  }

  async listConversations(userId: string, projectId: string) {
    await this.projects.get(userId, projectId);
    return this.prisma.conversation.findMany({
      where: { projectId, userId },
      orderBy: { updatedAt: 'desc' },
    });
  }

  async getConversation(userId: string, conversationId: string) {
    const conversation = await this.getOwnedConversation(userId, conversationId);
    const messages = await this.prisma.message.findMany({
      where: { conversationId },
      orderBy: { createdAt: 'asc' },
    });
    return { ...conversation, messages };
  }

  async removeConversation(userId: string, conversationId: string) {
    await this.getOwnedConversation(userId, conversationId);
    await this.prisma.conversation.delete({ where: { id: conversationId } });
    return { success: true };
  }

  private async composeAnswer(
    question: string,
    chunks: RetrievedChunk[],
  ): Promise<ComposedAnswer> {
    if (chunks.length === 0) {
      return { answer: NOT_FOUND_ANSWER, citations: [] };
    }
    if (!this.chat.enabled) {
      return this.extractiveAnswer(chunks);
    }
    try {
      return await this.generativeAnswer(question, chunks);
    } catch (error) {
      this.logger.error(
        `Chat completion failed, using extractive fallback: ${
          (error as Error)?.message ?? error
        }`,
      );
      return this.extractiveAnswer(chunks);
    }
  }

  private async generativeAnswer(
    question: string,
    chunks: RetrievedChunk[],
  ): Promise<ComposedAnswer> {
    const citations = this.buildCitations(chunks);
    const context = chunks
      .map((chunk, i) => `[${i + 1}] ${chunk.filename}\n${chunk.content}`)
      .join('\n\n');
    const system = [
      'You are an assistant for a project management system.',
      'Answer ONLY using the numbered context provided by the user.',
      `If the context does not contain the answer, reply exactly: "${NOT_FOUND_ANSWER}"`,
      'Cite sources inline as [n] using the context numbers.',
      'Be concise and factual. Never invent details.',
    ].join(' ');
    const user = `Context:\n${context}\n\nQuestion: ${question}`;

    const answer = await this.chat.complete([
      { role: 'system', content: system },
      { role: 'user', content: user },
    ]);
    return { answer: answer || NOT_FOUND_ANSWER, citations };
  }

  private extractiveAnswer(chunks: RetrievedChunk[]): ComposedAnswer {
    const top = chunks.slice(0, 3);
    const citations = this.buildCitations(top);
    const body = top
      .map((chunk, i) => `[${i + 1}] ${chunk.filename}: ${truncate(chunk.content, 500)}`)
      .join('\n\n');
    return {
      answer: `No chat model is configured, so here are the most relevant excerpts from the project documents:\n\n${body}`,
      citations,
    };
  }

  private buildCitations(chunks: RetrievedChunk[]): Citation[] {
    return chunks.map((chunk, i) => ({
      index: i + 1,
      chunkId: chunk.id,
      documentId: chunk.documentId,
      filename: chunk.filename,
      snippet: truncate(chunk.content, 300),
      similarity: Number(Number(chunk.similarity).toFixed(4)),
    }));
  }

  private async resolveConversation(
    userId: string,
    projectId: string,
    orgId: string,
    question: string,
    conversationId?: string,
  ) {
    if (conversationId) {
      return this.getOwnedConversation(userId, conversationId, projectId);
    }
    return this.prisma.conversation.create({
      data: {
        projectId,
        orgId,
        userId,
        title: question.slice(0, 100),
      },
    });
  }

  private async getOwnedConversation(
    userId: string,
    conversationId: string,
    projectId?: string,
  ) {
    const conversation = await this.prisma.conversation.findUnique({
      where: { id: conversationId },
    });
    if (
      !conversation ||
      conversation.userId !== userId ||
      (projectId && conversation.projectId !== projectId)
    ) {
      throw new NotFoundException('Conversation not found');
    }
    await this.projects.get(userId, conversation.projectId);
    return conversation;
  }

  private topK(): number {
    const raw = Number(this.config.get<string>('RAG_TOP_K') ?? '6');
    return Number.isFinite(raw) ? Math.max(1, Math.min(20, Math.floor(raw))) : 6;
  }

  private minScore(): number {
    const configured = Number(this.config.get<string>('RAG_MIN_SCORE'));
    if (this.config.get<string>('RAG_MIN_SCORE') && Number.isFinite(configured)) {
      return configured;
    }
    return this.chat.enabled ? 0.1 : 0.05;
  }
}

function truncate(value: string, max: number): string {
  const normalized = value.replace(/\s+/g, ' ').trim();
  return normalized.length <= max ? normalized : `${normalized.slice(0, max)}…`;
}
