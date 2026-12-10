import {
  ConflictException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { OrgRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateOrganizationDto } from './dto/create-organization.dto';

@Injectable()
export class OrganizationsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(userId: string, dto: CreateOrganizationDto) {
    const existing = await this.prisma.organization.findUnique({
      where: { slug: dto.slug },
    });
    if (existing) {
      throw new ConflictException('Organization slug already taken');
    }
    return this.prisma.organization.create({
      data: {
        name: dto.name,
        slug: dto.slug,
        memberships: { create: { userId, role: OrgRole.OWNER } },
      },
      include: { memberships: true },
    });
  }

  listForUser(userId: string) {
    return this.prisma.organization.findMany({
      where: { memberships: { some: { userId } } },
      include: { memberships: { where: { userId }, select: { role: true } } },
      orderBy: { createdAt: 'asc' },
    });
  }

  async getMembership(userId: string, orgId: string) {
    const membership = await this.prisma.membership.findUnique({
      where: { userId_orgId: { userId, orgId } },
    });
    if (!membership) {
      throw new ForbiddenException('Not a member of this organization');
    }
    return membership;
  }

  async listMembers(userId: string, orgId: string) {
    await this.getMembership(userId, orgId);
    return this.prisma.membership.findMany({
      where: { orgId },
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

  async requireRole(userId: string, orgId: string, allowed: OrgRole[]) {
    const membership = await this.getMembership(userId, orgId);
    if (!allowed.includes(membership.role)) {
      throw new ForbiddenException('Insufficient permissions');
    }
    return membership;
  }
}
