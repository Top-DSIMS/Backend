# GitHub Actions — Required Secrets

Add these secrets at **Settings → Secrets and variables → Actions → New repository secret**
for both the `Jobtennis21` and `KalabAmssalu` collaborators' forks, or at the org level.

| Secret name              | Description                                              |
|--------------------------|----------------------------------------------------------|
| `AWS_ACCESS_KEY_ID`      | IAM user access key with ECR push permissions            |
| `AWS_SECRET_ACCESS_KEY`  | IAM user secret key                                      |

Optional application env (document in your deploy manifest / runtime config, not necessarily in GitHub):

| Variable | Description |
|----------|-------------|
| `LOCAL_UPLOAD_URL_SECRET` | When `STORAGE_TYPE=local`, set to enable HMAC-signed `/uploads/*` links; unsigned GET/HEAD are rejected. |
| `LOCAL_UPLOAD_URL_TTL_SECONDS` | Signed link lifetime (default 604800). |

> **Important:** Rotate your AWS credentials immediately if they were ever committed to
> source code or shared in plaintext. Create a new IAM key pair and store only the new
> values here.

## Minimum IAM permissions required

Attach the following inline policy to the IAM user whose keys are stored above:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "ECRAuth",
      "Effect": "Allow",
      "Action": "ecr:GetAuthorizationToken",
      "Resource": "*"
    },
    {
      "Sid": "ECRPush",
      "Effect": "Allow",
      "Action": [
        "ecr:BatchCheckLayerAvailability",
        "ecr:CompleteLayerUpload",
        "ecr:InitiateLayerUpload",
        "ecr:PutImage",
        "ecr:UploadLayerPart",
        "ecr:BatchGetImage",
        "ecr:GetDownloadUrlForLayer",
        "ecr:DescribeRepositories",
        "ecr:CreateRepository"
      ],
      "Resource": "arn:aws:ecr:us-east-1:*:repository/syncpro-backend"
    }
  ]
}
```

## ECR repository

Make sure the ECR repository `syncpro-backend` exists in `us-east-1` before the first run:

```bash
aws ecr create-repository \
  --repository-name syncpro-backend \
  --region us-east-1 \
  --image-scanning-configuration scanOnPush=true \
  --encryption-configuration encryptionType=AES256
```
