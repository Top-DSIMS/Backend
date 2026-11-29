#!/usr/bin/env bash
# Build the production image using the same Dockerfile as CI / ECR.
# Run from anywhere; paths are resolved relative to the repository root.
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
TAG="${1:-syncpro-backend:local}"
exec docker build -f "${ROOT}/infrastructure/docker/Dockerfile" -t "${TAG}" "${ROOT}"
