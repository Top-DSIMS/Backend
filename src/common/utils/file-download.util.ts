import { StreamableFile } from '@nestjs/common';
import type { StoredFile } from '../../modules/storage/storage-read.service';

/** Sends a stored file as an attachment; the browser never renders it inline. */
export function toFileDownload(
  file: StoredFile,
  fileName: string,
): StreamableFile {
  const named = fileName.toLowerCase().endsWith(file.extension)
    ? fileName
    : `${fileName}${file.extension}`;
  const ascii = named.replace(/[^\x20-\x7e]|["\\/]/g, '_');
  const encoded = encodeURIComponent(named).replace(
    /['()*]/g,
    (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`,
  );
  return new StreamableFile(file.stream, {
    type: file.contentType,
    length: file.size,
    disposition: `attachment; filename="${ascii}"; filename*=UTF-8''${encoded}`,
  });
}
