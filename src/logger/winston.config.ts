import * as winston from 'winston';
import DailyRotateFile from 'winston-daily-rotate-file';
import LokiTransport from 'winston-loki';
import { Env } from '../utils/env';
import type { NodeEnv } from '../utils/env';

export type { NodeEnv };

function getConsoleFormat(env: NodeEnv): winston.Logform.Format {
  if (env === 'development') {
    return winston.format.combine(
      winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
      winston.format.colorize({ all: true }),
      winston.format.printf(({ timestamp, level, message, ...meta }) => {
        const metaStr = Object.keys(meta).length
          ? ` ${JSON.stringify(meta)}`
          : '';
        return `${timestamp} [${level}] ${message}${metaStr}`;
      }),
    );
  }
  return getJsonFormat();
}

function getJsonFormat(): winston.Logform.Format {
  return winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({ stack: true }),
    winston.format.json(),
  );
}

function createFileTransport(env: NodeEnv): DailyRotateFile {
  return new DailyRotateFile({
    dirname: Env.logDir,
    filename: `${Env.appName}-%DATE%.log`,
    datePattern: 'YYYY-MM-DD',
    maxSize: '20m',
    maxFiles: env === 'production' ? '14d' : '7d',
    format: getJsonFormat(),
    level: Env.logLevel,
  });
}

function createLokiTransport(): winston.transport | null {
  if (!Env.lokiHost) return null;

  const labels: Record<string, string> = {};
  Env.lokiLabels.split(',').forEach((pair) => {
    const [k, v] = pair.split('=').map((s) => s.trim());
    if (k && v) labels[k] = v;
  });

  return new LokiTransport({
    host: Env.lokiHost,
    labels,
    json: true,
    batching: true,
    replaceTimestamp: true,
    level: Env.logLevel,
  }) as winston.transport;
}

function createTransports(env: NodeEnv): winston.transport[] {
  const transports: winston.transport[] = [
    new winston.transports.Console({
      format: getConsoleFormat(env),
      level: Env.logLevel,
    }),
  ];

  if (env === 'staging' || env === 'production') {
    transports.push(createFileTransport(env));
  }

  if (env === 'production') {
    const loki = createLokiTransport();
    if (loki) transports.push(loki);
  }

  return transports;
}

export function getWinstonOptions(): winston.LoggerOptions {
  const env = Env.nodeEnv;
  return {
    level: Env.logLevel,
    defaultMeta: { service: Env.appName, env },
    transports: createTransports(env),
    exitOnError: false,
  };
}
