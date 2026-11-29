import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { UploadedFileRequest } from '../interceptors/file-upload.interceptor';

export const UploadedFiles = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext) => {
    const req = ctx.switchToHttp().getRequest<UploadedFileRequest>();
    return req.uploadedFiles ?? [];
  },
);

export const UploadBody = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext) => {
    const req = ctx.switchToHttp().getRequest<UploadedFileRequest>();
    return req.parsedBody ?? {};
  },
);
