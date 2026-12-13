import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AuthUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AddProjectMemberDto } from './dto/add-project-member.dto';
import { CreateProjectDto } from './dto/create-project.dto';
import { UpdateProjectDto } from './dto/update-project.dto';
import { ProjectsService } from './projects.service';

@Controller()
@UseGuards(JwtAuthGuard)
export class ProjectsController {
  constructor(private readonly projects: ProjectsService) {}

  @Post('organizations/:orgId/projects')
  create(
    @CurrentUser() user: AuthUser,
    @Param('orgId') orgId: string,
    @Body() dto: CreateProjectDto,
  ) {
    return this.projects.create(user.id, orgId, dto);
  }

  @Get('organizations/:orgId/projects')
  list(
    @CurrentUser() user: AuthUser,
    @Param('orgId') orgId: string,
    @Query('status') status?: string,
  ) {
    return this.projects.list(user.id, orgId, status);
  }

  @Get('projects/:projectId')
  get(@CurrentUser() user: AuthUser, @Param('projectId') projectId: string) {
    return this.projects.get(user.id, projectId);
  }

  @Patch('projects/:projectId')
  update(
    @CurrentUser() user: AuthUser,
    @Param('projectId') projectId: string,
    @Body() dto: UpdateProjectDto,
  ) {
    return this.projects.update(user.id, projectId, dto);
  }

  @Post('projects/:projectId/archive')
  archive(@CurrentUser() user: AuthUser, @Param('projectId') projectId: string) {
    return this.projects.archive(user.id, projectId);
  }

  @Post('projects/:projectId/restore')
  restore(@CurrentUser() user: AuthUser, @Param('projectId') projectId: string) {
    return this.projects.restore(user.id, projectId);
  }

  @Get('projects/:projectId/members')
  members(
    @CurrentUser() user: AuthUser,
    @Param('projectId') projectId: string,
  ) {
    return this.projects.listMembers(user.id, projectId);
  }

  @Post('projects/:projectId/members')
  addMember(
    @CurrentUser() user: AuthUser,
    @Param('projectId') projectId: string,
    @Body() dto: AddProjectMemberDto,
  ) {
    return this.projects.addMember(user.id, projectId, dto.userId);
  }

  @Delete('projects/:projectId/members/:userId')
  removeMember(
    @CurrentUser() user: AuthUser,
    @Param('projectId') projectId: string,
    @Param('userId') userId: string,
  ) {
    return this.projects.removeMember(user.id, projectId, userId);
  }
}
