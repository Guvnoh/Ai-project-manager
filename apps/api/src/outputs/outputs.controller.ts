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
import { GenerateOutputDto } from './dto/generate-output.dto';
import { UpdateOutputDto } from './dto/update-output.dto';
import { OutputsService } from './outputs.service';

@Controller()
@UseGuards(JwtAuthGuard)
export class OutputsController {
  constructor(private readonly outputs: OutputsService) {}

  @Post('projects/:projectId/outputs')
  generate(
    @CurrentUser() user: AuthUser,
    @Param('projectId') projectId: string,
    @Body() dto: GenerateOutputDto,
  ) {
    return this.outputs.generate(user.id, projectId, dto.type);
  }

  @Get('projects/:projectId/outputs')
  list(
    @CurrentUser() user: AuthUser,
    @Param('projectId') projectId: string,
    @Query('type') type?: string,
  ) {
    return this.outputs.list(user.id, projectId, type);
  }

  @Get('outputs/:outputId')
  get(
    @CurrentUser() user: AuthUser,
    @Param('outputId') outputId: string,
  ) {
    return this.outputs.get(user.id, outputId);
  }

  @Patch('outputs/:outputId')
  update(
    @CurrentUser() user: AuthUser,
    @Param('outputId') outputId: string,
    @Body() dto: UpdateOutputDto,
  ) {
    return this.outputs.update(user.id, outputId, dto.content);
  }

  @Delete('outputs/:outputId')
  remove(
    @CurrentUser() user: AuthUser,
    @Param('outputId') outputId: string,
  ) {
    return this.outputs.remove(user.id, outputId);
  }
}
