import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import OSS from 'ali-oss';
import sharp from 'sharp';
import { assertSafeImageBuffer } from '../security/image-magic.util';

const AUDIO_MIME_EXT: Record<string, string> = {
  'audio/mp4': '.m4a',
  'audio/x-m4a': '.m4a',
  'audio/m4a': '.m4a',
  'audio/aac': '.aac',
  'audio/mpeg': '.mp3',
  'audio/wav': '.wav',
};

export interface UploadFile {
  buffer: Buffer;
  mimetype: string;
  originalname?: string;
  size?: number;
}

/**
 * 图片存储服务。
 * - STORAGE_PROVIDER=oss（或配置了 OSS_BUCKET）时上传到阿里云 OSS，返回绝对 URL；
 * - 否则写入本地 uploads 目录，返回 /uploads/<file>（开发回退）。
 *
 * 环境变量（OSS）：
 *   STORAGE_PROVIDER=oss
 *   OSS_REGION=oss-cn-hangzhou
 *   OSS_BUCKET=your-bucket
 *   OSS_ACCESS_KEY_ID / OSS_ACCESS_KEY_SECRET
 *   OSS_ENDPOINT（可选，自定义/内网 endpoint）
 *   OSS_BASE_URL（可选，CDN/自定义域名，如 https://img.yourdomain.com）
 *   OSS_PREFIX（对象前缀，默认 images/）
 */
