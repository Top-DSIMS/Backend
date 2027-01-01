import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateTrainingSessionDto } from '../../../../src/modules/practical-training/scheduling/dto/create-session.dto';
import { CreateWaitlistEntryDto } from '../../../../src/modules/practical-training/scheduling/dto/waitlist-availability.dto';
import { ListAttendanceQueryDto } from '../../../../src/modules/practical-training/attendance/dto/attendance-correction.dto';
import { CreateAccidentReportDto } from '../../../../src/modules/safety/dto/safety.dto';

const BETTER_AUTH_ID = 'FYlpm4hwUeefywxwm30I7OHa3b6TOVwI';
const UUID_ID = '3b241101-e2bb-4255-8caf-4136c566a962';

async function invalidFields(dto: new () => object, body: object) {
  const errors = await validate(plainToInstance(dto, body));
  return errors.map((e) => e.property);
}

describe('IsUserId on student references', () => {
  it.each([
    ['session', CreateTrainingSessionDto],
    ['waitlist', CreateWaitlistEntryDto],
    ['attendance', ListAttendanceQueryDto],
    ['accident', CreateAccidentReportDto],
  ])('%s DTO accepts both id formats and rejects junk', async (_n, dto) => {
    for (const id of [BETTER_AUTH_ID, UUID_ID]) {
      expect(await invalidFields(dto, { traineeUserId: id })).not.toContain(
        'traineeUserId',
      );
    }
    for (const id of ["x' OR 1=1", '', 'a b c d e f g h', 42]) {
      expect(await invalidFields(dto, { traineeUserId: id })).toContain(
        'traineeUserId',
      );
    }
  });
});
