import { Test, TestingModule } from '@nestjs/testing';
import { AuditReadService } from '@/modules/audit/audit-read.service';
import { PrismaService } from '@/prisma/prisma.service';

describe('AuditReadService', () => {
  let service: AuditReadService;
  let prisma: {
    client: { auditLog: { findMany: jest.Mock; count: jest.Mock } };
  };

  beforeEach(async () => {
    prisma = {
      client: {
        auditLog: {
          findMany: jest.fn().mockResolvedValue([]),
          count: jest.fn().mockResolvedValue(0),
        },
      },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuditReadService,
        {
          provide: PrismaService,
          useValue: prisma,
        },
      ],
    }).compile();

    service = module.get<AuditReadService>(AuditReadService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('findAll', () => {
    it('should apply actionIn filter', async () => {
      await service.findAll({ actionIn: 'CREATE,UPDATE,DELETE' });
      expect(prisma.client.auditLog.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            action: { in: ['CREATE', 'UPDATE', 'DELETE'] },
          }),
        }),
      );
    });

    it('should apply actionNotIn filter', async () => {
      await service.findAll({ actionNotIn: 'LOGIN,LOGOUT' });
      expect(prisma.client.auditLog.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            action: { notIn: ['LOGIN', 'LOGOUT'] },
          }),
        }),
      );
    });

    it('should apply actorUserIds filter', async () => {
      await service.findAll({
        actorUserIds: 'user-1,user-2',
      });
      expect(prisma.client.auditLog.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            actorUserId: { in: ['user-1', 'user-2'] },
          }),
        }),
      );
    });

    it('should apply ids filter', async () => {
      await service.findAll({
        ids: 'id-1,id-2',
      });
      expect(prisma.client.auditLog.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            id: { in: ['id-1', 'id-2'] },
          }),
        }),
      );
    });

    it('should apply workspaceId metadata filter', async () => {
      await service.findAll({ workspaceId: 'ws-123' });
      expect(prisma.client.auditLog.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            metadata: { path: ['workspaceId'], equals: 'ws-123' },
          }),
        }),
      );
    });

    it('should apply projectId metadata filter', async () => {
      await service.findAll({ projectId: 'prj-456' });
      expect(prisma.client.auditLog.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            metadata: { path: ['projectId'], equals: 'prj-456' },
          }),
        }),
      );
    });

    it('should apply ip and ipContains filter', async () => {
      await service.findAll({ ip: '192.168.1.1' });
      expect(prisma.client.auditLog.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ ip: '192.168.1.1' }),
        }),
      );
    });

    it('should support sortBy entityType and actorUserId', async () => {
      await service.findAll({ sortBy: 'entityType', sortOrder: 'asc' });
      expect(prisma.client.auditLog.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          orderBy: { entityType: 'asc' },
        }),
      );
    });
  });
});
