import { Global, Module } from '@nestjs/common';
import { WinstonModule } from 'nest-winston';
import { LoggerService } from './logger.service';
import { getWinstonOptions } from './winston.config';

@Global()
@Module({
  imports: [WinstonModule.forRoot(getWinstonOptions())],
  providers: [LoggerService],
  exports: [LoggerService],
})
export class LoggerModule {}
