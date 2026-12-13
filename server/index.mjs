/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

// Minimal Gemini proxy. Holds GEMINI_API_KEY server-side; the browser only
// ever talks to /api/gemini/*. In production it also serves the built ./dist.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { GoogleGenAI, Modality } from '@google/genai';

const PORT = Number(process.env.PORT || 8787);
const HOST = process.env.HOST || '127.0.0.1';
const MAX_BODY_BYTES = 25 * 1024 * 1024; // base64 images; request size limit
const MODEL = 'gemini-2.5-flash-image-preview';
const DIST = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');

const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey) {
  console.error('GEMINI_API_KEY is not set in the server environment. Gemini endpoints will return 500.');
}
const ai = apiKey ? new GoogleGenAI({ apiKey }) : null;

const PROMPTS = {
  modelImage:
    "You are an expert fashion photographer AI. Transform the person in this image into a full-body fashion model photo suitable for an e-commerce website. The background must be a clean, neutral studio backdrop (light gray, #f0f0f0). The person should have a neutral, professional model expression. Preserve the person's identity, unique features, and body type, but place them in a standard, relaxed standing model pose. The final image must be photorealistic. Return ONLY the final image.",
  accessory:
    "You are an expert virtual try-on AI. You will be given a 'model image' and a 'garment image' which is an accessory. Your task is to ADD the accessory to the person in the 'model image' without changing their existing clothes. The person's face, hair, body shape, pose, and existing clothing MUST remain unchanged. The background must also be preserved. Realistically fit the accessory onto the person. Return ONLY the final, edited image.",
  garment: `You are an expert virtual try-on AI. You will be given a 'model image' and a 'garment image'. Your task is to create a new photorealistic image where the person from the 'model image' is wearing the clothing from the 'garment image'.

**Crucial Rules:**
1.  **Garment Replacement:** You MUST completely REMOVE and REPLACE the corresponding clothing item (e.g., replace a shirt with the new top, or pants with the new bottoms) worn by the person in the 'model image' with the new garment. No part of the original corresponding clothing should be visible. Other clothing items should be preserved if they don't conflict with the new garment.
2.  **Preserve the Model:** The person's face, hair, body shape, and pose from the 'model image' MUST remain unchanged.
3.  **Preserve the Background:** The entire background from the 'model image' MUST be preserved perfectly.
4.  **Apply the Garment:** Realistically fit the new garment onto the person. It should adapt to their pose with natural folds, shadows, and lighting consistent with the original scene.
5.  **Output:** Return ONLY the final, edited image. Do not include any text.`,
  pose: (instruction) =>
    `You are an expert fashion photographer AI. Take this image and regenerate it from a different perspective. The person, clothing, and background style must remain identical. The new perspective should be: "${instruction}". Return ONLY the final image.`,
};

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export const toPart = (dataUrl) => {
  if (typeof dataUrl !== 'string') throw new HttpError(400, 'Expected an image data URL.');
  const m = /^data:(image\/[a-zA-Z0-9.+-]+);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!m) throw new HttpError(400, 'Invalid image data URL.');
  return { inlineData: { mimeType: m[1], data: m[2] } };
};

export const extractImage = (response) => {
  if (response.promptFeedback?.blockReason) {
    const { blockReason, blockReasonMessage } = response.promptFeedback;
    throw new HttpError(422, `Request was blocked. Reason: ${blockReason}. ${blockReasonMessage || ''}`);
  }
  for (const candidate of response.candidates ?? []) {
    const part = candidate.content?.parts?.find((p) => p.inlineData);
    if (part?.inlineData) return `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
  }
  const finishReason = response.candidates?.[0]?.finishReason;
  if (finishReason && finishReason !== 'STOP') {
    throw new HttpError(422, `Image generation stopped unexpectedly. Reason: ${finishReason}. This often relates to safety settings.`);
  }
  const text = response.text?.trim();
  throw new HttpError(
    422,
    'The AI model did not return an image. ' +
      (text ? `The model responded with text: "${text}"` : 'This can happen due to safety filters or if the request is too complex. Please try a different image.'),
  );
};

const generate = async (parts) => {
  if (!ai) throw new HttpError(500, 'Server is missing GEMINI_API_KEY.');
  const response = await ai.models.generateContent({
    model: MODEL,
    contents: { parts },
    config: { responseModalities: [Modality.IMAGE, Modality.TEXT] },
  });
  return extractImage(response);
};

export const routes = {
  '/api/gemini/model-image': async (b) => generate([toPart(b.userImage), { text: PROMPTS.modelImage }]),
  '/api/gemini/try-on': async (b) => {
    if (typeof b.category !== 'string' || b.category.length > 32) throw new HttpError(400, 'Invalid category.');
    const prompt = b.category === 'accessory' ? PROMPTS.accessory : PROMPTS.garment;
    return generate([toPart(b.modelImage), toPart(b.garmentImage), { text: prompt }]);
  },
  '/api/gemini/pose': async (b) => {
    if (typeof b.poseInstruction !== 'string' || !b.poseInstruction.trim() || b.poseInstruction.length > 300) {
      throw new HttpError(400, 'Invalid pose instruction.');
    }
    return generate([toPart(b.image), { text: PROMPTS.pose(b.poseInstruction) }]);
  },
};

const readJson = (req) =>
  new Promise((resolve, reject) => {
    const declared = Number(req.headers['content-length'] || 0);
    if (declared > MAX_BODY_BYTES) return reject(new HttpError(413, 'Request too large.'));
    const chunks = [];
    let size = 0;
    req.on('data', (c) => {
      size += c.length;
      if (size > MAX_BODY_BYTES) {
        reject(new HttpError(413, 'Request too large.'));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(new HttpError(400, 'Invalid JSON body.'));
      }
    });
    req.on('error', reject);
  });

const sendJson = (res, status, body) => {
  res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(body));
};

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp',
  '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.map': 'application/json',
};

const serveStatic = async (req, res) => {
  const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  let file = path.join(DIST, pathname === '/' ? 'index.html' : pathname);
  if (!file.startsWith(DIST + path.sep) && file !== DIST) return sendJson(res, 403, { error: 'Forbidden' });
  let data;
  try {
    data = await readFile(file);
  } catch {
    try {
      file = path.join(DIST, 'index.html'); // SPA fallback
      data = await readFile(file);
    } catch {
      return sendJson(res, 404, { error: 'Not found. Run `npm run build` first.' });
    }
  }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
  res.end(data);
};

export const server = http.createServer(async (req, res) => {
  try {
    const { pathname } = new URL(req.url, 'http://localhost');
    if (pathname.startsWith('/api/')) {
      const handler = routes[pathname];
      if (!handler) throw new HttpError(404, 'Unknown endpoint.');
      if (req.method !== 'POST') throw new HttpError(405, 'Use POST.');
      const body = await readJson(req);
      return sendJson(res, 200, { image: await handler(body) });
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') throw new HttpError(405, 'Method not allowed.');
    return await serveStatic(req, res);
  } catch (err) {
    if (err instanceof HttpError) return sendJson(res, err.status, { error: err.message });
    // Log only the message; never request bodies or the key.
    console.error('Gemini request failed:', err?.message ?? 'unknown error');
    return sendJson(res, 502, { error: 'Upstream Gemini request failed.' });
  }
});

// Only listen when run directly (`node server/index.mjs`), so tests can import the helpers.
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  server.listen(PORT, HOST, () => console.log(`fit-check server listening on http://${HOST}:${PORT}`));
}
