import {
  BadGatewayException,
  BadRequestException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { TransportAuthorityService } from '@/modules/transport-authority/transport-authority.service';

describe('TransportAuthorityService.emailSubmission', () => {
  const setup = (submission: object = {}, configured = true) => {
    const repo = {
      findSubmissionById: jest.fn().mockResolvedValue({
        id: 's1',
        referenceId: 'TAS-1',
        status: 'DRAFT',
        authorityEmail: 'authority@example.test',
        students: [{ fullName: 'A' }],
        ...submission,
      }),
      updateSubmission: jest.fn().mockResolvedValue({}),
    };
    const mailer = {
      isConfigured: () => configured,
      send: jest.fn().mockResolvedValue(undefined),
    };
    const notify = {
      registrarAndManagementIds: jest.fn().mockResolvedValue(['u1']),
      notifyMany: jest.fn(),
    };
    const service = new TransportAuthorityService(
      { client: {} } as never,
      repo as never,
      mailer as never,
      notify as never,
    );
    return { service, repo, mailer, notify };
  };

  it('marks the submission sent only after the provider accepted it', async () => {
    const { service, repo, notify } = setup();
    await service.emailSubmission('s1');
    expect(repo.updateSubmission).toHaveBeenCalledWith(
      's1',
      expect.objectContaining({ status: 'SUBMITTED', emailStatus: 'SENT' }),
    );
    expect(notify.notifyMany).toHaveBeenCalledTimes(1);
  });

  it('records a failure, keeps the draft and announces nothing', async () => {
    const { service, repo, mailer, notify } = setup();
    mailer.send.mockRejectedValue(new Error('535 secret detail'));
    await expect(service.emailSubmission('s1')).rejects.toThrow(
      BadGatewayException,
    );
    const update = repo.updateSubmission.mock.calls[0][1];
    expect(update.emailStatus).toBe('FAILED');
    expect(update.status).toBeUndefined();
    expect(update.emailError).not.toContain('secret');
    expect(notify.notifyMany).not.toHaveBeenCalled();
  });

  it('changes nothing when mail is not configured', async () => {
    const { service, repo, mailer } = setup({}, false);
    await expect(service.emailSubmission('s1')).rejects.toThrow(
      ServiceUnavailableException,
    );
    expect(mailer.send).not.toHaveBeenCalled();
    expect(repo.updateSubmission).not.toHaveBeenCalled();
  });

  it('refuses an empty list', async () => {
    const { service } = setup({ students: [] });
    await expect(service.emailSubmission('s1')).rejects.toThrow(
      BadRequestException,
    );
  });

  it('does not reset the status of an answered submission on resend', async () => {
    const { service, repo } = setup({ status: 'ACCEPTED' });
    await service.emailSubmission('s1');
    expect(repo.updateSubmission.mock.calls[0][1].status).toBeUndefined();
  });
});
