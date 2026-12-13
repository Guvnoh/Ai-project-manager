export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export abstract class ChatService {
  abstract readonly enabled: boolean;
  abstract complete(messages: ChatMessage[]): Promise<string>;
}
