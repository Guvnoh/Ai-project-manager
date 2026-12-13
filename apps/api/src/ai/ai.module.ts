import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ChatService } from './chat.service';
import { DisabledChatProvider } from './disabled-chat.provider';
import { EmbeddingService } from './embedding.service';
import { LocalEmbeddingProvider } from './local-embedding.provider';
import { OpenAIChatProvider } from './openai-chat.provider';
import { OpenAIEmbeddingProvider } from './openai-embedding.provider';

function hasOpenAI(config: ConfigService): boolean {
  return (
    (config.get<string>('AI_PROVIDER') ?? 'local').toLowerCase() === 'openai' &&
    Boolean(config.get<string>('OPENAI_API_KEY'))
  );
}

@Module({
  providers: [
    {
      provide: EmbeddingService,
      inject: [ConfigService],
      useFactory: (config: ConfigService): EmbeddingService =>
        hasOpenAI(config)
          ? new OpenAIEmbeddingProvider(config)
          : new LocalEmbeddingProvider(),
    },
    {
      provide: ChatService,
      inject: [ConfigService],
      useFactory: (config: ConfigService): ChatService =>
        hasOpenAI(config)
          ? new OpenAIChatProvider(config)
          : new DisabledChatProvider(),
    },
  ],
  exports: [EmbeddingService, ChatService],
})
export class AiModule {}
