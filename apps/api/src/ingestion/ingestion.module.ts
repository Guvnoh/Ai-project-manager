import { Module } from '@nestjs/common';
import { AiModule } from '../ai/ai.module';
import { IngestionService } from './ingestion.service';
import { TextExtractorService } from './text-extractor.service';

@Module({
  imports: [AiModule],
  providers: [IngestionService, TextExtractorService],
  exports: [IngestionService],
})
export class IngestionModule {}
