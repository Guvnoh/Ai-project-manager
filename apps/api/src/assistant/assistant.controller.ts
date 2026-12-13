import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { AuthUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AssistantService } from './assistant.service';
import { AssistantQueryDto } from './dto/assistant-query.dto';

@Controller()
@UseGuards(JwtAuthGuard)
export class AssistantController {
  constructor(private readonly assistant: AssistantService) {}

  @Post('projects/:projectId/assistant/query')
  query(
    @CurrentUser() user: AuthUser,
    @Param('projectId') projectId: string,
    @Body() dto: AssistantQueryDto,
  ) {
    return this.assistant.query(user.id, projectId, dto);
  }

  @Get('projects/:projectId/conversations')
  listConversations(
    @CurrentUser() user: AuthUser,
    @Param('projectId') projectId: string,
  ) {
    return this.assistant.listConversations(user.id, projectId);
  }

  @Get('conversations/:conversationId')
  getConversation(
    @CurrentUser() user: AuthUser,
    @Param('conversationId') conversationId: string,
  ) {
    return this.assistant.getConversation(user.id, conversationId);
  }

  @Delete('conversations/:conversationId')
  removeConversation(
    @CurrentUser() user: AuthUser,
    @Param('conversationId') conversationId: string,
  ) {
    return this.assistant.removeConversation(user.id, conversationId);
  }
}
