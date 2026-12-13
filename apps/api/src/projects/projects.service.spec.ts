import { ForbiddenException } from '@nestjs/common';
import { OrgRole, ProjectStatus } from '@prisma/client';
import { ProjectsService } from './projects.service';

describe('ProjectsService', () => {
  let service: ProjectsService;
  let prisma: any;
  let organizations: any;

  beforeEach(() => {
    prisma = {
      project: {
        create: jest.fn(),
        findMany: jest.fn(),
        findUnique: jest.fn(),
        update: jest.fn(),
      },
      projectMember: {
        findMany: jest.fn(),
        upsert: jest.fn(),
        deleteMany: jest.fn(),
      },
      membership: { findUnique: jest.fn() },
    };
    organizations = {
      getMembership: jest.fn(),
      requireRole: jest.fn(),
    };
    service = new ProjectsService(prisma, organizations);
  });

  describe('create', () => {
    it('creates a project and adds the creator as a member', async () => {
      organizations.getMembership.mockResolvedValue({ role: OrgRole.MEMBER });
      prisma.project.create.mockResolvedValue({ id: 'p1' });

      await service.create('u1', 'o1', { name: 'Bridge' });

      expect(prisma.project.create).toHaveBeenCalledWith({
        data: {
          orgId: 'o1',
          name: 'Bridge',
          description: null,
          members: {
            create: { userId: 'u1', orgId: 'o1', role: OrgRole.OWNER },
          },
        },
        include: { members: true },
      });
    });

    it('rejects viewers', async () => {
      organizations.getMembership.mockResolvedValue({ role: OrgRole.VIEWER });

      await expect(
        service.create('u1', 'o1', { name: 'Bridge' }),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(prisma.project.create).not.toHaveBeenCalled();
    });
  });

  describe('get (workspace isolation)', () => {
    it('rejects a user who is not in the project organisation', async () => {
      prisma.project.findUnique.mockResolvedValue({
        id: 'p1',
        orgId: 'o-other',
      });
      organizations.getMembership.mockRejectedValue(
        new ForbiddenException('Not a member'),
      );

      await expect(service.get('u1', 'p1')).rejects.toBeInstanceOf(
        ForbiddenException,
      );
    });

    it('throws when the project does not exist', async () => {
      prisma.project.findUnique.mockResolvedValue(null);

      await expect(service.get('u1', 'missing')).rejects.toThrow(
        'Project not found',
      );
    });
  });

  describe('list', () => {
    it('only lists projects within the organisation', async () => {
      organizations.getMembership.mockResolvedValue({ role: OrgRole.MEMBER });
      prisma.project.findMany.mockResolvedValue([]);

      await service.list('u1', 'o1');

      expect(prisma.project.findMany).toHaveBeenCalledWith({
        where: { orgId: 'o1' },
        orderBy: { createdAt: 'desc' },
      });
    });

    it('filters by status when provided', async () => {
      organizations.getMembership.mockResolvedValue({ role: OrgRole.MEMBER });
      prisma.project.findMany.mockResolvedValue([]);

      await service.list('u1', 'o1', 'ARCHIVED');

      expect(prisma.project.findMany).toHaveBeenCalledWith({
        where: { orgId: 'o1', status: ProjectStatus.ARCHIVED },
        orderBy: { createdAt: 'desc' },
      });
    });

    it('rejects an invalid status filter', async () => {
      organizations.getMembership.mockResolvedValue({ role: OrgRole.MEMBER });

      await expect(service.list('u1', 'o1', 'BOGUS')).rejects.toThrow(
        'Invalid status',
      );
    });
  });

  describe('archive', () => {
    it('requires a manager role', async () => {
      prisma.project.findUnique.mockResolvedValue({ id: 'p1', orgId: 'o1' });
      organizations.getMembership.mockResolvedValue({ role: OrgRole.MEMBER });
      organizations.requireRole.mockRejectedValue(
        new ForbiddenException('Insufficient permissions'),
      );

      await expect(service.archive('u1', 'p1')).rejects.toBeInstanceOf(
        ForbiddenException,
      );
      expect(prisma.project.update).not.toHaveBeenCalled();
    });
  });
});
