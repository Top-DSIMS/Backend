/** `jane.doe@example.com` → `j***@example.com`, for logs. */
export function maskEmail(email: string | null | undefined): string {
  const [local, domain] = (email ?? '').split('@');
  return local && domain ? `${local[0]}***@${domain}` : '[redacted]';
}
