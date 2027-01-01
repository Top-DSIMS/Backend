import { QueueModule } from '@/modules/queue/queue.module';

describe('QueueModule', () => {
  const saved = process.env.REDIS_HOST;
  afterEach(() => {
    if (saved === undefined) delete process.env.REDIS_HOST;
    else process.env.REDIS_HOST = saved;
  });

  it.each([undefined, '', '  '])(
    'opens no queue when REDIS_HOST is %p',
    (v) => {
      if (v === undefined) delete process.env.REDIS_HOST;
      else process.env.REDIS_HOST = v;
      expect(QueueModule.register().imports).toBeUndefined();
    },
  );

  it('registers the queues when REDIS_HOST is set', () => {
    process.env.REDIS_HOST = 'redis.internal';
    expect(QueueModule.register().imports).toHaveLength(6);
  });
});
