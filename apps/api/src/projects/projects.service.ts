import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { OrgRole, Prisma, ProjectStatus } from '@prisma/client';
import { OrganizationsService } from '../organizations/organizations.service';
import { PrismaService } from '../prisma/prisma.service';
import { CreateProjectDto } from './dto/create-project.dto';
import { UpdateProjectDto } from './dto/update-project.dto';

const MANAGER_ROLES: OrgRole[] = [OrgRole.OWNER, OrgRole.ADMIN];

@Injectable()
export class ProjectsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly organizations: OrganizationsService,
  ) {}

  async create(userId: string, orgId: string, dto: CreateProjectDto) {
    const membership = await this.organizations.getMembership(userId, orgId);
    this.assertCanWrite(membership.role);

    return this.prisma.project.create({
      data: {
        orgId,
        name: dto.name,
        description: dto.description ?? null,
        members: { create: { userId, orgId, role: OrgRole.OWNER } },
      },
      include: { members: true },
    });
  }

  async list(userId: string, orgId: string, status?: string) {
    await this.organizations.getMembership(userId, orgId);

    const where: Prisma.ProjectWhereInput = { orgId };
    if (status) {
      where.status = this.parseStatus(status);
    }

    return this.prisma.project.findMany({
      where,
      orderBy: { createdAt: 'desc' },
    });
  }

  get(userId: string, projectId: string) {
    return this.getProjectForUser(userId, projectId);
  }

  async update(userId: string, projectId: string, dto: UpdateProjectDto) {
    const project = await this.getProjectForUser(userId, projectId);
    const membership = await this.organizations.getMembership(
      userId,
      project.orgId,
    );
    this.assertCanWrite(membership.role);

    return this.prisma.project.update({
      where: { id: projectId },
      data: { name: dto.name, description: dto.description },
    });
  }

  archive(userId: string, projectId: string) {
    return this.setStatus(userId, projectId, ProjectStatus.ARCHIVED);
  }

  restore(userId: string, projectId: string) {
    return this.setStatus(userId, projectId, ProjectStatus.ACTIVE);
  }

  async listMembers(userId: string, projectId: string) {
    await this.getProjectForUser(userId, projectId);

    return this.prisma.projectMember.findMany({
      where: { projectId },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            fullName: true,
            emailVerified: true,
          },
        },
      },
      orderBy: { createdAt: 'asc' },
    });
  }

  async addMember(userId: string, projectId: string, targetUserId: string) {
    const project = await this.getProjectForUser(userId, projectId);
    await this.organizations.requireRole(userId, project.orgId, MANAGER_ROLES);

    const target = await this.prisma.membership.findUnique({
      where: {
        userId_orgId: { userId: targetUserId, orgId: project.orgId },
      },
    });
    if (!target) {
      throw new ForbiddenException(
        'User is not a member of this organization',
      );
    }

    return this.prisma.projectMember.upsert({
      where: { projectId_userId: { projectId, userId: targetUserId } },
      create: {
        projectId,
        userId: targetUserId,
        orgId: project.orgId,
        role: target.role,
      },
      update: { role: target.role },
    });
  }

  async removeMember(userId: string, projectId: string, targetUserId: string) {
    const project = await this.getProjectForUser(userId, projectId);
    await this.organizations.requireRole(userId, project.orgId, MANAGER_ROLES);

    await this.prisma.projectMember.deleteMany({
      where: { projectId, userId: targetUserId },
    });
    return { success: true };
  }

  private async getProjectForUser(userId: string, projectId: string) {
    const project = await this.prisma.project.findUnique({
      where: { id: projectId },
    });
    if (!project) {
      throw new NotFoundException('Project not found');
    }
    await this.organizations.getMembership(userId, project.orgId);
    return project;
  }

  private async setStatus(
    userId: string,
    projectId: string,
    status: ProjectStatus,
  ) {
    const project = await this.getProjectForUser(userId, projectId);
    await this.organizations.requireRole(userId, project.orgId, MANAGER_ROLES);

    return this.prisma.project.update({
      where: { id: projectId },
      data: { status },
    });
  }

  private parseStatus(status: string): ProjectStatus {
    if (status === ProjectStatus.ACTIVE) {
      return ProjectStatus.ACTIVE;
    }
    if (status === ProjectStatus.ARCHIVED) {
      return ProjectStatus.ARCHIVED;
    }
    throw new BadRequestException(`Invalid status: ${status}`);
  }

  private assertCanWrite(role: OrgRole): void {
    if (role === OrgRole.VIEWER) {
      throw new ForbiddenException('Viewers cannot modify projects');
    }
  }
}
