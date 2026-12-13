import { Injectable } from '@nestjs/common';
import { ChatService } from './chat.service';

/**
 * Used when no chat API key is configured. The assistant service falls back to
 * an extractive answer assembled from retrieved chunks.
 */
@Injectable()
export class DisabledChatProvider extends ChatService {
  readonly enabled = false;

  complete(): Promise<string> {
    return Promise.reject(new Error('Chat provider is not configured'));
  }
}
