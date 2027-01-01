import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  EnrollmentStatus,
  SessionStatus,
} from '../../../../prisma/generated/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { generateReferenceId } from '../../../utils/reference-id';
import { requireTrainee } from '../../enrollment/shared/trainee-identity';
import {
  RateTrainerDto,
  TrainerRatingsQueryDto,
} from './dto/trainer-rating.dto';
import {
  MIN_RATINGS_TO_SHOW,
  SESSIONS_PER_RATING,
  toRatingSummary,
} from './trainer-rating.util';

const COURSE_ENDED: EnrollmentStatus[] = [
  EnrollmentStatus.TRAINING_COMPLETED,
  EnrollmentStatus.ELIGIBLE_FOR_NATIONAL_EXAM,
];

@Injectable()
export class TrainerRatingService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * The trainee rates the trainer of one of their completed sessions. Open
   * after every fifth completed session and once the course has ended.
   */
  async rate(traineeUserId: string, dto: RateTrainerDto) {
    const db = this.prisma.client;
    const trainee = await requireTrainee(db, traineeUserId);
    const session = await db.trainingSession.findFirst({
      where: { id: dto.sessionId, traineeUserId },
      select: { id: true, status: true, trainerUserId: true, startAt: true },
    });
    if (!session) throw new NotFoundException('Training session not found');
    if (session.status !== SessionStatus.COMPLETED) {
      throw new BadRequestException('Only a completed session can be rated');
    }

    const [position, ended] = await Promise.all([
      db.trainingSession.count({
        where: {
          traineeUserId,
          status: SessionStatus.COMPLETED,
          startAt: { lte: session.startAt },
        },
      }),
      db.enrollment.count({
        where: {
          traineeProfileId: trainee.id,
          deletedAt: null,
          status: { in: COURSE_ENDED },
        },
      }),
    ]);
    if (position % SESSIONS_PER_RATING !== 0 && ended === 0) {
      throw new BadRequestException(
        'Ratings open after every fifth completed session and at course end',
      );
    }

    const existing = await db.feedbackRating.findFirst({
      where: { traineeProfileId: trainee.id, sessionId: session.id },
      select: { id: true },
    });
    if (existing) {
      throw new ConflictException('You have already rated this session');
    }

    return db.feedbackRating.create({
      data: {
        referenceId: await generateReferenceId(db, 'feedbackRating', 'RAT'),
        traineeProfileId: trainee.id,
        trainerUserId: session.trainerUserId,
        sessionId: session.id,
        rating: dto.rating,
        comment: dto.comment?.trim() || null,
      },
      select: {
        id: true,
        referenceId: true,
        sessionId: true,
        rating: true,
        comment: true,
        createdAt: true,
      },
    });
  }

  /** School-wide average for the management dashboard. */
  async overall() {
    const result = await this.prisma.client.feedbackRating.aggregate({
      where: { trainerUserId: { not: null } },
      _avg: { rating: true },
      _count: { _all: true },
    });
    return {
      ...toRatingSummary(result._count._all, result._avg.rating),
      minimumResponses: MIN_RATINGS_TO_SHOW,
    };
  }

  /**
   * Ratings of one trainer. Entries carry no trainee identity and, like the
   * average, stay hidden until there are enough to keep them anonymous.
   */
  async forTrainer(trainerProfileId: string, query: TrainerRatingsQueryDto) {
    const limit = Math.min(query.limit ?? 20, 100);
    const offset = query.offset ?? 0;
    const trainer = await this.prisma.client.trainerProfile.findFirst({
      where: { id: trainerProfileId, deletedAt: null },
      select: { userId: true },
    });
    if (!trainer) {
      throw new NotFoundException(`Trainer ${trainerProfileId} not found`);
    }
    const where = { trainerUserId: trainer.userId };
    const stats = await this.prisma.client.feedbackRating.aggregate({
      where,
      _avg: { rating: true },
      _count: { _all: true },
    });
    const total = stats._count._all;
    const data =
      total >= MIN_RATINGS_TO_SHOW
        ? await this.prisma.client.feedbackRating.findMany({
            where,
            select: { id: true, rating: true, comment: true, createdAt: true },
            orderBy: { createdAt: 'desc' },
            take: limit,
            skip: offset,
          })
        : [];
    return {
      summary: {
        ...toRatingSummary(total, stats._avg.rating),
        minimumResponses: MIN_RATINGS_TO_SHOW,
      },
      data,
      total,
      limit,
      offset,
    };
  }
}
