# Postman

- **Collection:** `TOP-DS-IMS.postman_collection.json` — import into Postman or Insomnia.
- **Regenerate:** from repo root run `pnpm gen:postman` (or `npm run gen:postman`).
- **Variables:** set `baseUrl` (e.g. `http://localhost:3000`), `accessToken` (JWT from login), and optionally `refreshToken` / `userId` for chained requests.
- **Swagger UI:** when enabled, OpenAPI is at `/api/docs` (see `SWAGGER_ENABLED` in non-dev).
- **Multipart:** document upload routes (`POST /documents/upload`, `POST /documents/:id/upload-version`) are listed under **Documents — multipart (manual)**; configure `form-data` + file fields in Postman manually.
