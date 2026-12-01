import { BadRequestException, Injectable } from '@nestjs/common';
import { createHash, randomBytes, randomInt, timingSafeEqual } from 'crypto';

interface CaptchaRecord {
  answerHash: Buffer;
  expiresAt: number;
}

export interface CaptchaChallenge {
  captchaId: string;
  svgDataUri: string;
  expiresInSeconds: number;
}

@Injectable()
export class CaptchaService {
  static readonly TTL_MS = 5 * 60 * 1000;
  static readonly CODE_LENGTH = 4;
  private static readonly MAX_ENTRIES = 5_000;
  private static readonly ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

  private readonly store = new Map<string, CaptchaRecord>();

  private hashAnswer(code: string): Buffer {
    return createHash('sha256')
      .update(code.trim().toUpperCase())
      .digest();
  }

  private pruneExpired(now: number): void {
    for (const [id, rec] of this.store.entries()) {
      if (rec.expiresAt <= now) {
        this.store.delete(id);
      }
    }
    if (this.store.size >= CaptchaService.MAX_ENTRIES) {
      const overflow = this.store.size - Math.floor(CaptchaService.MAX_ENTRIES * 0.8);
      let removed = 0;
      for (const id of this.store.keys()) {
        this.store.delete(id);
        removed += 1;
        if (removed >= overflow) break;
      }
    }
  }

  private generateCode(): string {
    let code = '';
    for (let i = 0; i < CaptchaService.CODE_LENGTH; i += 1) {
      code += CaptchaService.ALPHABET[randomInt(0, CaptchaService.ALPHABET.length)];
    }
    return code;
  }

  private renderSvg(code: string): string {
    const width = 132;
    const height = 44;
    const inkPalette = ['#1f2937', '#334155', '#4b5563', '#0f172a', '#374151'];
    const noisePalette = ['#cbd5e1', '#94a3b8', '#d1d5db'];

    const lines: string[] = [];
    for (let i = 0; i < 4; i += 1) {
      const x1 = randomInt(0, 24);
      const y1 = randomInt(4, height - 4);
      const cx = randomInt(32, width - 32);
      const cy = randomInt(2, height - 2);
      const x2 = randomInt(width - 24, width);
      const y2 = randomInt(4, height - 4);
      const stroke = noisePalette[randomInt(0, noisePalette.length)];
      lines.push(
        `<path d="M${x1} ${y1} Q${cx} ${cy} ${x2} ${y2}" fill="none" stroke="${stroke}" stroke-width="1.3" opacity="0.85"/>`,
      );
    }

    const dots: string[] = [];
    for (let i = 0; i < 24; i += 1) {
      const cx = randomInt(4, width - 4);
      const cy = randomInt(4, height - 4);
      const r = (randomInt(8, 16) / 10).toFixed(1);
      const fill = noisePalette[randomInt(0, noisePalette.length)];
      dots.push(`<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}" opacity="0.7"/>`);
    }

    const chars: string[] = [];
    const step = Math.floor((width - 24) / code.length);
    for (let i = 0; i < code.length; i += 1) {
      const x = 16 + i * step + randomInt(-2, 4);
      const y = 30 + randomInt(-4, 4);
      const rotate = randomInt(-18, 19);
      const fontSize = randomInt(22, 27);
      const fill = inkPalette[randomInt(0, inkPalette.length)];
      chars.push(
        `<text x="${x}" y="${y}" fill="${fill}" font-family="ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace" font-size="${fontSize}" font-weight="700" transform="rotate(${rotate} ${x} ${y})">${code[i]}</text>`,
      );
    }

    return [
      `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`,
      `<rect width="100%" height="100%" rx="8" fill="#f8fafc"/>`,
      ...lines,
      ...dots,
      ...chars,
      `</svg>`,
    ].join('');
  }

  /**
   * 生成一次性图形验证码（5 分钟有效，校验后立即销毁）。
   */
  generate(now = Date.now()): CaptchaChallenge {
    if (this.store.size >= CaptchaService.MAX_ENTRIES) {
      this.pruneExpired(now);
    }
    const captchaId = randomBytes(16).toString('hex');
    const code = this.generateCode();
    this.store.set(captchaId, {
      answerHash: this.hashAnswer(code),
      expiresAt: now + CaptchaService.TTL_MS,
    });

    const svg = this.renderSvg(code);
    const svgDataUri = `data:image/svg+xml;base64,${Buffer.from(svg, 'utf8').toString('base64')}`;

    return {
      captchaId,
      svgDataUri,
      expiresInSeconds: Math.floor(CaptchaService.TTL_MS / 1000),
    };
  }

  /**
   * 校验并销毁图形验证码（无论成功与否均销毁，防止单题重放或穷举）。
   */
  verifyAndConsume(
    captchaId?: string,
    captchaCode?: string,
    now = Date.now(),
  ): void {
    const id = (captchaId || '').trim();
    const code = (captchaCode || '').trim();
    if (!id || !code) {
      throw new BadRequestException('请输入图形验证码');
    }

    const record = this.store.get(id);
    this.store.delete(id);

    if (!record || record.expiresAt <= now) {
      throw new BadRequestException('图形验证码已过期，请点击图片刷新后重试');
    }

    const candidateHash = this.hashAnswer(code);
    if (
      candidateHash.length !== record.answerHash.length ||
      !timingSafeEqual(candidateHash, record.answerHash)
    ) {
      throw new BadRequestException('图形验证码错误，请点击图片刷新后重试');
    }
  }
}
