import { ValidationPipe } from '@nestjs/common';
import { ListChecklistsQueryDto } from '@/modules/learning/checklists/dto/list-checklists-query.dto';
import { ListQuestionsQueryDto } from '@/modules/learning/questions/dto/list-questions-query.dto';

describe('QueryBoolean under the global pipe options', () => {
  const pipe = new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
    transformOptions: { enableImplicitConversion: true },
  });

  it.each([ListChecklistsQueryDto, ListQuestionsQueryDto])(
    'reads false as false in %p',
    async (metatype) => {
      const parse = (isActive?: string) =>
        pipe.transform(isActive === undefined ? {} : { isActive }, {
          type: 'query',
          metatype,
        });
      expect((await parse('false')).isActive).toBe(false);
      expect((await parse('true')).isActive).toBe(true);
      expect((await parse()).isActive).toBeUndefined();
      await expect(parse('maybe')).rejects.toThrow();
    },
  );
});
