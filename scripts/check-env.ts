import 'dotenv/config';
import { validateEnv } from '../src/config/env.schema';

try {
  validateEnv(process.env);
  // eslint-disable-next-line no-console
  console.log('Environment validation passed.');
} catch (error) {
  // eslint-disable-next-line no-console
  console.error('Environment validation failed.');
  // eslint-disable-next-line no-console
  console.error(error);
  process.exit(1);
}
