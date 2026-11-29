import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import { makeReferenceId } from '../common/reference-id.util';

@Injectable()
export class PayoutBankAccountService {
  constructor(private readonly prisma: PrismaService) {}

  async create(params: {
    userId: string;
    accountNumber: string;
    accountHolderName: string;
    providerBankCode?: string;
    bankName?: string;
  }) {
    return this.prisma.client.payoutBankAccount.create({
      data: {
        referenceId: makeReferenceId('BNK'),
        userId: params.userId,
        accountNumber: params.accountNumber,
        accountHolderName: params.accountHolderName,
        providerBankCode: params.providerBankCode,
        bankName: params.bankName,
      },
    });
  }

  listForUser(userId: string) {
    return this.prisma.client.payoutBankAccount.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async verifyAdmin(referenceId: string, adminUserId: string) {
    const row = await this.prisma.client.payoutBankAccount.findFirst({
      where: { referenceId },
    });
    if (!row) throw new NotFoundException('Bank account not found');
    return this.prisma.client.payoutBankAccount.update({
      where: { id: row.id },
      data: {
        status: 'VERIFIED',
        verifiedAt: new Date(),
        verifiedByUserId: adminUserId,
      },
    });
  }

  listPendingVerification() {
    return this.prisma.client.payoutBankAccount.findMany({
      where: { status: 'PENDING_VERIFICATION' },
    });
  }

  async setDefaultForUser(userId: string, referenceId: string) {
    const row = await this.prisma.client.payoutBankAccount.findFirst({
      where: { referenceId, userId },
    });
    if (!row) throw new NotFoundException('Bank account not found');
    if (row.status === 'INACTIVE') {
      throw new BadRequestException(
        'Cannot set an inactive account as default',
      );
    }
    return this.prisma.client.$transaction(async (tx) => {
      await tx.payoutBankAccount.updateMany({
        where: { userId },
        data: { isDefault: false },
      });
      return tx.payoutBankAccount.update({
        where: { id: row.id },
        data: { isDefault: true },
      });
    });
  }

  async deactivateForUser(userId: string, referenceId: string) {
    const row = await this.prisma.client.payoutBankAccount.findFirst({
      where: { referenceId, userId },
    });
    if (!row) throw new NotFoundException('Bank account not found');
    return this.prisma.client.payoutBankAccount.update({
      where: { id: row.id },
      data: { status: 'INACTIVE', isDefault: false },
    });
  }

  async rejectAdmin(referenceId: string, notes?: string) {
    const row = await this.prisma.client.payoutBankAccount.findFirst({
      where: { referenceId },
    });
    if (!row) throw new NotFoundException('Bank account not found');
    if (row.status === 'VERIFIED') {
      throw new BadRequestException('Cannot reject a verified bank account');
    }
    return this.prisma.client.payoutBankAccount.update({
      where: { id: row.id },
      data: {
        status: 'INACTIVE',
        isDefault: false,
        verificationNotes: notes ?? 'Rejected by admin',
      },
    });
  }
}
