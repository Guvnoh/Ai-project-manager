import { Module } from '@nestjs/common';
import { AiModule } from '../ai/ai.module';
import { ProjectsModule } from '../projects/projects.module';
import { AssistantController } from './assistant.controller';
import { AssistantService } from './assistant.service';
import { RetrievalService } from './retrieval.service';

@Module({
  imports: [ProjectsModule, AiModule],
  controllers: [AssistantController],
  providers: [AssistantService, RetrievalService],
  exports: [AssistantService, RetrievalService],
})
export class AssistantModule {}
