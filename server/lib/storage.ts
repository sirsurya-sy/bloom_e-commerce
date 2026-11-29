import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { put } from '@vercel/blob';

export const ALLOWED_IMAGE_MIME = new Set(['image/jpeg', 'image/png', 'image/webp']);
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024; // 4 MB (under Vercel 4.5 MB limit)

export interface StorageAdapter {
  uploadImage(params: { bytes: Buffer; mime: string; originalName: string }): Promise<{ url: string }>;
}

export function hasVercelBlobConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
  return Boolean(env.BLOB_READ_WRITE_TOKEN || env.BLOB_STORE_ID);
}

export function detectImageMime(bytes: Buffer): 'image/jpeg' | 'image/png' | 'image/webp' | null {
  if (bytes.length < 12) return null;
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return 'image/png';
  }
  if (
    bytes.subarray(0, 4).toString('ascii') === 'RIFF' &&
    bytes.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }
  return null;
}

function extForMime(mime: string): string {
  if (mime === 'image/png') return '.png';
  if (mime === 'image/webp') return '.webp';
  return '.jpg';
}

export function createVercelBlobStorage(token?: string): StorageAdapter {
  return {
    async uploadImage({ bytes, mime }) {
      const filename = `products/${Date.now()}-${crypto.randomBytes(6).toString('hex')}${extForMime(mime)}`;
      const blob = await put(filename, bytes, {
        access: 'public',
        contentType: mime,
        addRandomSuffix: false,
        ...(token ? { token } : {}),
      });
      return { url: blob.url };
    },
  };
}

export function createLocalDiskStorage(uploadDir: string): StorageAdapter {
  return {
    async uploadImage({ bytes, mime }) {
      await fs.mkdir(uploadDir, { recursive: true });
      const filename = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${extForMime(mime)}`;
      await fs.writeFile(path.join(uploadDir, filename), bytes);
      return { url: `/uploads/${filename}` };
    },
  };
}

export function createUnconfiguredStorage(): StorageAdapter {
  return {
    async uploadImage() {
      throw new Error('STORAGE_NOT_CONFIGURED');
    },
  };
}
