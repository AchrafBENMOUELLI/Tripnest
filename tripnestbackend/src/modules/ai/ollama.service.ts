import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';

/** How long the model stays loaded after a request: loading it again takes up to a minute or two. */
const KEEP_ALIVE = '30m';

/**
 * A free AI model running on this machine with Ollama (https://ollama.com), never a paid API.
 * Off when OLLAMA_URL is empty (tests, CI, or no Ollama installed): callers then get a 503.
 */
@Injectable()
export class OllamaService {
  private readonly logger = new Logger('Ollama');

  /**
   * Asks the model for JSON that follows `schema` (Ollama's structured outputs), and returns it parsed.
   * temperature 0 by default (same question, same answer); a little more gives a second try a different answer.
   * The result still needs checking: a small model can return values that fit the schema but make no sense.
   */
  async json(system: string, prompt: string, schema: object, { temperature = 0 } = {}): Promise<unknown> {
    const url = process.env.OLLAMA_URL;
    if (!url) throw new ServiceUnavailableException('AI search is turned off (no OLLAMA_URL)');
    try {
      const res = await fetch(`${url}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: process.env.OLLAMA_MODEL ?? 'llama3.2',
          stream: false,
          format: schema,
          keep_alive: KEEP_ALIVE,
          options: { temperature }, // 0: the same question always gets the same answer
          messages: [
            { role: 'system', content: system },
            { role: 'user', content: prompt },
          ],
        }),
        // A cold start loads the model into memory first, which can take a minute or two.
        signal: AbortSignal.timeout(Number(process.env.OLLAMA_TIMEOUT_MS) || 180_000),
      });
      if (!res.ok) throw new Error(`Ollama answered ${res.status}: ${await res.text()}`);
      const body = (await res.json()) as { message?: { content?: string } };
      return JSON.parse(body.message?.content ?? '');
    } catch (e) {
      this.logger.warn(`AI request failed: ${(e as Error).message}`);
      throw new ServiceUnavailableException("AI search isn't available right now");
    }
  }
}
