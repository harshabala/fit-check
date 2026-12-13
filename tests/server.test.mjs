import { describe, it, expect, afterAll } from 'vitest';
import { HttpError, toPart, extractImage, routes, server } from '../server/index.mjs';

const PNG = 'data:image/png;base64,iVBORw0KGgo=';

describe('toPart', () => {
  it('converts an image data URL to a Gemini inline part', () => {
    expect(toPart(PNG)).toEqual({ inlineData: { mimeType: 'image/png', data: 'iVBORw0KGgo=' } });
  });

  it.each([
    [undefined],
    [42],
    ['https://example.com/cat.png'],
    ['data:text/plain;base64,aGVsbG8='],
    ['data:image/png;base64,not base64!'],
  ])('rejects %s with a 400', (input) => {
    try {
      toPart(input);
      throw new Error('expected toPart to throw');
    } catch (err) {
      expect(err).toBeInstanceOf(HttpError);
      expect(err.status).toBe(400);
    }
  });
});

describe('extractImage', () => {
  it('returns the first inline image as a data URL', () => {
    const response = {
      candidates: [{ content: { parts: [{ text: 'here' }, { inlineData: { mimeType: 'image/jpeg', data: 'abc' } }] } }],
    };
    expect(extractImage(response)).toBe('data:image/jpeg;base64,abc');
  });

  it('throws 422 when the prompt is blocked', () => {
    expect(() => extractImage({ promptFeedback: { blockReason: 'SAFETY' } })).toThrow(/blocked.*SAFETY/);
  });

  it('throws 422 with the finish reason when generation stops early', () => {
    expect(() => extractImage({ candidates: [{ finishReason: 'IMAGE_SAFETY', content: { parts: [] } }] })).toThrow(
      /IMAGE_SAFETY/,
    );
  });

  it('includes model text when no image is returned', () => {
    try {
      extractImage({ candidates: [{ finishReason: 'STOP', content: { parts: [] } }], text: 'I cannot do that' });
      throw new Error('expected extractImage to throw');
    } catch (err) {
      expect(err.status).toBe(422);
      expect(err.message).toContain('I cannot do that');
    }
  });
});

describe('route input validation', () => {
  it('rejects a missing or oversized try-on category', async () => {
    await expect(routes['/api/gemini/try-on']({ modelImage: PNG, garmentImage: PNG })).rejects.toMatchObject({ status: 400 });
    await expect(
      routes['/api/gemini/try-on']({ modelImage: PNG, garmentImage: PNG, category: 'x'.repeat(33) }),
    ).rejects.toMatchObject({ status: 400 });
  });

  it.each([[''], ['   '], ['x'.repeat(301)], [undefined]])('rejects pose instruction %j', async (poseInstruction) => {
    await expect(routes['/api/gemini/pose']({ image: PNG, poseInstruction })).rejects.toMatchObject({ status: 400 });
  });

  it('rejects a non-image model photo before calling Gemini', async () => {
    await expect(routes['/api/gemini/model-image']({ userImage: 'nope' })).rejects.toMatchObject({ status: 400 });
  });
});

describe('HTTP server', () => {
  let base;
  const start = () =>
    new Promise((resolve) => {
      server.listen(0, '127.0.0.1', () => {
        base = `http://127.0.0.1:${server.address().port}`;
        resolve();
      });
    });
  afterAll(() => new Promise((resolve) => server.close(resolve)));

  it('returns 404 for unknown API endpoints and 405 for non-POST', async () => {
    await start();
    expect((await fetch(`${base}/api/nope`, { method: 'POST', body: '{}' })).status).toBe(404);
    expect((await fetch(`${base}/api/gemini/pose`)).status).toBe(405);
  });

  it('returns 400 for invalid JSON', async () => {
    const res = await fetch(`${base}/api/gemini/pose`, { method: 'POST', body: '{not json' });
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: 'Invalid JSON body.' });
  });

  it('returns 413 when the declared body is too large', async () => {
    const res = await fetch(`${base}/api/gemini/pose`, {
      method: 'POST',
      headers: { 'content-length': String(26 * 1024 * 1024) },
      body: '{}',
      duplex: 'half',
    }).catch((e) => e);
    // Node may refuse a mismatched content-length client-side; accept either outcome as long as nothing succeeds.
    if (res instanceof Response) expect(res.status).toBe(413);
  });

  it('blocks path traversal outside dist/', async () => {
    // An encoded slash survives URL normalisation, decodes to "/../package.json" and must be refused.
    const res = await fetch(`${base}/..%2fpackage.json`);
    expect(res.status).toBe(403);
    // "%2e%2e" is normalised away by the URL parser, so it must never return the repo's package.json.
    const res2 = await fetch(`${base}/%2e%2e/package.json`);
    expect(await res2.text()).not.toContain('"name": "fit-check"');
  });
});
