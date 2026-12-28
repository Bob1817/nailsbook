import * as zlib from 'zlib';

export interface ZipEntryInput {
  name: string;
  data: Buffer;
}

export interface XlsxSheetPreview {
  name: string;
  rows: string[][];
  totalRows: number;
  truncated: boolean;
}

// Precomputed CRC32 table
const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let c = i;
    for (let k = 0; k < 8; k += 1) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    c = CRC32_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

/**
 * Pure Node.js ZIP builder (UTF-8 filenames via GP flag 0x0800, Deflate compression).
 * Zero external dependencies, low memory footprint for 512MB container.
 */
export function createZipBuffer(entries: ZipEntryInput[]): Buffer {
  const now = new Date();
  const dosTime =
    ((now.getHours() & 0x1f) << 11) |
    ((now.getMinutes() & 0x3f) << 5) |
    ((now.getSeconds() >> 1) & 0x1f);
  const dosDate =
    (((Math.max(now.getFullYear(), 1980) - 1980) & 0x7f) << 9) |
    (((now.getMonth() + 1) & 0x0f) << 5) |
    (now.getDate() & 0x1f);

  const localChunks: Buffer[] = [];
  const centralChunks: Buffer[] = [];
  let offset = 0;

  for (const entry of entries) {
    const cleanName = entry.name.replace(/^\/+/, '').replace(/\\/g, '/');
    const nameBuf = Buffer.from(cleanName, 'utf8');
    const raw = entry.data;
    const checksum = crc32(raw);
    const deflated = zlib.deflateRawSync(raw, { level: 6 });
    const useDeflate = deflated.length < raw.length;
    const payload = useDeflate ? deflated : raw;
    const method = useDeflate ? 8 : 0;

    // Local file header (30 bytes + name)
    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4); // version needed
    localHeader.writeUInt16LE(0x0800, 6); // UTF-8 filename flag
    localHeader.writeUInt16LE(method, 8);
    localHeader.writeUInt16LE(dosTime, 10);
    localHeader.writeUInt16LE(dosDate, 12);
    localHeader.writeUInt32LE(checksum, 14);
    localHeader.writeUInt32LE(payload.length, 18);
    localHeader.writeUInt32LE(raw.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);

    localChunks.push(localHeader, nameBuf, payload);

    // Central directory header (46 bytes + name)
    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4); // version made by
    centralHeader.writeUInt16LE(20, 6); // version needed
    centralHeader.writeUInt16LE(0x0800, 8); // UTF-8 flag
    centralHeader.writeUInt16LE(method, 10);
    centralHeader.writeUInt16LE(dosTime, 12);
    centralHeader.writeUInt16LE(dosDate, 14);
    centralHeader.writeUInt32LE(checksum, 16);
    centralHeader.writeUInt32LE(payload.length, 20);
    centralHeader.writeUInt32LE(raw.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);

    centralChunks.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + payload.length;
  }

  const centralDirBuf = Buffer.concat(centralChunks);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralDirBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localChunks, centralDirBuf, eocd]);
}

function unzipEntries(buf: Buffer): Map<string, Buffer> {
  const result = new Map<string, Buffer>();
  // Locate End of Central Directory (EOCD)
  let eocdOffset = -1;
  const minOffset = Math.max(0, buf.length - 65557);
  for (let i = buf.length - 22; i >= minOffset; i -= 1) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset < 0) return result;

  const cdOffset = buf.readUInt32LE(eocdOffset + 16);
  const totalEntries = buf.readUInt16LE(eocdOffset + 10);
  let pos = cdOffset;

  for (let i = 0; i < totalEntries && pos + 46 <= buf.length; i += 1) {
    if (buf.readUInt32LE(pos) !== 0x02014b50) break;
    const method = buf.readUInt16LE(pos + 10);
    const compressedSize = buf.readUInt32LE(pos + 20);
    const nameLen = buf.readUInt16LE(pos + 28);
    const extraLen = buf.readUInt16LE(pos + 30);
    const commentLen = buf.readUInt16LE(pos + 32);
    const localHeaderOffset = buf.readUInt32LE(pos + 42);
    const name = buf.slice(pos + 46, pos + 46 + nameLen).toString('utf8');
    pos += 46 + nameLen + extraLen + commentLen;

    if (localHeaderOffset + 30 > buf.length) continue;
    const localNameLen = buf.readUInt16LE(localHeaderOffset + 26);
    const localExtraLen = buf.readUInt16LE(localHeaderOffset + 28);
    const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
    const compressed = buf.slice(dataStart, dataStart + compressedSize);

    try {
      if (method === 0) {
        result.set(name, compressed);
      } else if (method === 8) {
        result.set(name, zlib.inflateRawSync(compressed));
      }
    } catch {
      // Skip corrupt or unsupported entry
    }
  }
  return result;
}

