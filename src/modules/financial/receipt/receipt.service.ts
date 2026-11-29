import { Injectable, NotFoundException } from '@nestjs/common';
import PDFDocument from 'pdfkit';
import { PrismaService } from '../../../prisma/prisma.service';
import { makeReferenceId } from '../common/reference-id.util';

type LedgerForReceipt = {
  id: string;
  referenceId: string;
  walletId: string;
  amount: { toString(): string };
  currencyCode: string;
  type: string;
  createdAt: Date;
};

@Injectable()
export class ReceiptService {
  constructor(private readonly prisma: PrismaService) {}

  private buildPdfBuffer(entry: LedgerForReceipt): Promise<Buffer> {
    const doc = new PDFDocument({ size: 'A4', margin: 50 });
    const chunks: Buffer[] = [];
    doc.on('data', (c: Buffer) => chunks.push(c));
    const done = new Promise<Buffer>((resolve, reject) => {
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);
    });
    doc.fontSize(18).text('Transaction receipt', { underline: true });
    doc.moveDown();
    doc.fontSize(11).text(`Reference: ${entry.referenceId}`);
    doc.text(`Amount: ${entry.amount.toString()} ${entry.currencyCode}`);
    doc.text(`Type: ${entry.type}`);
    doc.text(`Date: ${entry.createdAt.toISOString()}`);
    doc.end();
    return done;
  }

  async generatePdfForLedgerEntry(ledgerEntryId: string, userId: string) {
    const entry = await this.prisma.client.walletLedgerEntry.findFirst({
      where: {
        id: ledgerEntryId,
        wallet: { ownerType: 'USER', ownerId: userId },
      },
      include: { wallet: true },
    });
    if (!entry) throw new NotFoundException('Ledger entry not found');

    const pdf = await this.buildPdfBuffer(entry);

    const receipt = await this.prisma.client.transactionReceipt.upsert({
      where: { ledgerEntryId },
      create: {
        referenceId: makeReferenceId('RCP'),
        walletId: entry.walletId,
        userId,
        ledgerEntryId,
        status: 'GENERATED',
        format: 'PDF',
        fileName: `${entry.referenceId}.pdf`,
        receiptData: {
          amount: entry.amount.toString(),
          currency: entry.currencyCode,
        },
        generatedAt: new Date(),
      },
      update: {
        status: 'GENERATED',
        generatedAt: new Date(),
      },
    });

    return { receipt, pdfBase64: pdf.toString('base64') };
  }

  async listForUser(userId: string, limit: number, offset: number) {
    const [data, total] = await Promise.all([
      this.prisma.client.transactionReceipt.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: limit,
        skip: offset,
      }),
      this.prisma.client.transactionReceipt.count({ where: { userId } }),
    ]);
    return { data, total };
  }

  async downloadPdfByReceiptReference(referenceId: string, userId: string) {
    const receipt = await this.prisma.client.transactionReceipt.findFirst({
      where: { referenceId, userId },
      include: { ledgerEntry: true },
    });
    if (!receipt?.ledgerEntry) {
      throw new NotFoundException('Receipt not found');
    }
    const entry = receipt.ledgerEntry;
    const pdf = await this.buildPdfBuffer(entry);
    const fileName = receipt.fileName ?? `${entry.referenceId}.pdf`;
    return { fileName, pdf };
  }
}
