import assert from 'node:assert/strict';
import { test } from 'node:test';
import { detectImage } from '../src/image.ts';

const bytes = (...b: number[]) => new Uint8Array(b);
const ascii = (s: string) => [...s].map((c) => c.charCodeAt(0));

test('reconnaît JPEG, PNG et WebP par leurs octets', () => {
  assert.equal(detectImage(bytes(0xff, 0xd8, 0xff, 0xe0))?.mime, 'image/jpeg');
  assert.equal(detectImage(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a))?.ext, 'png');
  assert.equal(detectImage(bytes(...ascii('RIFF'), 0, 0, 0, 0, ...ascii('WEBP')))?.ext, 'webp');
});

test('refuse le reste (HTML, SVG, fichier vide)', () => {
  assert.equal(detectImage(bytes(...ascii('<html><script>'))), null);
  assert.equal(detectImage(bytes(...ascii('<svg xmlns='))), null);
  assert.equal(detectImage(bytes()), null);
  assert.equal(detectImage(bytes(...ascii('RIFF'), 0, 0, 0, 0, ...ascii('WAVE'))), null);
});
