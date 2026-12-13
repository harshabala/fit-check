import { describe, it, expect } from 'vitest';
import { cn, getFriendlyErrorMessage } from '../lib/utils';

describe('getFriendlyErrorMessage', () => {
  it('prefixes the context to an Error message', () => {
    expect(getFriendlyErrorMessage(new Error('boom'), 'Failed to load')).toBe('Failed to load. boom');
  });

  it('handles strings and unknown values', () => {
    expect(getFriendlyErrorMessage('plain', 'Ctx')).toBe('Ctx. plain');
    expect(getFriendlyErrorMessage(undefined, 'Ctx')).toBe('Ctx. An unknown error occurred.');
  });

  it('extracts the MIME type from a nested Gemini JSON error', () => {
    const raw = JSON.stringify({ error: { message: 'Unsupported MIME type: image/heic' } });
    expect(getFriendlyErrorMessage(new Error(raw), 'Ctx')).toBe(
      "File type 'image/heic' is not supported. Please use a format like PNG, JPEG, or WEBP.",
    );
  });

  it('falls back to a generic unsupported-format message', () => {
    expect(getFriendlyErrorMessage('Unsupported MIME type somewhere', 'Ctx')).toMatch(/^Unsupported file format/);
  });
});

describe('cn', () => {
  it('merges conflicting Tailwind classes', () => {
    expect(cn('p-2', false && 'hidden', 'p-4')).toBe('p-4');
  });
});
