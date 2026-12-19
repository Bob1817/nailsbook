import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import sharp from 'sharp';
import { StorageService } from './storage.service';

describe('StorageService image variants', () => {
  it('压缩图片并生成高清、中图和缩略图', async () => {
    const taskDirectory = fs.mkdtempSync(
      path.join(os.tmpdir(), 'nailart-image-'),
    );
    const previousDirectory = process.cwd();
    process.chdir(taskDirectory);
    try {
      const source = await sharp({
        create: {
          width: 2400,
          height: 1600,
          channels: 3,
          background: '#ec4899',
        },
      })
        .png()
        .toBuffer();
      const config = {
        get: jest.fn((_key: string, fallback?: unknown) => fallback),
      };
      const service = new StorageService(config as never);
      expect(sharp.concurrency()).toBe(1);
      expect(sharp.cache().memory.max).toBe(0);

      const result = await service.uploadImage({
        buffer: source,
        mimetype: 'image/png',
        originalname: 'source.png',
        size: source.length,
      });

      expect(result).toEqual(
        expect.objectContaining({
          url: expect.stringMatching(/-medium\.webp$/),
          highUrl: expect.stringMatching(/-high\.webp$/),
          mediumUrl: expect.stringMatching(/-medium\.webp$/),
          thumbnailUrl: expect.stringMatching(/-thumb\.webp$/),
          bytesStored: expect.any(Number),
        }),
      );
      const thumbnail = await sharp(
        path.join(taskDirectory, result.thumbnailUrl),
      ).metadata();
      expect(thumbnail.width).toBeLessThanOrEqual(480);
      expect(thumbnail.format).toBe('webp');
    } finally {
      process.chdir(previousDirectory);
      fs.rmSync(taskDirectory, { recursive: true, force: true });
    }
  });

  it('删除本地子目录图片并忽略非法路径穿越', async () => {
    const taskDirectory = fs.mkdtempSync(
      path.join(os.tmpdir(), 'nailart-image-delete-'),
    );
    const previousDirectory = process.cwd();
    process.chdir(taskDirectory);
    try {
      const source = await sharp({
        create: {
          width: 600,
          height: 400,
          channels: 3,
          background: '#111827',
        },
      })
        .png()
        .toBuffer();
      const config = {
        get: jest.fn((_key: string, fallback?: unknown) => fallback),
      };
      const service = new StorageService(config as never);
      const uploaded = await service.uploadImage(
        {
          buffer: source,
          mimetype: 'image/png',
          originalname: 'work.png',
          size: source.length,
        },
        { prefix: 'works' },
      );

      const outsideFile = path.join(taskDirectory, 'outside.txt');
      fs.writeFileSync(outsideFile, 'keep');

      expect(uploaded.highUrl).toMatch(/^\/uploads\/works\/.+-high\.webp$/);
      expect(fs.existsSync(path.join(taskDirectory, uploaded.highUrl))).toBe(true);

      await service.deleteImageVariants([
        uploaded.highUrl,
        uploaded.mediumUrl,
        uploaded.thumbnailUrl,
        '/uploads/../outside.txt',
      ]);

      expect(fs.existsSync(path.join(taskDirectory, uploaded.highUrl))).toBe(false);
      expect(fs.existsSync(path.join(taskDirectory, uploaded.mediumUrl))).toBe(false);
      expect(fs.existsSync(path.join(taskDirectory, uploaded.thumbnailUrl))).toBe(false);
      expect(fs.existsSync(outsideFile)).toBe(true);
    } finally {
      process.chdir(previousDirectory);
      fs.rmSync(taskDirectory, { recursive: true, force: true });
    }
  });
});
