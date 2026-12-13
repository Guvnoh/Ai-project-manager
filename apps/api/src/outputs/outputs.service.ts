import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { AiOutputType, OrgRole, Prisma } from '@prisma/client';
import { ChatService } from '../ai/chat.service';
import { RetrievedChunk, RetrievalService } from '../assistant/retrieval.service';
import { OrganizationsService } from '../organizations/organizations.service';
import { PrismaService } from '../prisma/prisma.service';
import { ProjectsService } from '../projects/projects.service';
import {
  normalizeModelContent,
  parseJsonObject,
  scaffoldContent,
  toSources,
} from './output-builders';
import {
  AiOutputContent,
  GENERATION_SYSTEM_PROMPT,
  isAiOutputType,
  OUTPUT_LABELS,
  OUTPUT_QUERIES,
  OUTPUT_SCHEMA_HINTS,
  OutputSource,
} from './output-content';

const WRITER_ROLES: OrgRole[] = [OrgRole.OWNER, OrgRole.ADMIN, OrgRole.MEMBER];

@Injectable()
export class OutputsService {
  private readonly logger = new Logger(OutputsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly projects: ProjectsService,
    private readonly organizations: OrganizationsService,
    private readonly retrieval: RetrievalService,
    private readonly chat: ChatService,
  ) {}

  async generate(userId: string, projectId: string, type: AiOutputType) {
    const project = await this.projects.get(userId, projectId);
    await this.organizations.requireRole(userId, project.orgId, WRITER_ROLES);

    const chunks = await this.retrieval.retrieve(
      projectId,
      OUTPUT_QUERIES[type],
      6,
    );
    const sources = toSources(chunks);
    const content = await this.build(project.name, type, chunks, sources);

    return this.prisma.aiOutput.create({
      data: {
        projectId,
        orgId: project.orgId,
        type,
        content: content as unknown as Prisma.InputJsonValue,
        createdById: userId,
      },
    });
  }

  async list(userId: string, projectId: string, type?: string) {
    await this.projects.get(userId, projectId);

    const where: Prisma.AiOutputWhereInput = { projectId };
    if (type) {
      if (!isAiOutputType(type)) {
        throw new BadRequestException(`Invalid output type: ${type}`);
      }
      where.type = type;
    }

    return this.prisma.aiOutput.findMany({
      where,
      orderBy: { createdAt: 'desc' },
    });
  }

  async get(userId: string, outputId: string) {
    const output = await this.prisma.aiOutput.findUnique({
      where: { id: outputId },
    });
    if (!output) {
      throw new NotFoundException('Output not found');
    }
    await this.projects.get(userId, output.projectId);
    return output;
  }

  async update(
    userId: string,
    outputId: string,
    content: Record<string, unknown>,
  ) {
    await this.getForWrite(userId, outputId);
    return this.prisma.aiOutput.update({
      where: { id: outputId },
      data: { content: content as unknown as Prisma.InputJsonValue },
    });
  }

  async remove(userId: string, outputId: string) {
    await this.getForWrite(userId, outputId);
    await this.prisma.aiOutput.delete({ where: { id: outputId } });
    return { success: true };
  }

  private async build(
    projectName: string,
    type: AiOutputType,
    chunks: RetrievedChunk[],
    sources: OutputSource[],
  ): Promise<AiOutputContent> {
    if (!this.chat.enabled) {
      return scaffoldContent(projectName, type, sources);
    }

    try {
      const context = chunks
        .map((chunk, index) => `[${index + 1}] ${chunk.filename}\n${chunk.content}`)
        .join('\n\n');
      const user = [
        `Project: ${projectName}`,
        `Output: ${OUTPUT_LABELS[type]}`,
        `Return JSON matching: ${OUTPUT_SCHEMA_HINTS[type]}`,
        '',
        'Context:',
        context || '(no indexed documents)',
      ].join('\n');
      const raw = await this.chat.complete([
        { role: 'system', content: GENERATION_SYSTEM_PROMPT },
        { role: 'user', content: user },
      ]);
      const parsed = parseJsonObject(raw);
      return normalizeModelContent(projectName, type, parsed, sources);
    } catch (error) {
      this.logger.error(
        `Output generation failed for ${type}, using scaffold: ${
          (error as Error)?.message ?? error
        }`,
      );
      return scaffoldContent(projectName, type, sources);
    }
  }

  private async getForWrite(userId: string, outputId: string) {
    const output = await this.prisma.aiOutput.findUnique({
      where: { id: outputId },
    });
    if (!output) {
      throw new NotFoundException('Output not found');
    }
    const project = await this.projects.get(userId, output.projectId);
    await this.organizations.requireRole(userId, project.orgId, WRITER_ROLES);
    return output;
  }
}
