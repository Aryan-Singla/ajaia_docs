import path from 'node:path';
import mammoth from 'mammoth';
import { marked } from 'marked';
import {
  MAX_IMPORT_FILE_BYTES,
  SUPPORTED_IMPORT_EXTENSIONS,
} from '../shared/types.js';
import { escapeHtml, sanitizeDocumentHtml } from './sanitize.js';

export class FileImportError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.name = 'FileImportError';
    this.status = status;
  }
}

export interface ImportedDocument {
  title: string;
  content: string;
  sourceFileName: string;
}

function deriveTitleFromFileName(originalName: string): string {
  const base = path.basename(originalName, path.extname(originalName));
  const cleaned = base.replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim();
  return (cleaned || 'Imported Document').slice(0, 140);
}

export async function parseUploadedFile(file: {
  originalname: string;
  buffer: Buffer;
  size: number;
}): Promise<ImportedDocument> {
  if (!file || !file.originalname) {
    throw new FileImportError('No file provided.');
  }

  if (file.size > MAX_IMPORT_FILE_BYTES) {
    throw new FileImportError('File exceeds the 5 MB upload limit.', 413);
  }

  if (!file.buffer || file.buffer.length === 0) {
    throw new FileImportError('The uploaded file is empty.');
  }

  const ext = path.extname(file.originalname).toLowerCase();
  if (!SUPPORTED_IMPORT_EXTENSIONS.includes(ext as (typeof SUPPORTED_IMPORT_EXTENSIONS)[number])) {
    throw new FileImportError(
      `Unsupported file type "${ext || 'unknown'}". Supported formats: ${SUPPORTED_IMPORT_EXTENSIONS.join(', ')}.`,
      400
    );
  }

  const title = deriveTitleFromFileName(file.originalname);
  let rawHtml = '';

  if (ext === '.txt') {
    const text = file.buffer.toString('utf8').replace(/\r\n/g, '\n').trim();
    if (!text) {
      throw new FileImportError('The uploaded text file contains no readable content.');
    }
    rawHtml = text
      .split(/\n{2,}/)
      .map((para) => `<p>${escapeHtml(para).replace(/\n/g, '<br>')}</p>`)
      .join('');
  } else if (ext === '.md') {
    const markdown = file.buffer.toString('utf8').replace(/\r\n/g, '\n').trim();
    if (!markdown) {
      throw new FileImportError('The uploaded Markdown file contains no readable content.');
    }
    rawHtml = await marked.parse(markdown, { async: true });
  } else if (ext === '.docx') {
    try {
      const result = await mammoth.convertToHtml({ buffer: file.buffer });
      rawHtml = result.value;
      if (!rawHtml || !rawHtml.trim()) {
        throw new FileImportError('No readable content could be extracted from this .docx file.');
      }
    } catch (err) {
      if (err instanceof FileImportError) throw err;
      throw new FileImportError(
        'Failed to parse the .docx file. Make sure it is a valid Word document.',
        400
      );
    }
  }

  const sanitized = sanitizeDocumentHtml(rawHtml);

  return {
    title,
    content: sanitized || '<p></p>',
    sourceFileName: path.basename(file.originalname).slice(0, 180),
  };
}
