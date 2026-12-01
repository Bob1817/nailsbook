import { BadRequestException } from '@nestjs/common';

export type DetectedImageFormat = 'jpeg' | 'png' | 'webp';

/**
 * 通过二进制文件头魔数校验真实图片格式，防止伪造后缀或 Content-Type 的恶意文件上传。
 */
export function detectImageFormatByMagic(
  buffer: Buffer,
): DetectedImageFormat | null {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) {
    return null;
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'jpeg';
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'png';
  }

  // WebP: "RIFF" + 4-byte size + "WEBP"
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'webp';
  }

  return null;
}

export function assertSafeImageBuffer(buffer: Buffer): DetectedImageFormat {
  const format = detectImageFormatByMagic(buffer);
  if (!format) {
    throw new BadRequestException(
      '图片文件内容无效或格式不受支持，仅支持真实 jpg/png/webp 图片',
    );
  }
  return format;
}
