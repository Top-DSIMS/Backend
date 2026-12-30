import PDFDocument from 'pdfkit';

export type ExportFormat = 'PDF' | 'CSV' | 'EXCEL' | 'JSON';

function flattenRows(payload: unknown): Record<string, unknown>[] {
  if (Array.isArray(payload)) {
    return payload.map((row) =>
      row && typeof row === 'object'
        ? (row as Record<string, unknown>)
        : { value: row },
    );
  }
  if (payload && typeof payload === 'object') {
    const obj = payload as Record<string, unknown>;
    for (const value of Object.values(obj)) {
      if (Array.isArray(value)) return flattenRows(value);
    }
    return [obj];
  }
  return [{ value: payload }];
}

export function toCsv(payload: unknown) {
  const rows = flattenRows(payload);
  const headers = [...new Set(rows.flatMap((row) => Object.keys(row)))];
  const escape = (value: unknown) => {
    const text =
      value === null || value === undefined
        ? ''
        : typeof value === 'object'
          ? JSON.stringify(value)
          : String(value);
    return `"${text.replace(/"/g, '""')}"`;
  };
  return [
    headers.join(','),
    ...rows.map((row) => headers.map((h) => escape(row[h])).join(',')),
  ].join('\n');
}

export function toExcelXml(payload: unknown) {
  const rows = flattenRows(payload);
  const headers = [...new Set(rows.flatMap((row) => Object.keys(row)))];
  const cell = (value: unknown) =>
    `<Cell><Data ss:Type="String">${String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')}</Data></Cell>`;
  const headerRow = `<Row>${headers.map((h) => cell(h)).join('')}</Row>`;
  const body = rows
    .map((row) => `<Row>${headers.map((h) => cell(row[h])).join('')}</Row>`)
    .join('');
  return `<?xml version="1.0"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
<Worksheet ss:Name="Report"><Table>${headerRow}${body}</Table></Worksheet>
</Workbook>`;
}

export function toPdf(title: string, payload: unknown): Promise<Buffer> {
  const doc = new PDFDocument({ size: 'A4', margin: 40 });
  const chunks: Buffer[] = [];
  doc.on('data', (c: Buffer) => chunks.push(c));
  const done = new Promise<Buffer>((resolve, reject) => {
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
  });
  doc.fontSize(16).text(title);
  doc.moveDown();
  const rows = flattenRows(payload);
  const headers = [...new Set(rows.flatMap((row) => Object.keys(row)))];
  doc.fontSize(9).text(headers.join(' | '));
  doc.moveDown(0.4);
  for (const row of rows) {
    doc.text(
      headers
        .map((header) => {
          const value = row[header];
          if (value === null || value === undefined) return '';
          return typeof value === 'object'
            ? JSON.stringify(value)
            : String(value);
        })
        .join(' | '),
    );
  }
  doc.end();
  return done;
}
