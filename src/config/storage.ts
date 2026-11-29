// ===============================
// Storage configuration
// ===============================
// STORAGE_TYPE: "s3" | "local"  (default: "local")
//
// S3 env vars:
//   AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY
//   AWS_S3_REGION_NAME       — AWS region (default: us-east-1)
//   AWS_STORAGE_BUCKET_NAME  — S3 bucket name
//   AWS_S3_CUSTOM_DOMAIN     — CloudFront / custom CDN domain (optional)
//                              If set, file URLs are https://<domain>/<key>
//                              Otherwise falls back to https://<bucket>.s3.<region>.amazonaws.com/<key>
//   AWS_S3_USE_SSL           — "True"/"False" (default: True)
//   AWS_S3_VERIFY            — "True"/"False" SSL cert verification (default: True)
//
// Local env vars:
//   LOCAL_UPLOAD_PATH        — directory to store uploads (default: "uploads")
//   MEDIA_URL                — base URL for serving local files (default: http://localhost:3000)
//   LOCAL_UPLOAD_URL_SECRET  — when set, GET/HEAD /uploads/* require ?exp=&sig= (HMAC); API URLs are signed
//   LOCAL_UPLOAD_URL_TTL_SECONDS — signed link lifetime (default 604800 = 7 days)

const parseBool = (val: string | undefined, defaultVal: boolean): boolean => {
  if (val === undefined) return defaultVal;
  return val.toLowerCase() !== 'false' && val !== '0';
};

const storageConfig = {
  storageType: (process.env.STORAGE_TYPE ?? 'local') as 's3' | 'local',
  aws: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID ?? '',
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY ?? '',
    region:
      process.env.AWS_S3_REGION_NAME ?? process.env.AWS_REGION ?? 'us-east-1',
    bucket:
      process.env.AWS_STORAGE_BUCKET_NAME ??
      process.env.AWS_S3_BUCKET_NAME ??
      '',
    customDomain: process.env.AWS_S3_CUSTOM_DOMAIN ?? '',
    useSSL: parseBool(process.env.AWS_S3_USE_SSL, true),
    verify: parseBool(process.env.AWS_S3_VERIFY, true),
  },
  local: {
    uploadPath: process.env.LOCAL_UPLOAD_PATH ?? 'uploads',
    mediaUrl:
      process.env.MEDIA_URL ?? process.env.BASE_URL ?? 'http://localhost:3000',
  },
};

export default storageConfig;