function decodeXmlEntities(str: string): string {
  return str
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, num) => String.fromCodePoint(parseInt(num, 10)))
    .replace(/&amp;/g, '&');
}

function colLettersToIndex(letters: string): number {
  let idx = 0;
  for (let i = 0; i < letters.length; i += 1) {
    idx = idx * 26 + (letters.charCodeAt(i) - 64);
  }
  return idx - 1;
}

function parseSharedStrings(xml: string): string[] {
  const strings: string[] = [];
  const siRegex = /<si\b[^>]*>([\s\S]*?)<\/si>/g;
  let match: RegExpExecArray | null;
  while ((match = siRegex.exec(xml)) !== null) {
    const body = match[1];
    const tParts: string[] = [];
    const tRegex = /<t\b[^>]*>([\s\S]*?)<\/t>/g;
    let tMatch: RegExpExecArray | null;
    while ((tMatch = tRegex.exec(body)) !== null) {
      tParts.push(decodeXmlEntities(tMatch[1]));
    }
    strings.push(tParts.join(''));
  }
  return strings;
}

function parseSheetXml(
  xml: string,
  sharedStrings: string[],
  maxRows: number,
  maxCols: number,
): { rows: string[][]; totalRows: number; truncated: boolean } {
  const rows: string[][] = [];
  let totalRows = 0;
  let maxColSeen = 0;

  const rowRegex = /<row\b[^>]*>([\s\S]*?)<\/row>/g;
  let rowMatch: RegExpExecArray | null;
  while ((rowMatch = rowRegex.exec(xml)) !== null) {
    totalRows += 1;
    if (rows.length >= maxRows) continue;

    const rowBody = rowMatch[1];
    const cells: string[] = [];
    const cellRegex = /<c\b([^>]*)>([\s\S]*?)<\/c>/g;
    let cellMatch: RegExpExecArray | null;
    while ((cellMatch = cellRegex.exec(rowBody)) !== null) {
      const attrs = cellMatch[1];
      const cellBody = cellMatch[2];
      const refMatch = attrs.match(/\br="([A-Z]+)\d+"/);
      const colIdx = refMatch ? colLettersToIndex(refMatch[1]) : cells.length;
      if (colIdx >= maxCols) continue;

      const typeMatch = attrs.match(/\bt="([^"]+)"/);
      const cellType = typeMatch ? typeMatch[1] : '';

      let value = '';
      if (cellType === 's') {
        const vMatch = cellBody.match(/<v[^>]*>([\s\S]*?)<\/v>/);
        const sIdx = vMatch ? parseInt(vMatch[1].trim(), 10) : -1;
        value = Number.isFinite(sIdx) && sIdx >= 0 ? sharedStrings[sIdx] ?? '' : '';
      } else if (cellType === 'inlineStr') {
        const tParts: string[] = [];
        const tRegex = /<t\b[^>]*>([\s\S]*?)<\/t>/g;
        let tm: RegExpExecArray | null;
        while ((tm = tRegex.exec(cellBody)) !== null) {
          tParts.push(decodeXmlEntities(tm[1]));
        }
        value = tParts.join('');
      } else if (cellType === 'b') {
        const vMatch = cellBody.match(/<v[^>]*>([\s\S]*?)<\/v>/);
        value = vMatch && vMatch[1].trim() === '1' ? 'TRUE' : 'FALSE';
      } else {
        const vMatch = cellBody.match(/<v[^>]*>([\s\S]*?)<\/v>/);
        if (vMatch) {
          value = decodeXmlEntities(vMatch[1].trim());
          // Format long floating point numbers cleanly (e.g. 0.30000000000000004)
          if (cellType === '' && /^-?\d+\.\d{5,}$/.test(value)) {
            const num = Number(value);
            if (Number.isFinite(num)) {
              value = String(Number(num.toFixed(4)));
            }
          }
        } else {
          const fMatch = cellBody.match(/<f[^>]*>([\s\S]*?)<\/f>/);
          if (fMatch) value = `=${decodeXmlEntities(fMatch[1].trim())}`;
        }
      }

      cells[colIdx] = value;
      if (colIdx + 1 > maxColSeen) maxColSeen = colIdx + 1;
    }

    if (cells.some((c) => c && c.trim() !== '')) {
      rows.push(cells);
    }
  }

  // Normalize rectangular width
  const width = Math.min(maxColSeen, maxCols);
  const normalized = rows.map((r) => {
    const out: string[] = new Array(width).fill('');
    for (let i = 0; i < Math.min(r.length, width); i += 1) {
      out[i] = r[i] ?? '';
    }
    return out;
  });

  return {
    rows: normalized,
    totalRows,
    truncated: totalRows > maxRows,
  };
}

