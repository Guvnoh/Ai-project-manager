import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ChatMessage, ChatService } from './chat.service';

interface OpenAIChatResponse {
  choices: { message: { content: string } }[];
}

@Injectable()
export class OpenAIChatProvider extends ChatService {
  readonly enabled = true;
  private readonly apiKey: string;
  private readonly model: string;
  private readonly baseUrl: string;

  constructor(config: ConfigService) {
    super();
    this.apiKey = config.get<string>('OPENAI_API_KEY') ?? '';
    this.model = config.get<string>('OPENAI_CHAT_MODEL') ?? 'gpt-4o-mini';
    this.baseUrl =
      config.get<string>('OPENAI_BASE_URL') ?? 'https://api.openai.com/v1';
  }

  async complete(messages: ChatMessage[]): Promise<string> {
    const response = await fetch(`${this.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        model: this.model,
        messages,
        temperature: 0.2,
      }),
    });
    if (!response.ok) {
      const detail = await response.text();
      throw new Error(`OpenAI chat failed: ${response.status} ${detail}`);
    }
    const payload = (await response.json()) as OpenAIChatResponse;
    return payload.choices[0]?.message?.content?.trim() ?? '';
  }
}
