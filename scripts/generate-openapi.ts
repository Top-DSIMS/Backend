import { writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { NestFactory } from '@nestjs/core';
import openapiTS from 'openapi-typescript';
import { AppModule } from '../src/app.module';
import { buildSwaggerConfig } from '../src/swagger/swagger.config';
import { SwaggerModule } from '@nestjs/swagger';

async function main() {
  const app = await NestFactory.create(AppModule, { logger: false });
  const document = SwaggerModule.createDocument(app, buildSwaggerConfig());
  const openapiPath = resolve(process.cwd(), 'docs/openapi.json');
  const typePath = resolve(process.cwd(), 'docs/openapi.d.ts');

  await writeFile(openapiPath, JSON.stringify(document, null, 2), 'utf8');
  const output = await openapiTS(document as never);
  await writeFile(typePath, String(output), 'utf8');

  await app.close();
  // eslint-disable-next-line no-console
  console.log(`Wrote ${openapiPath} and ${typePath}`);
}

void main();