/**
 * Pure Node.js XLSX parser for online table preview in super-admin & delivery page.
 */
export function parseXlsxPreview(
  buffer: Buffer,
  maxRowsPerSheet = 200,
  maxCols = 26,
): XlsxSheetPreview[] {
  const files = unzipEntries(buffer);
  const sharedStringsXml = files.get('xl/sharedStrings.xml')?.toString('utf8') || '';
  const sharedStrings = sharedStringsXml ? parseSharedStrings(sharedStringsXml) : [];

  const relsXml = files.get('xl/_rels/workbook.xml.rels')?.toString('utf8') || '';
  const relMap = new Map<string, string>();
  const relRegex = /<Relationship\b([^>]+)\/>/g;
  let relMatch: RegExpExecArray | null;
  while ((relMatch = relRegex.exec(relsXml)) !== null) {
    const attrs = relMatch[1];
    const idM = attrs.match(/\bId="([^"]+)"/);
    const targetM = attrs.match(/\bTarget="([^"]+)"/);
    if (idM && targetM) {
      const target = targetM[1].replace(/^\/+/, '');
      relMap.set(idM[1], target.startsWith('xl/') ? target : `xl/${target}`);
    }
  }

  const workbookXml = files.get('xl/workbook.xml')?.toString('utf8') || '';
  const sheets: XlsxSheetPreview[] = [];
  const sheetRegex = /<sheet\b([^>]+)\/>/g;
  let sheetMatch: RegExpExecArray | null;
  while ((sheetMatch = sheetRegex.exec(workbookXml)) !== null) {
    const attrs = sheetMatch[1];
    const nameM = attrs.match(/\bname="([^"]+)"/);
    const ridM = attrs.match(/\br:id="([^"]+)"/);
    if (!nameM || !ridM) continue;
    const sheetName = decodeXmlEntities(nameM[1]);
    const targetPath = relMap.get(ridM[1]);
    if (!targetPath) continue;
    const sheetBuf = files.get(targetPath);
    if (!sheetBuf) continue;
    const parsed = parseSheetXml(
      sheetBuf.toString('utf8'),
      sharedStrings,
      maxRowsPerSheet,
      maxCols,
    );
    sheets.push({
      name: sheetName,
      rows: parsed.rows,
      totalRows: parsed.totalRows,
      truncated: parsed.truncated,
    });
  }

  return sheets;
}
