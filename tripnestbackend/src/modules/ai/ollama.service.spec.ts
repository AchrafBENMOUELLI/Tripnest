import { Logger, ServiceUnavailableException } from '@nestjs/common';
import { OllamaService } from './ollama.service.js';

/** The client for the free local model: what it sends to Ollama, and a clear 503 whenever it can't answer. */
const schema = { type: 'object', properties: { ok: { type: 'boolean' } } };
const ollamaAnswer = (content: string, status = 200) =>
  new Response(JSON.stringify({ message: { role: 'assistant', content } }), { status });

function setup(response: Response | Error) {
  const fetchMock = response instanceof Error ? vi.fn().mockRejectedValue(response) : vi.fn().mockResolvedValue(response);
  vi.stubGlobal('fetch', fetchMock);
  const warn = vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  return { ollama: new OllamaService(), fetchMock, warn };
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('OllamaService', () => {
  it('is off without OLLAMA_URL: a 503, and nothing is sent', async () => {
    vi.stubEnv('OLLAMA_URL', '');
    const { ollama, fetchMock } = setup(ollamaAnswer('{}'));
    await expect(ollama.json('system', 'prompt', schema)).rejects.toThrow(ServiceUnavailableException);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('asks the configured model for JSON following the schema, and returns it parsed', async () => {
    vi.stubEnv('OLLAMA_URL', 'http://ollama.test');
    vi.stubEnv('OLLAMA_MODEL', 'tiny-model');
    const { ollama, fetchMock } = setup(ollamaAnswer('{"ok":true}'));

    await expect(ollama.json('Be brief.', 'Hello', schema, { temperature: 0.6 })).resolves.toEqual({ ok: true });

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('http://ollama.test/api/chat');
    expect(JSON.parse(init.body as string)).toMatchObject({
      model: 'tiny-model',
      stream: false,
      format: schema,
      keep_alive: '30m', // stays loaded: the next request doesn't wait for a cold start
      options: { temperature: 0.6 },
      messages: [
        { role: 'system', content: 'Be brief.' },
        { role: 'user', content: 'Hello' },
      ],
    });
  });

  it('uses llama3.2 at temperature 0 by default', async () => {
    vi.stubEnv('OLLAMA_URL', 'http://ollama.test');
    vi.stubEnv('OLLAMA_MODEL', undefined);
    const { ollama, fetchMock } = setup(ollamaAnswer('{}'));
    await ollama.json('s', 'p', schema);
    expect(JSON.parse((fetchMock.mock.calls[0] as [string, RequestInit])[1].body as string)).toMatchObject({
      model: 'llama3.2',
      options: { temperature: 0 },
    });
  });

  it.each([
    ['Ollama is not running', new Error('connect ECONNREFUSED')],
    ['the model is missing', ollamaAnswer('model "llama3.2" not found', 404)],
    ['the answer is not JSON', ollamaAnswer('Sure! Here are your filters')],
  ])('answers 503 and logs a warning when %s', async (_case, response) => {
    vi.stubEnv('OLLAMA_URL', 'http://ollama.test');
    const { ollama, warn } = setup(response);
    await expect(ollama.json('s', 'p', schema)).rejects.toThrow(ServiceUnavailableException);
    expect(warn).toHaveBeenCalledOnce();
  });
});
