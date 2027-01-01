import {
  NotificationChannel,
  NotificationDispatcherService,
} from '../../../src/modules/notification/notification-dispatcher.service';
import { MailerNotConfiguredError } from '../../../src/modules/mailer/mailer.types';
import { SendgridProvider } from '../../../src/modules/mailer/providers/sendgrid.provider';
import { SesProvider } from '../../../src/modules/mailer/providers/ses.provider';
import { AfroSmsService } from '../../../src/modules/notification-sender/sms/afro-sms.service';
import { Env } from '../../../src/utils/env';

const logger = {
  log: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
  debug: jest.fn(),
};

describe('truthful notification delivery', () => {
  const payload = {
    recipientId: 'u-1',
    title: 'T',
    content: 'C',
    entityType: 'USER',
    entityId: 'u-1',
    channels: [
      NotificationChannel.IN_APP,
      NotificationChannel.EMAIL,
      NotificationChannel.SMS,
      NotificationChannel.PUSH,
    ],
  };

  function setup(configured: string[]) {
    const sender = {
      isConfigured: jest.fn((c: string) => configured.includes(c)),
      sendEmail: jest.fn().mockRejectedValue(new Error('smtp secret detail')),
      sendSms: jest.fn().mockResolvedValue(undefined),
      sendPush: jest.fn(),
    };
    const prisma = {
      client: {
        user: {
          findUnique: jest.fn().mockResolvedValue({
            email: 'a@x.test',
            phoneNumber: '+251900000000',
            fcmToken: null,
          }),
        },
      },
    };
    const service = new NotificationDispatcherService(
      prisma as any,
      { dispatch: jest.fn() } as any,
      sender as any,
      logger as any,
    );
    return { service, sender };
  }

  it('reports sent, skipped and failed channels separately', async () => {
    const { service } = setup(['EMAIL', 'SMS', 'PUSH']);
    const results = await service.dispatch(payload);
    expect(results.map((r) => [r.channel, r.status])).toEqual([
      ['IN_APP', 'SENT'],
      ['EMAIL', 'FAILED'],
      ['SMS', 'SENT'],
      ['PUSH', 'SKIPPED'],
    ]);
    expect(JSON.stringify(results)).not.toContain('secret');
  });

  it('never calls a provider that is not configured', async () => {
    const { service, sender } = setup([]);
    const results = await service.dispatch(payload);
    expect(results.filter((r) => r.status === 'SENT')).toHaveLength(1);
    expect(sender.sendEmail).not.toHaveBeenCalled();
    expect(sender.sendSms).not.toHaveBeenCalled();
  });

  it.each([new SendgridProvider(), new SesProvider()])(
    'unconfigured mail providers reject instead of dropping mail',
    async (provider) => {
      expect(provider.isConfigured()).toBe(false);
      await expect(
        provider.send({ to: 'a@x.test', subject: 's', html: 'h' }),
      ).rejects.toBeInstanceOf(MailerNotConfiguredError);
    },
  );

  it('treats an AfroSMS HTTP 200 without acknowledgement as a failure', async () => {
    jest.spyOn(Env, 'afroSmsToken', 'get').mockReturnValue('token');
    const fetchMock = jest.spyOn(global, 'fetch');
    const sms = new AfroSmsService(logger as any);

    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ acknowledge: 'error' })),
    );
    await expect(sms.send('+251900000000', 'm')).rejects.toThrow(/rejected/);

    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ acknowledge: 'success' })),
    );
    await expect(sms.send('+251900000000', 'm')).resolves.toBeUndefined();
    jest.restoreAllMocks();
  });
});
