import { AiOutputType } from '@prisma/client';
import { IsEnum } from 'class-validator';

export class GenerateOutputDto {
  @IsEnum(AiOutputType)
  type!: AiOutputType;
}
