import { BadRequestException } from '@nestjs/common';
import {
  EnrollmentPaymentOption,
  EnrollmentStatus,
} from '../../../../prisma/generated/client';
import { EnrollmentPaymentService } from '../../../../src/modules/enrollment/payments/enrollment-payment.service';

describe('EnrollmentPaymentService', () => {
  const enrollment = {
    id: 'enr-1',
    referenceId: 'SYN-ENR-00001',
    status: EnrollmentStatus.REGISTERED,
    paymentOption: EnrollmentPaymentOption.INSTALLMENT,
    lockedPrice: 15000,
    theoryCompletedAt: null as Date | null,
    package: { currencyCode: 'ETB' },
    traineeProfile: { userId: 'user-1' },
  };

  let invoices: {
    createDraft: jest.Mock;
    addChargeItem: jest.Mock;
    issueOpen: jest.Mock;
  };
  let enrollments: {
    findEnrollmentById: jest.Mock;
    client: {
      invoice: {
        findFirst: jest.Mock;
        findUniqueOrThrow: jest.Mock;
        update: jest.Mock;
      };
    };
  };
  let activation: { tryActivateQuietly: jest.Mock; getPaidAmount: jest.Mock };
  let service: EnrollmentPaymentService;

  beforeEach(() => {
    invoices = {
      createDraft: jest.fn().mockResolvedValue({ id: 'inv-1' }),
      addChargeItem: jest.fn().mockResolvedValue({}),
      issueOpen: jest.fn().mockResolvedValue({
        id: 'inv-1',
        referenceId: 'INV-1',
        total: 7500,
      }),
    };
    enrollments = {
      findEnrollmentById: jest.fn().mockResolvedValue(enrollment),
      client: {
        invoice: {
          findFirst: jest.fn().mockResolvedValue(null),
          findUniqueOrThrow: jest.fn().mockResolvedValue({
            id: 'inv-1',
            chargeItems: [],
          }),
          update: jest.fn(),
        },
      },
    };
    activation = {
      tryActivateQuietly: jest.fn(),
      getPaidAmount: jest.fn().mockResolvedValue(7500),
    };
    service = new EnrollmentPaymentService(
      enrollments as never,
      invoices as never,
      { createInvoiceCheckoutSession: jest.fn() } as never,
      activation as never,
    );
  });

  it('creates a 50% installment invoice at registration', async () => {
    await service.createFirstInvoice('user-1', 'a@b.c', 'enr-1', {}, false);
    expect(invoices.addChargeItem).toHaveBeenCalledWith(
      expect.objectContaining({ unitAmount: '7500.0000' }),
    );
  });

  it('blocks remaining 50% invoice before theory completion', async () => {
    await expect(
      service.createRemainingInvoice('user-1', 'enr-1', {}, false),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('invoices remaining 50% after theory is complete', async () => {
    enrollments.findEnrollmentById.mockResolvedValue({
      ...enrollment,
      theoryCompletedAt: new Date(),
    });
    invoices.issueOpen.mockResolvedValue({
      id: 'inv-2',
      referenceId: 'INV-2',
      total: 7500,
    });
    await service.createRemainingInvoice('user-1', 'enr-1', {}, false);
    expect(invoices.addChargeItem).toHaveBeenCalledWith(
      expect.objectContaining({
        description: expect.stringContaining('remaining 50%'),
        unitAmount: '7500.0000',
      }),
    );
  });
});
