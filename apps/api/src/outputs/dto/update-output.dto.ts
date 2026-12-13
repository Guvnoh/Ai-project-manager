import { IsObject } from 'class-validator';

export class UpdateOutputDto {
  @IsObject()
  content!: Record<string, unknown>;
}
