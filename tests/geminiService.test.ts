import { describe, it, expect, vi, afterEach } from 'vitest';
import { generatePoseVariation } from '../services/geminiService';

afterEach(() => vi.unstubAllGlobals());

const stubFetch = (status: number, body: unknown) => {
  const fetchMock = vi.fn(async () =>
    new Response(typeof body === 'string' ? body : JSON.stringify(body), { status }),
  );
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
};

describe('geminiService client', () => {
  it('posts to the proxy and returns the image', async () => {
    const fetchMock = stubFetch(200, { image: 'data:image/png;base64,abc' });
    await expect(generatePoseVariation('data:image/png;base64,xyz', 'Side profile')).resolves.toBe('data:image/png;base64,abc');
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('/api/gemini/pose');
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body as string)).toEqual({ image: 'data:image/png;base64,xyz', poseInstruction: 'Side profile' });
  });

  it('surfaces the server error message', async () => {
    stubFetch(422, { error: 'Request was blocked.' });
    await expect(generatePoseVariation('x', 'y')).rejects.toThrow('Request was blocked.');
  });

  it('falls back to the status code on non-JSON responses', async () => {
    stubFetch(502, '<html>bad gateway</html>');
    await expect(generatePoseVariation('x', 'y')).rejects.toThrow('Request failed (502).');
  });
});