@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);
  private ossClient?: OSS;

  constructor(private readonly configService: ConfigService) {
    // 限制 sharp 缓存与线程并发，防止低内存容器（512MB 限制）在生成多尺寸变体时触发 OOM
    sharp.cache(false);
    sharp.concurrency(1);
  }

  private get useOss(): boolean {
    const provider = this.configService
      .get<string>('STORAGE_PROVIDER', '')
      .trim()
      .toLowerCase();
    return provider === 'oss' || !!this.configService.get<string>('OSS_BUCKET');
  }

  async uploadImage(
    file: UploadFile,
    options?: { prefix?: string },
  ): Promise<{
    url: string;
    highUrl: string;
    mediumUrl: string;
    thumbnailUrl: string;
    bytesStored: number;
    width: number | null;
    height: number | null;
  }> {
    if (!file || !file.buffer || file.buffer.length === 0) {
      throw new BadRequestException('请选择图片文件');
    }
    assertSafeImageBuffer(file.buffer);
    const prefix = options?.prefix ? options.prefix.replace(/^\/+|\/+$/g, '') + '/' : '';
    const baseName = `${prefix}${Date.now()}-${crypto.randomBytes(6).toString('hex')}`;
    // 串行生成多尺寸变体，避免低内存容器（512MB）同时持有 4 份解码像素缓冲区触发 OOM
    const { width, height } = await this.readImageSize(file.buffer);
    const high = await this.optimizeImage(file.buffer, 2048, 84);
    const medium = await this.optimizeImage(file.buffer, 1080, 82);
    const thumbnail = await this.optimizeImage(file.buffer, 480, 78);
    const [highUrl, mediumUrl, thumbnailUrl] = await Promise.all([
      this.storeImage(`${baseName}-high.webp`, high),
      this.storeImage(`${baseName}-medium.webp`, medium),
      this.storeImage(`${baseName}-thumb.webp`, thumbnail),
    ]);
    return {
      url: mediumUrl,
      highUrl,
      mediumUrl,
      thumbnailUrl,
      bytesStored: high.length + medium.length + thumbnail.length,
      width,
      height,
    };
  }

  private async readImageSize(buffer: Buffer) {
    try {
      const meta = await sharp(buffer, { limitInputPixels: 25_000_000 }).metadata();
      // EXIF 方向 5-8 会交换宽高
      const swapped =
        typeof meta.orientation === 'number' &&
        meta.orientation >= 5 &&
        meta.orientation <= 8;
      const width = swapped ? meta.height : meta.width;
      const height = swapped ? meta.width : meta.height;
      return { width: width || null, height: height || null };
    } catch {
      return { width: null, height: null };
    }
  }

  async uploadAudio(file: UploadFile): Promise<{ url: string }> {
    if (!file || !file.buffer || file.buffer.length === 0) {
      throw new BadRequestException('请选择音频文件');
    }
    const ext = AUDIO_MIME_EXT[file.mimetype] ?? '.m4a';
    const name = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`;

    if (this.useOss) {
      const url = await this.putToOss(name, file.buffer, file.mimetype);
      return { url };
    }
    const url = this.putToLocal(name, file.buffer);
    return { url };
  }

  /**
   * 上传任意原始文件（PDF / XLSX / PNG / HTML / TXT / ZIP）到阿里云 OSS（私有/独立前缀）或本地 uploads 目录。
   */
  async uploadRawFile(
    buffer: Buffer,
    options: { key: string; mimetype: string; cacheControl?: string },
  ): Promise<{ storageKey: string; storageProvider: 'oss' | 'local'; url: string }> {
    if (!buffer || buffer.length === 0) {
      throw new BadRequestException('上传文件内容为空');
    }
    const cleanKey = options.key.replace(/^\/+/, '');

    if (this.useOss) {
      const client = this.getOssClient();
      const maxRetries = 2;
      let lastError: unknown;
      for (let attempt = 1; attempt <= maxRetries + 1; attempt += 1) {
        try {
          const result = await client.put(cleanKey, buffer, {
            mime: options.mimetype,
            headers: {
              'Cache-Control': options.cacheControl || 'private, max-age=3600',
            },
          });
          const baseUrl = this.configService.get<string>('OSS_BASE_URL');
          const url = baseUrl
            ? `${baseUrl.replace(/\/+$/, '')}/${cleanKey}`
            : result.url;
          this.logger.log(`[OSS] 原始文件上传成功：${cleanKey} (${buffer.length} bytes)`);
          return { storageKey: cleanKey, storageProvider: 'oss', url };
        } catch (error) {
          lastError = error;
          this.logger.warn(
            `[OSS] 原始文件上传 ${cleanKey} 第 ${attempt} 次失败：${(error as Error).message}`,
          );
          if (attempt > maxRetries) break;
          await new Promise((r) => setTimeout(r, 300 * attempt));
        }
      }
      this.logger.error(
        `[OSS] 原始文件上传最终失败：${(lastError as Error)?.message}`,
      );
      throw new BadRequestException('文件上传失败，请重试');
    }

    const url = this.putToLocal(cleanKey, buffer);
    return { storageKey: cleanKey, storageProvider: 'local', url };
  }

  /**
   * 读取已上传的原始文件字节（用于在线预览 Excel/TXT/HTML 以及后台动态打 ZIP 包）。
   */
  async readRawFile(storageKey: string, storageProvider?: string): Promise<Buffer> {
    const cleanKey = String(storageKey || '').replace(/^\/+/, '');
    if (!cleanKey) {
      throw new BadRequestException('文件路径为空');
    }
    if (storageProvider === 'oss' || (storageProvider !== 'local' && this.useOss)) {
      const client = this.getOssClient();
      const res = await client.get(cleanKey);
      return Buffer.isBuffer(res.content) ? res.content : Buffer.from(res.content);
    }
    const uploadsDir = path.resolve(process.cwd(), 'uploads');
    const rel = cleanKey.startsWith('uploads/') ? cleanKey.slice('uploads/'.length) : cleanKey;
    const targetPath = path.resolve(uploadsDir, rel);
    if (targetPath !== uploadsDir && !targetPath.startsWith(uploadsDir + path.sep)) {
      throw new BadRequestException('非法文件路径');
    }
    if (!fs.existsSync(targetPath)) {
      throw new BadRequestException(`文件不存在：${cleanKey}`);
    }
    return fs.readFileSync(targetPath);
  }

  /**
   * 生成带有效期的临时访问/下载链接（OSS 走 signatureUrl，本地开发回退 /uploads/...）。
   */
  getSignedFileUrl(
    storageKey: string,
    storageProvider?: string,
    options?: { expiresSeconds?: number; filename?: string; inline?: boolean },
  ): string {
    const cleanKey = String(storageKey || '').replace(/^\/+/, '');
    if (!cleanKey) return '';
    if (storageProvider === 'oss' || (storageProvider !== 'local' && this.useOss)) {
      const client = this.getOssClient();
      const expires = options?.expiresSeconds ?? 900;
      const response: Record<string, string> = {};
      if (options?.inline) {
        response['content-disposition'] = 'inline';
      } else if (options?.filename) {
        const encoded = encodeURIComponent(options.filename);
        response['content-disposition'] = `attachment; filename*=UTF-8''${encoded}`;
      }
      const signed = client.signatureUrl(
        cleanKey,
        Object.keys(response).length > 0 ? { expires, response } : { expires },
      );
      return signed;
    }
    const rel = cleanKey.startsWith('uploads/') ? cleanKey.slice('uploads/'.length) : cleanKey;
    return `/uploads/${rel}`;
  }

  async deleteImageVariants(urls: string[]) {
    const uniqueUrls = [...new Set(urls.filter(Boolean))];
    if (this.useOss) {
      const client = this.getOssClient();
      await Promise.all(
        uniqueUrls.map((url) => client.delete(this.objectKeyFromUrl(url))),
      );
      return;
    }
    const uploadsDir = path.resolve(process.cwd(), 'uploads');
    for (const url of uniqueUrls) {
      if (!url.startsWith('/uploads/')) continue;
      const relativePath = url.slice('/uploads/'.length).replace(/^\/+/, '');
      if (!relativePath) continue;
      const filePath = path.resolve(uploadsDir, relativePath);
      if (
        filePath !== uploadsDir &&
        filePath.startsWith(uploadsDir + path.sep) &&
        fs.existsSync(filePath)
      ) {
        fs.unlinkSync(filePath);
      }
    }
  }

  private putToLocal(name: string, buffer: Buffer): string {
    const dir = path.resolve(process.cwd(), 'uploads');
    const targetPath = path.join(dir, name);
    fs.mkdirSync(path.dirname(targetPath), { recursive: true });
    fs.writeFileSync(targetPath, buffer);
    return `/uploads/${name}`;
  }

  private optimizeImage(buffer: Buffer, maxWidth: number, quality: number) {
    return sharp(buffer, { limitInputPixels: 25_000_000 })
      .rotate()
      .resize({ width: maxWidth, withoutEnlargement: true })
      .webp({ quality })
      .toBuffer();
  }

  private storeImage(name: string, buffer: Buffer) {
    return this.useOss
      ? this.putToOss(name, buffer, 'image/webp')
      : Promise.resolve(this.putToLocal(name, buffer));
  }

  private getOssClient(): OSS {
    if (this.ossClient) return this.ossClient;
    const region = this.configService.get<string>('OSS_REGION');
    const accessKeyId = this.configService.get<string>('OSS_ACCESS_KEY_ID');
    const accessKeySecret = this.configService.get<string>(
      'OSS_ACCESS_KEY_SECRET',
    );
    const bucket = this.configService.get<string>('OSS_BUCKET');
    const endpoint = this.configService.get<string>('OSS_ENDPOINT');
    if (!accessKeyId || !accessKeySecret || !bucket || (!region && !endpoint)) {
      throw new Error(
        'OSS 未正确配置：需要 OSS_BUCKET、OSS_ACCESS_KEY_ID/SECRET 及 OSS_REGION 或 OSS_ENDPOINT',
      );
    }
    this.ossClient = new OSS({
      region,
      accessKeyId,
      accessKeySecret,
      bucket,
      endpoint,
      secure: true,
    });
    return this.ossClient;
  }

  private objectKeyFromUrl(url: string) {
    const baseUrl = this.configService.get<string>('OSS_BASE_URL');
    if (baseUrl && url.startsWith(baseUrl)) {
      return url.slice(baseUrl.replace(/\/+$/, '').length).replace(/^\/+/, '');
    }
    try {
      return new URL(url).pathname.replace(/^\/+/, '');
    } catch {
      return url.replace(/^\/+/, '');
    }
  }

  private async putToOss(
    name: string,
    buffer: Buffer,
    mimetype: string,
  ): Promise<string> {
    const prefix = this.configService.get<string>('OSS_PREFIX', 'images/');
    const key = `${prefix.replace(/^\/+|\/+$/g, '')}/${name}`;
    const client = this.getOssClient();

    const maxRetries = 2;
    let lastError: unknown;
    for (let attempt = 1; attempt <= maxRetries + 1; attempt++) {
      try {
        const result = await client.put(key, buffer, {
          mime: mimetype,
          headers: { 'Cache-Control': 'public, max-age=31536000' },
        });
        const baseUrl = this.configService.get<string>('OSS_BASE_URL');
        const url = baseUrl
          ? `${baseUrl.replace(/\/+$/, '')}/${key}`
          : result.url;
        this.logger.log(`[OSS] 上传成功：${key}`);
        return url;
      } catch (error) {
        lastError = error;
        this.logger.warn(
          `[OSS] 上传 ${key} 第 ${attempt} 次失败：${(error as Error).message}`,
        );
        if (attempt > maxRetries) break;
        await new Promise((r) => setTimeout(r, 300 * attempt));
      }
    }
    this.logger.error(`[OSS] 上传最终失败：${(lastError as Error)?.message}`);
    throw new BadRequestException('图片上传失败，请重试');
  }
}
