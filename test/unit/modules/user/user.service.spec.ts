import { Test, type TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { UserService } from '@/modules/user/user.service';
import { UserRepository } from '@/modules/user/user.repository';
import { PermissionResolverService } from '@/modules/permission/permission-resolver.service';

describe('UserService', () => {
  let moduleRef: TestingModule;
  let service: UserService;
  let userRepository: {
    findAll: jest.Mock;
    findByIdOrReferenceId: jest.Mock;
  };
  let permissionResolver: { getMyPermissions: jest.Mock };

  beforeEach(async () => {
    userRepository = {
      findAll: jest.fn().mockResolvedValue({ data: [], total: 0 }),
      findByIdOrReferenceId: jest.fn(),
    };
    permissionResolver = { getMyPermissions: jest.fn().mockResolvedValue({}) };
    moduleRef = await Test.createTestingModule({
      providers: [
        UserService,
        { provide: UserRepository, useValue: userRepository },
        {
          provide: PermissionResolverService,
          useValue: permissionResolver,
        },
      ],
    }).compile();

    service = moduleRef.get(UserService);
  });

  afterEach(async () => {
    await moduleRef?.close();
  });

  it('findAll delegates to repository', async () => {
    const res = await service.findAll({ limit: 5, offset: 0 });
    expect(userRepository.findAll).toHaveBeenCalledWith({
      limit: 5,
      offset: 0,
    });
    expect(res).toMatchObject({
      data: [],
      total: 0,
      page: 1,
      limit: 5,
      offset: 0,
    });
  });

  it('findById throws when user missing', async () => {
    userRepository.findByIdOrReferenceId.mockResolvedValueOnce(null);
    await expect(service.findById('missing')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('getMyPermissions delegates to PermissionResolverService', async () => {
    await service.getMyPermissions('user-1', 'READER', 'users', 'api');
    expect(permissionResolver.getMyPermissions).toHaveBeenCalledWith(
      'user-1',
      'READER',
      'users',
      'api',
    );
  });
});
