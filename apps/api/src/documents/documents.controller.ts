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
import { DocumentsService } from './documents.service';
import { PresignUploadDto } from './dto/presign-upload.dto';
import { UpdateDocumentDto } from './dto/update-document.dto';

@Controller()
@UseGuards(JwtAuthGuard)
export class DocumentsController {
  constructor(private readonly documents: DocumentsService) {}

  @Post('projects/:projectId/documents/presign')
  presignUpload(
    @CurrentUser() user: AuthUser,
    @Param('projectId') projectId: string,
    @Body() dto: PresignUploadDto,
  ) {
    return this.documents.presignUpload(user.id, projectId, dto);
  }

  @Post('projects/:projectId/documents/:documentId/complete')
  complete(
    @CurrentUser() user: AuthUser,
    @Param('projectId') projectId: string,
    @Param('documentId') documentId: string,
  ) {
    return this.documents.complete(user.id, projectId, documentId);
  }

  @Get('projects/:projectId/documents')
  list(
    @CurrentUser() user: AuthUser,
    @Param('projectId') projectId: string,
    @Query('category') category?: string,
  ) {
    return this.documents.list(user.id, projectId, category);
  }

  @Get('documents/:documentId')
  getOne(
    @CurrentUser() user: AuthUser,
    @Param('documentId') documentId: string,
  ) {
    return this.documents.getOne(user.id, documentId);
  }

  @Get('documents/:documentId/download-url')
  downloadUrl(
    @CurrentUser() user: AuthUser,
    @Param('documentId') documentId: string,
  ) {
    return this.documents.downloadUrl(user.id, documentId);
  }

  @Get('documents/:documentId/chunks')
  listChunks(
    @CurrentUser() user: AuthUser,
    @Param('documentId') documentId: string,
  ) {
    return this.documents.listChunks(user.id, documentId);
  }

  @Post('documents/:documentId/reprocess')
  reprocess(
    @CurrentUser() user: AuthUser,
    @Param('documentId') documentId: string,
  ) {
    return this.documents.reprocess(user.id, documentId);
  }

  @Patch('documents/:documentId')
  update(
    @CurrentUser() user: AuthUser,
    @Param('documentId') documentId: string,
    @Body() dto: UpdateDocumentDto,
  ) {
    return this.documents.update(user.id, documentId, dto);
  }

  @Delete('documents/:documentId')
  remove(
    @CurrentUser() user: AuthUser,
    @Param('documentId') documentId: string,
  ) {
    return this.documents.remove(user.id, documentId);
  }
}
