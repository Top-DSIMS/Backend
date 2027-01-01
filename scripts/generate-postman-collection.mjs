/**
 * Generates docs/postman/TOP-DS-IMS.postman_collection.json (v2.1).
 * Run: node scripts/generate-postman-collection.mjs
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outPath = path.join(
  __dirname,
  '..',
  'docs',
  'postman',
  'TOP-DS-IMS.postman_collection.json',
);

/** @typedef {{ name: string, method: string, path: string, auth?: 'bearer'|'none', body?: object, query?: {key:string, value:string}[] }} Req */

/** @type {{ name: string, item: (Req | { name: string, item: Req[] })[] }[]} */
const folders = [
  {
    name: 'Health',
    item: [
      {
        name: 'Liveness',
        method: 'GET',
        path: '/api/v1/health/live',
        auth: 'none',
      },
      {
        name: 'Full check',
        method: 'GET',
        path: '/api/v1/health',
        auth: 'none',
      },
    ],
  },
  {
    name: 'Auth',
    item: [
      {
        name: 'Register',
        method: 'POST',
        path: '/api/v1/auth/register',
        auth: 'none',
        body: {
          name: 'Test User',
          email: 'user@example.com',
          password: 'S3cur3P@ss!',
        },
      },
      {
        name: 'Login',
        method: 'POST',
        path: '/api/v1/auth/login',
        auth: 'none',
        body: { email: 'user@example.com', password: 'S3cur3P@ss!' },
      },
      {
        name: 'Logout',
        method: 'POST',
        path: '/api/v1/auth/logout',
        auth: 'none',
      },
      {
        name: 'Refresh',
        method: 'POST',
        path: '/api/v1/auth/refresh',
        auth: 'none',
        body: { refreshToken: '{{refreshToken}}' },
      },
      {
        name: 'Session',
        method: 'GET',
        path: '/api/v1/auth/session',
        auth: 'bearer',
      },
    ],
  },
  {
    name: 'Registrar and Management',
    item: [
      {
        name: 'Create staff account (admin only)',
        method: 'POST',
        path: '/api/v1/admins/users',
        auth: 'bearer',
        body: {
          name: 'Staff Person',
          staffRole: 'registrar',
          email: 'staff@example.com',
          password: 'S3cur3P@ss!',
        },
      },
      {
        name: 'Students',
        method: 'GET',
        path: '/api/v1/students',
        auth: 'bearer',
      },
      {
        name: 'Update student',
        method: 'PATCH',
        path: '/api/v1/students/{{traineeProfileId}}',
        auth: 'bearer',
        body: { firstName: 'Abebe', city: 'Adama' },
      },
      {
        name: 'Payment status of enrollments',
        method: 'GET',
        path: '/api/v1/financial/enrollments/payment-status',
        auth: 'bearer',
      },
      {
        name: 'Payment status',
        method: 'GET',
        path: '/api/v1/enrollments/{{enrollmentId}}/payment-status',
        auth: 'bearer',
      },
      {
        name: 'Record payment',
        method: 'POST',
        path: '/api/v1/enrollments/{{enrollmentId}}/payments',
        auth: 'bearer',
        body: { amount: 7500, method: 'CASH' },
      },
      {
        name: 'Download enrollment document',
        method: 'GET',
        path: '/api/v1/enrollments/{{enrollmentId}}/documents/{{documentId}}/download',
        auth: 'bearer',
      },
      {
        name: 'Branches',
        method: 'GET',
        path: '/api/v1/branches',
        auth: 'bearer',
      },
      { name: 'Yards', method: 'GET', path: '/api/v1/yards', auth: 'bearer' },
      {
        name: 'Exam attempts',
        method: 'GET',
        path: '/api/v1/learning/exam-attempts',
        auth: 'bearer',
      },
      {
        name: 'Trainer rating summary',
        method: 'GET',
        path: '/api/v1/practical-training/trainers/ratings/summary',
        auth: 'bearer',
      },
      {
        name: 'Remove trainer',
        method: 'DELETE',
        path: '/api/v1/practical-training/trainers/{{trainerProfileId}}',
        auth: 'bearer',
      },
      {
        name: 'My preferences',
        method: 'GET',
        path: '/api/v1/users/me/preferences',
        auth: 'bearer',
      },
      {
        name: 'Update my preferences',
        method: 'PATCH',
        path: '/api/v1/users/me/preferences',
        auth: 'bearer',
        body: { theme: 'dark' },
      },
    ],
  },
  {
    name: 'Me',
    item: [{ name: 'Me', method: 'GET', path: '/api/v1/me', auth: 'bearer' }],
  },
  {
    name: 'Users',
    item: [
      {
        name: 'List users',
        method: 'GET',
        path: '/api/v1/users',
        auth: 'bearer',
        query: [{ key: 'limit', value: '20' }],
      },
      {
        name: 'Me profile',
        method: 'GET',
        path: '/api/v1/users/me',
        auth: 'bearer',
      },
      {
        name: 'Me permissions',
        method: 'GET',
        path: '/api/v1/users/me/permissions',
        auth: 'bearer',
      },
      {
        name: 'Me FCM token',
        method: 'PATCH',
        path: '/api/v1/users/me/fcm-token',
        auth: 'bearer',
        body: { fcmToken: 'fcm-device-token-placeholder' },
      },
      {
        name: 'Get user',
        method: 'GET',
        path: '/api/v1/users/:id',
        auth: 'bearer',
      },
      {
        name: 'Update user',
        method: 'PATCH',
        path: '/api/v1/users/:id',
        auth: 'bearer',
        body: { name: 'Updated' },
      },
      {
        name: 'Delete user',
        method: 'DELETE',
        path: '/api/v1/users/:id',
        auth: 'bearer',
      },
      {
        name: 'Update status',
        method: 'PATCH',
        path: '/api/v1/users/:id/status',
        auth: 'bearer',
        body: {},
      },
      {
        name: 'Get preferences',
        method: 'GET',
        path: '/api/v1/users/:id/preferences',
        auth: 'bearer',
      },
      {
        name: 'Patch preferences',
        method: 'PATCH',
        path: '/api/v1/users/:id/preferences',
        auth: 'bearer',
        body: { theme: 'dark' },
      },
      {
        name: 'Get address',
        method: 'GET',
        path: '/api/v1/users/:id/address',
        auth: 'bearer',
      },
      {
        name: 'Patch address',
        method: 'PATCH',
        path: '/api/v1/users/:id/address',
        auth: 'bearer',
        body: { street: '1 Main St', country: 'ET' },
      },
      {
        name: 'Get security',
        method: 'GET',
        path: '/api/v1/users/:id/security',
        auth: 'bearer',
      },
      {
        name: 'Enable 2FA',
        method: 'POST',
        path: '/api/v1/users/:id/security/enable-2fa',
        auth: 'bearer',
      },
      {
        name: 'Disable 2FA',
        method: 'POST',
        path: '/api/v1/users/:id/security/disable-2fa',
        auth: 'bearer',
      },
      {
        name: 'Verify 2FA',
        method: 'POST',
        path: '/api/v1/users/:id/security/verify-2fa',
        auth: 'bearer',
        body: { code: '123456' },
      },
      {
        name: 'Backup codes',
        method: 'GET',
        path: '/api/v1/users/:id/security/backup-codes',
        auth: 'bearer',
      },
      {
        name: 'User groups',
        method: 'GET',
        path: '/api/v1/users/:id/groups',
        auth: 'bearer',
      },
      {
        name: 'User roles',
        method: 'GET',
        path: '/api/v1/users/:id/roles',
        auth: 'bearer',
      },
      {
        name: 'User audit logs',
        method: 'GET',
        path: '/api/v1/users/:id/audit-logs',
        auth: 'bearer',
      },
    ],
  },
  {
    name: 'Admins',
    item: [
      {
        name: 'List admins',
        method: 'GET',
        path: '/api/v1/admins',
        auth: 'bearer',
      },
      {
        name: 'Get admin',
        method: 'GET',
        path: '/api/v1/admins/:id',
        auth: 'bearer',
      },
      {
        name: 'Create admin',
        method: 'POST',
        path: '/api/v1/admins',
        auth: 'bearer',
        body: { userId: '{{userId}}' },
      },
      {
        name: 'Update admin',
        method: 'PATCH',
        path: '/api/v1/admins/:id',
        auth: 'bearer',
        body: { isSuperAdmin: false },
      },
      {
        name: 'Remove admin',
        method: 'DELETE',
        path: '/api/v1/admins/:id',
        auth: 'bearer',
      },
    ],
  },
  {
    name: 'Admin — User Management',
    item: [
      {
        name: 'List users',
        method: 'GET',
        path: '/api/v1/admins/users',
        auth: 'bearer',
      },
      {
        name: 'Get user',
        method: 'GET',
        path: '/api/v1/admins/users/:id',
        auth: 'bearer',
      },
      {
        name: 'Create user',
        method: 'POST',
        path: '/api/v1/admins/users',
        auth: 'bearer',
        body: {
          name: 'New',
          email: 'new@example.com',
          password: 'S3cur3P@ss!',
        },
      },
      {
        name: 'Update user',
        method: 'PATCH',
        path: '/api/v1/admins/users/:id',
        auth: 'bearer',
        body: {},
      },
      {
        name: 'Delete user',
        method: 'DELETE',
        path: '/api/v1/admins/users/:id',
        auth: 'bearer',
      },
      {
        name: 'Restore user',
        method: 'PATCH',
        path: '/api/v1/admins/users/:id/restore',
        auth: 'bearer',
      },
      {
        name: 'Verify email',
        method: 'PATCH',
        path: '/api/v1/admins/users/:id/verify-email',
        auth: 'bearer',
      },
      {
        name: 'Update status',
        method: 'PATCH',
        path: '/api/v1/admins/users/:id/status',
        auth: 'bearer',
        body: {},
      },
      {
        name: 'Update role',
        method: 'PATCH',
        path: '/api/v1/admins/users/:id/role',
        auth: 'bearer',
        body: { role: 'USER' },
      },
      {
        name: 'Bulk assign roles',
        method: 'POST',
        path: '/api/v1/admins/users/:id/roles',
        auth: 'bearer',
        body: { customRoleIds: [] },
      },
      {
        name: 'User audit logs',
        method: 'GET',
        path: '/api/v1/admins/users/:id/audit-logs',
        auth: 'bearer',
      },
    ],
  },
  {
    name: 'Groups',
    item: [
      {
        name: 'List groups',
        method: 'GET',
        path: '/api/v1/groups',
        auth: 'bearer',
      },
      {
        name: 'Get group',
        method: 'GET',
        path: '/api/v1/groups/:id',
        auth: 'bearer',
      },
      {
        name: 'Create group',
        method: 'POST',
        path: '/api/v1/groups',
        auth: 'bearer',
        body: { name: 'Team A' },
      },
      {
        name: 'Update group',
        method: 'PATCH',
        path: '/api/v1/groups/:id',
        auth: 'bearer',
        body: {},
      },
      {
        name: 'Delete group',
        method: 'DELETE',
        path: '/api/v1/groups/:id',
        auth: 'bearer',
      },
      {
        name: 'Add member',
        method: 'POST',
        path: '/api/v1/groups/:id/members',
        auth: 'bearer',
        body: { userId: '{{userId}}' },
      },
      {
        name: 'Remove member',
        method: 'DELETE',
        path: '/api/v1/groups/:id/members/:userId',
        auth: 'bearer',
      },
    ],
  },
  {
    name: 'Documents',
    item: [
      {
        name: 'List documents',
        method: 'GET',
        path: '/api/v1/documents',
        auth: 'bearer',
      },
      {
        name: 'List by entity',
        method: 'GET',
        path: '/api/v1/documents/entity/:entityType/:entityId',
        auth: 'bearer',
      },
      {
        name: 'Folders',
        method: 'GET',
        path: '/api/v1/documents/folders',
        auth: 'bearer',
      },
      {
        name: 'Get folder',
        method: 'GET',
        path: '/api/v1/documents/folders/:id',
        auth: 'bearer',
      },
      {
        name: 'Shared with me',
        method: 'GET',
        path: '/api/v1/documents/shared-with-me',
        auth: 'bearer',
      },
      {
        name: 'Get document',
        method: 'GET',
        path: '/api/v1/documents/:id',
        auth: 'bearer',
      },
      {
        name: 'Versions',
        method: 'GET',
        path: '/api/v1/documents/:id/versions',
        auth: 'bearer',
      },
      {
        name: 'Shares',
        method: 'GET',
        path: '/api/v1/documents/:id/shares',
        auth: 'bearer',
      },
      {
        name: 'Create document',
        method: 'POST',
        path: '/api/v1/documents',
        auth: 'bearer',
        body: {},
      },
      {
        name: 'Bulk delete',
        method: 'POST',
        path: '/api/v1/documents/bulk-delete',
        auth: 'bearer',
        body: { referenceIds: [] },
      },
      {
        name: 'Share',
        method: 'POST',
        path: '/api/v1/documents/:id/share',
        auth: 'bearer',
        body: {},
      },
      {
        name: 'Update document',
        method: 'PATCH',
        path: '/api/v1/documents/:id',
        auth: 'bearer',
        body: {},
      },
      {
        name: 'Delete by ref',
        method: 'DELETE',
        path: '/api/v1/documents/ref/:referenceId',
        auth: 'bearer',
      },
      {
        name: 'Delete document',
        method: 'DELETE',
        path: '/api/v1/documents/:id',
        auth: 'bearer',
      },
      {
        name: 'Delete share',
        method: 'DELETE',
        path: '/api/v1/documents/:id/shares/:shareId',
        auth: 'bearer',
      },
      {
        name: 'Create folder',
        method: 'POST',
        path: '/api/v1/documents/folders',
        auth: 'bearer',
        body: {},
      },
      {
        name: 'Update folder',
        method: 'PATCH',
        path: '/api/v1/documents/folders/:id',
        auth: 'bearer',
        body: {},
      },
      {
        name: 'Delete folder',
        method: 'DELETE',
        path: '/api/v1/documents/folders/:id',
        auth: 'bearer',
      },
      {
        name: 'Get version',
        method: 'GET',
        path: '/api/v1/documents/:id/versions/:versionId',
        auth: 'bearer',
      },
      {
        name: 'Delete version',
        method: 'DELETE',
        path: '/api/v1/documents/:id/versions/:versionId',
        auth: 'bearer',
      },
    ],
  },
  {
    name: 'Storage',
    item: [
      {
        name: 'Info',
        method: 'GET',
        path: '/api/v1/storage/info',
        auth: 'bearer',
      },
      {
        name: 'Debug config',
        method: 'GET',
        path: '/api/v1/storage/debug/config',
        auth: 'none',
      },
      {
        name: 'Debug S3',
        method: 'GET',
        path: '/api/v1/storage/debug/test-s3',
        auth: 'none',
      },
    ],
  },
  {
    name: 'Approvals',
    item: [
      {
        name: 'List',
        method: 'GET',
        path: '/api/v1/approvals',
        auth: 'bearer',
      },
      {
        name: 'Get',
        method: 'GET',
        path: '/api/v1/approvals/:id',
        auth: 'bearer',
      },
      {
        name: 'Timeline',
        method: 'GET',
        path: '/api/v1/approvals/:id/timeline',
        auth: 'bearer',
      },
      {
        name: 'Create',
        method: 'POST',
        path: '/api/v1/approvals',
        auth: 'bearer',
        body: { entityType: 'GENERIC' },
      },
      {
        name: 'Update',
        method: 'PATCH',
        path: '/api/v1/approvals/:id',
        auth: 'bearer',
        body: {},
      },
      {
        name: 'Submit',
        method: 'POST',
        path: '/api/v1/approvals/:id/submit',
        auth: 'bearer',
      },
      {
        name: 'Approve',
        method: 'POST',
        path: '/api/v1/approvals/:id/approve',
        auth: 'bearer',
      },
      {
        name: 'Reject',
        method: 'POST',
        path: '/api/v1/approvals/:id/reject',
        auth: 'bearer',
        body: {},
      },
      {
        name: 'Resubmit',
        method: 'POST',
        path: '/api/v1/approvals/:id/resubmit',
        auth: 'bearer',
        body: {},
      },
    ],
  },
  {
    name: 'Approval Workflows',
    item: [
      {
        name: 'Create',
        method: 'POST',
        path: '/api/v1/approval-workflows',
        auth: 'bearer',
        body: { name: 'WF', scopeType: 'GLOBAL' },
      },
      {
        name: 'List',
        method: 'GET',
        path: '/api/v1/approval-workflows',
        auth: 'bearer',
      },
      {
        name: 'Get',
        method: 'GET',
        path: '/api/v1/approval-workflows/:id',
        auth: 'bearer',
      },
      {
        name: 'Update',
        method: 'PATCH',
        path: '/api/v1/approval-workflows/:id',
        auth: 'bearer',
        body: {},
      },
      {
        name: 'Delete',
        method: 'DELETE',
        path: '/api/v1/approval-workflows/:id',
        auth: 'bearer',
      },
      {
        name: 'Add stage',
        method: 'POST',
        path: '/api/v1/approval-workflows/:id/stages',
        auth: 'bearer',
        body: { name: 'Stage 1' },
      },
      {
        name: 'Update stage',
        method: 'PATCH',
        path: '/api/v1/approval-workflows/:id/stages/:stageId',
        auth: 'bearer',
        body: {},
      },
      {
        name: 'Delete stage',
        method: 'DELETE',
        path: '/api/v1/approval-workflows/:id/stages/:stageId',
        auth: 'bearer',
      },
    ],
  },
  {
    name: 'Announcements',
    item: [
      {
        name: 'List',
        method: 'GET',
        path: '/api/v1/announcements',
        auth: 'bearer',
      },
      {
        name: 'Me',
        method: 'GET',
        path: '/api/v1/announcements/me',
        auth: 'bearer',
      },
      {
        name: 'Unread count',
        method: 'GET',
        path: '/api/v1/announcements/unread-count',
        auth: 'bearer',
      },
      {
        name: 'Get',
        method: 'GET',
        path: '/api/v1/announcements/:id',
        auth: 'bearer',
      },
      {
        name: 'Create',
        method: 'POST',
        path: '/api/v1/announcements',
        auth: 'bearer',
        body: { title: 'T', content: 'C', category: 'GENERAL' },
      },
      {
        name: 'Update',
        method: 'PATCH',
        path: '/api/v1/announcements/:id',
        auth: 'bearer',
        body: {},
      },
      {
        name: 'Delete',
        method: 'DELETE',
        path: '/api/v1/announcements/:id',
        auth: 'bearer',
      },
      {
        name: 'Mark read',
        method: 'POST',
        path: '/api/v1/announcements/:id/read',
        auth: 'bearer',
      },
      {
        name: 'Reads',
        method: 'GET',
        path: '/api/v1/announcements/:id/reads',
        auth: 'bearer',
      },
    ],
  },
  {
    name: 'Notifications',
    item: [
      {
        name: 'List',
        method: 'GET',
        path: '/api/v1/notifications',
        auth: 'bearer',
      },
      {
        name: 'Unread count',
        method: 'GET',
        path: '/api/v1/notifications/unread-count',
        auth: 'bearer',
      },
      {
        name: 'Bulk delete',
        method: 'DELETE',
        path: '/api/v1/notifications',
        auth: 'bearer',
        body: { ids: [] },
      },
      {
        name: 'Read all',
        method: 'PATCH',
        path: '/api/v1/notifications/read-all',
        auth: 'bearer',
      },
      {
        name: 'Mark read',
        method: 'PATCH',
        path: '/api/v1/notifications/:id/read',
        auth: 'bearer',
      },
      {
        name: 'Delete',
        method: 'DELETE',
        path: '/api/v1/notifications/:id',
        auth: 'bearer',
      },
      {
        name: 'Bulk send',
        method: 'POST',
        path: '/api/v1/notifications/bulk',
        auth: 'bearer',
        body: {},
      },
    ],
  },
  {
    name: 'Permissions',
    item: [
      {
        name: 'List policies',
        method: 'GET',
        path: '/api/v1/permissions/policies',
        auth: 'bearer',
      },
      {
        name: 'Get policy',
        method: 'GET',
        path: '/api/v1/permissions/policies/:id',
        auth: 'bearer',
      },
      {
        name: 'Create policy',
        method: 'POST',
        path: '/api/v1/permissions/policies',
        auth: 'bearer',
        body: {},
      },
      {
        name: 'Update policy',
        method: 'PATCH',
        path: '/api/v1/permissions/policies/:id',
        auth: 'bearer',
        body: {},
      },
      {
        name: 'Delete policy',
        method: 'DELETE',
        path: '/api/v1/permissions/policies/:id',
        auth: 'bearer',
      },
      {
        name: 'List roles',
        method: 'GET',
        path: '/api/v1/permissions/roles',
        auth: 'bearer',
      },
      {
        name: 'Get role',
        method: 'GET',
        path: '/api/v1/permissions/roles/:id',
        auth: 'bearer',
      },
      {
        name: 'Role users',
        method: 'GET',
        path: '/api/v1/permissions/roles/:id/users',
        auth: 'bearer',
      },
      {
        name: 'Create role',
        method: 'POST',
        path: '/api/v1/permissions/roles',
        auth: 'bearer',
        body: {},
      },
      {
        name: 'Update role',
        method: 'PATCH',
        path: '/api/v1/permissions/roles/:id',
        auth: 'bearer',
        body: {},
      },
      {
        name: 'Delete role',
        method: 'DELETE',
        path: '/api/v1/permissions/roles/:id',
        auth: 'bearer',
      },
      {
        name: 'Assign permission',
        method: 'POST',
        path: '/api/v1/permissions/roles/:id/permissions',
        auth: 'bearer',
        body: {},
      },
      {
        name: 'Assign user',
        method: 'POST',
        path: '/api/v1/permissions/roles/:id/assign',
        auth: 'bearer',
        body: {},
      },
      {
        name: 'Revoke user',
        method: 'DELETE',
        path: '/api/v1/permissions/roles/:id/assign/:userId',
        auth: 'bearer',
      },
      {
        name: 'Revoke permission',
        method: 'DELETE',
        path: '/api/v1/permissions/roles/:roleId/permissions/:permissionId',
        auth: 'bearer',
      },
      {
        name: 'Policy versions',
        method: 'GET',
        path: '/api/v1/permissions/policies/:id/versions',
        auth: 'bearer',
      },
      {
        name: 'Resources',
        method: 'GET',
        path: '/api/v1/permissions/resources',
        auth: 'bearer',
      },
      {
        name: 'Actions',
        method: 'GET',
        path: '/api/v1/permissions/actions',
        auth: 'bearer',
      },
    ],
  },
  {
    name: 'Audit Logs',
    item: [
      {
        name: 'List',
        method: 'GET',
        path: '/api/v1/audit-logs',
        auth: 'bearer',
      },
      {
        name: 'Get',
        method: 'GET',
        path: '/api/v1/audit-logs/:id',
        auth: 'bearer',
      },
    ],
  },
  {
    name: 'System Settings',
    item: [
      {
        name: 'Get',
        method: 'GET',
        path: '/api/v1/system-settings',
        auth: 'bearer',
      },
      {
        name: 'Patch',
        method: 'PATCH',
        path: '/api/v1/system-settings',
        auth: 'bearer',
        body: {},
      },
    ],
  },
  {
    name: 'Financial — Currency',
    item: [
      {
        name: 'Currencies public active',
        method: 'GET',
        path: '/api/v1/financial/currencies/public/active',
        auth: 'none',
      },
      {
        name: 'Currencies list',
        method: 'GET',
        path: '/api/v1/financial/currencies',
        auth: 'bearer',
      },
      {
        name: 'Currency create',
        method: 'POST',
        path: '/api/v1/financial/currencies',
        auth: 'bearer',
        body: { code: 'ETB', name: 'Birr', symbol: 'Br' },
      },
      {
        name: 'Exchange rate create',
        method: 'POST',
        path: '/api/v1/financial/currencies/exchange-rates',
        auth: 'bearer',
        body: { fromCode: 'USD', toCode: 'ETB', rate: '130' },
      },
      {
        name: 'Exchange rates list',
        method: 'GET',
        path: '/api/v1/financial/currencies/exchange-rates',
        auth: 'bearer',
      },
    ],
  },
  {
    name: 'Financial — Fee rules',
    item: [
      {
        name: 'Fee rules list',
        method: 'GET',
        path: '/api/v1/financial/fee-rules',
        auth: 'bearer',
      },
      {
        name: 'Fee rule create',
        method: 'POST',
        path: '/api/v1/financial/fee-rules',
        auth: 'bearer',
        body: {},
      },
      {
        name: 'Fee rule update',
        method: 'PATCH',
        path: '/api/v1/financial/fee-rules/:id',
        auth: 'bearer',
        body: {},
      },
      {
        name: 'Fee rule delete',
        method: 'DELETE',
        path: '/api/v1/financial/fee-rules/:id',
        auth: 'bearer',
      },
    ],
  },
  {
    name: 'Financial — Settings',
    item: [
      {
        name: 'Financial settings get',
        method: 'GET',
        path: '/api/v1/financial/settings',
        auth: 'bearer',
      },
      {
        name: 'Financial settings patch',
        method: 'PATCH',
        path: '/api/v1/financial/settings',
        auth: 'bearer',
        body: {},
      },
    ],
  },
  {
    name: 'Financial — Transactions',
    item: [
      {
        name: 'Checkout session',
        method: 'POST',
        path: '/api/v1/financial/transactions/checkout-sessions',
        auth: 'bearer',
        body: { invoiceReferenceId: 'INV-REF' },
      },
      {
        name: 'Transactions list',
        method: 'GET',
        path: '/api/v1/financial/transactions',
        auth: 'bearer',
      },
      {
        name: 'Transaction get',
        method: 'GET',
        path: '/api/v1/financial/transactions/:referenceId',
        auth: 'bearer',
      },
    ],
  },
  {
    name: 'Financial — Transactions (admin)',
    item: [
      {
        name: 'Admin transactions',
        method: 'GET',
        path: '/api/v1/admin/financial/transactions',
        auth: 'bearer',
      },
      {
        name: 'Admin transaction',
        method: 'GET',
        path: '/api/v1/admin/financial/transactions/:referenceId',
        auth: 'bearer',
      },
    ],
  },
  {
    name: 'Financial — Invoices',
    item: [
      {
        name: 'Invoice create',
        method: 'POST',
        path: '/api/v1/financial/invoices',
        auth: 'bearer',
        body: { currencyCode: 'ETB' },
      },
      {
        name: 'Invoice add line',
        method: 'POST',
        path: '/api/v1/financial/invoices/:id/lines',
        auth: 'bearer',
        body: { description: 'Line', quantity: '1', unitAmount: '10' },
      },
      {
        name: 'Invoice issue',
        method: 'POST',
        path: '/api/v1/financial/invoices/:id/issue',
        auth: 'bearer',
      },
      {
        name: 'Invoice void',
        method: 'POST',
        path: '/api/v1/financial/invoices/:id/void',
        auth: 'bearer',
      },
      {
        name: 'Invoices list',
        method: 'GET',
        path: '/api/v1/financial/invoices',
        auth: 'bearer',
      },
      {
        name: 'Invoice get',
        method: 'GET',
        path: '/api/v1/financial/invoices/:referenceId',
        auth: 'bearer',
      },
    ],
  },
  {
    name: 'Financial — Invoices (admin)',
    item: [
      {
        name: 'Admin invoice',
        method: 'GET',
        path: '/api/v1/admin/financial/invoices/:referenceId',
        auth: 'bearer',
      },
    ],
  },
  {
    name: 'Financial — Providers',
    item: [
      {
        name: 'Providers list',
        method: 'GET',
        path: '/api/v1/financial/providers',
        auth: 'bearer',
      },
      {
        name: 'Provider patch',
        method: 'PATCH',
        path: '/api/v1/financial/providers/:slug',
        auth: 'bearer',
        body: {},
      },
    ],
  },
  {
    name: 'Financial — Chapa',
    item: [
      {
        name: 'Chapa banks',
        method: 'GET',
        path: '/api/v1/financial/chapa/banks',
        auth: 'bearer',
      },
    ],
  },
  {
    name: 'Financial — Payouts',
    item: [
      {
        name: 'Payout create',
        method: 'POST',
        path: '/api/v1/financial/payouts',
        auth: 'bearer',
        body: { amount: '100', currencyCode: 'ETB' },
      },
      {
        name: 'Payouts list',
        method: 'GET',
        path: '/api/v1/financial/payouts',
        auth: 'bearer',
      },
    ],
  },
  {
    name: 'Financial — Payouts (admin)',
    item: [
      {
        name: 'Admin payouts',
        method: 'GET',
        path: '/api/v1/admin/financial/payouts',
        auth: 'bearer',
      },
      {
        name: 'Admin bulk process',
        method: 'POST',
        path: '/api/v1/admin/financial/payouts/bulk-process',
        auth: 'bearer',
        body: { referenceIds: [] },
      },
      {
        name: 'Admin payout process',
        method: 'POST',
        path: '/api/v1/admin/financial/payouts/:referenceId/process',
        auth: 'bearer',
      },
      {
        name: 'Admin payout approve',
        method: 'POST',
        path: '/api/v1/admin/financial/payouts/:referenceId/approve',
        auth: 'bearer',
      },
      {
        name: 'Admin payout reject',
        method: 'POST',
        path: '/api/v1/admin/financial/payouts/:referenceId/reject',
        auth: 'bearer',
        body: {},
      },
    ],
  },
  {
    name: 'Financial — Payout bank accounts',
    item: [
      {
        name: 'Payout bank create',
        method: 'POST',
        path: '/api/v1/financial/payout-bank-accounts',
        auth: 'bearer',
        body: { accountNumber: 'x', accountHolderName: 'Name' },
      },
      {
        name: 'Payout banks list',
        method: 'GET',
        path: '/api/v1/financial/payout-bank-accounts',
        auth: 'bearer',
      },
      {
        name: 'Payout bank default',
        method: 'PATCH',
        path: '/api/v1/financial/payout-bank-accounts/:referenceId/default',
        auth: 'bearer',
      },
      {
        name: 'Payout bank delete',
        method: 'DELETE',
        path: '/api/v1/financial/payout-bank-accounts/:referenceId',
        auth: 'bearer',
      },
    ],
  },
  {
    name: 'Financial — Payout bank (admin)',
    item: [
      {
        name: 'Admin pending banks',
        method: 'GET',
        path: '/api/v1/admin/financial/payout-bank-accounts/pending-verification',
        auth: 'bearer',
      },
      {
        name: 'Admin verify bank',
        method: 'POST',
        path: '/api/v1/admin/financial/payout-bank-accounts/:referenceId/verify',
        auth: 'bearer',
      },
      {
        name: 'Admin reject bank',
        method: 'POST',
        path: '/api/v1/admin/financial/payout-bank-accounts/:referenceId/reject',
        auth: 'bearer',
        body: {},
      },
    ],
  },
  {
    name: 'Financial — Platform wallet',
    item: [
      {
        name: 'Platform wallet',
        method: 'GET',
        path: '/api/v1/admin/financial/platform-wallet',
        auth: 'bearer',
      },
    ],
  },
  {
    name: 'Financial — Wallet rate limit',
    item: [
      {
        name: 'Wallet rate limit',
        method: 'GET',
        path: '/api/v1/financial/wallet-rate-limit/me/:requestType',
        auth: 'bearer',
      },
    ],
  },
  {
    name: 'Financial — Receipts',
    item: [
      {
        name: 'Receipts list',
        method: 'GET',
        path: '/api/v1/financial/receipts',
        auth: 'bearer',
      },
      {
        name: 'Receipt ledger PDF',
        method: 'GET',
        path: '/api/v1/financial/receipts/ledger/:ledgerEntryId/pdf',
        auth: 'bearer',
      },
      {
        name: 'Receipt download',
        method: 'GET',
        path: '/api/v1/financial/receipts/:referenceId/download',
        auth: 'bearer',
      },
    ],
  },
  {
    name: 'Financial — Top-up',
    item: [
      {
        name: 'Topup Chapa',
        method: 'POST',
        path: '/api/v1/financial/topups/chapa',
        auth: 'bearer',
        body: { amount: '100', currencyCode: 'ETB' },
      },
      {
        name: 'Topup status',
        method: 'GET',
        path: '/api/v1/financial/topups/:referenceId/status',
        auth: 'bearer',
      },
    ],
  },
  {
    name: 'Financial — Top-up (admin)',
    item: [
      {
        name: 'Admin topups',
        method: 'GET',
        path: '/api/v1/admin/financial/topups',
        auth: 'bearer',
      },
      {
        name: 'Admin topup cancel',
        method: 'POST',
        path: '/api/v1/admin/financial/topups/:referenceId/cancel',
        auth: 'bearer',
      },
    ],
  },
  {
    name: 'Financial — Wallet (self)',
    item: [
      {
        name: 'Wallet me',
        method: 'GET',
        path: '/api/v1/financial/wallet/me',
        auth: 'bearer',
      },
      {
        name: 'Wallet transactions',
        method: 'GET',
        path: '/api/v1/financial/wallet/me/transactions',
        auth: 'bearer',
      },
      {
        name: 'Wallet by ref',
        method: 'GET',
        path: '/api/v1/financial/wallet/by-reference/:referenceId',
        auth: 'bearer',
      },
    ],
  },
  {
    name: 'Financial — Wallet (admin)',
    item: [
      {
        name: 'Admin wallets',
        method: 'GET',
        path: '/api/v1/admin/financial/wallets',
        auth: 'bearer',
      },
      {
        name: 'Admin wallet',
        method: 'GET',
        path: '/api/v1/admin/financial/wallets/:referenceId',
        auth: 'bearer',
      },
      {
        name: 'Admin wallet txs',
        method: 'GET',
        path: '/api/v1/admin/financial/wallets/:referenceId/transactions',
        auth: 'bearer',
      },
      {
        name: 'Admin adjust balance',
        method: 'POST',
        path: '/api/v1/admin/financial/wallets/:referenceId/adjust-balance',
        auth: 'bearer',
        body: { currencyCode: 'ETB', delta: '10', description: 'Adj' },
      },
      {
        name: 'Admin lock wallet',
        method: 'PATCH',
        path: '/api/v1/admin/financial/wallets/:referenceId/lock',
        auth: 'bearer',
        body: { locked: true },
      },
    ],
  },
  {
    name: 'Financial — Wallet export',
    item: [
      {
        name: 'Wallet export me',
        method: 'GET',
        path: '/api/v1/financial/wallet-export/me',
        auth: 'bearer',
      },
    ],
  },
  {
    name: 'Financial — Wallet export (admin)',
    item: [
      {
        name: 'Admin wallet export',
        method: 'GET',
        path: '/api/v1/admin/financial/wallet-export/:walletReferenceId',
        auth: 'bearer',
      },
    ],
  },
  {
    name: 'Financial — Wallet notifications',
    item: [
      {
        name: 'Wallet notifications',
        method: 'GET',
        path: '/api/v1/financial/wallet-notifications',
        auth: 'bearer',
      },
      {
        name: 'Wallet notification read',
        method: 'PATCH',
        path: '/api/v1/financial/wallet-notifications/:id/read',
        auth: 'bearer',
      },
    ],
  },
  {
    name: 'Financial — Wallet sharing',
    item: [
      {
        name: 'Wallet sharing create',
        method: 'POST',
        path: '/api/v1/financial/wallet-sharing',
        auth: 'bearer',
        body: {},
      },
      {
        name: 'Wallet sharing accept',
        method: 'POST',
        path: '/api/v1/financial/wallet-sharing/:referenceId/accept',
        auth: 'bearer',
      },
      {
        name: 'Wallet sharing revoke',
        method: 'POST',
        path: '/api/v1/financial/wallet-sharing/:referenceId/revoke',
        auth: 'bearer',
      },
      {
        name: 'Wallet sharing shared-with-me',
        method: 'GET',
        path: '/api/v1/financial/wallet-sharing/shared-with-me',
        auth: 'bearer',
      },
    ],
  },
  {
    name: 'Financial — Webhooks (public)',
    item: [
      {
        name: 'Chapa callback GET',
        method: 'GET',
        path: '/api/v1/financial/webhooks/chapa/callback',
        auth: 'none',
        query: [{ key: 'trx_ref', value: '' }],
      },
      {
        name: 'Chapa webhook',
        method: 'POST',
        path: '/api/v1/financial/webhooks/chapa/webhook',
        auth: 'none',
        body: { trx_ref: '' },
      },
      {
        name: 'Chapa webhook root',
        method: 'POST',
        path: '/api/v1/financial/webhooks/chapa',
        auth: 'none',
        body: { trx_ref: '' },
      },
      {
        name: 'Chapa transfer approval',
        method: 'POST',
        path: '/api/v1/financial/webhooks/chapa/transfer-approval',
        auth: 'none',
        body: {},
      },
      {
        name: 'Chapa verify OTP',
        method: 'POST',
        path: '/api/v1/financial/webhooks/chapa/verify-otp',
        auth: 'none',
        body: { otp: '123456' },
      },
      {
        name: 'Stripe webhook',
        method: 'POST',
        path: '/api/v1/financial/webhooks/stripe',
        auth: 'none',
        body: {},
      },
    ],
  },
  {
    name: 'Financial — Webhooks (admin ops)',
    item: [
      {
        name: 'Admin webhook retries',
        method: 'POST',
        path: '/api/v1/admin/financial/webhooks/process-retries',
        auth: 'bearer',
      },
      {
        name: 'Admin webhook retry stats',
        method: 'GET',
        path: '/api/v1/admin/financial/webhooks/retry-stats',
        auth: 'bearer',
      },
    ],
  },
  {
    name: 'Documents — multipart (manual)',
    item: [
      {
        name: 'Upload document (multipart)',
        method: 'POST',
        path: '/api/v1/documents/upload',
        auth: 'bearer',
      },
      {
        name: 'Upload new version (multipart)',
        method: 'POST',
        path: '/api/v1/documents/:id/upload-version',
        auth: 'bearer',
      },
    ],
  },
];

function buildRequest(r) {
  const rawUrl = `{{baseUrl}}${r.path}`;
  const auth =
    r.auth === 'bearer'
      ? {
          type: 'bearer',
          bearer: [{ key: 'token', value: '{{accessToken}}', type: 'string' }],
        }
      : { type: 'noauth' };
  const request = {
    method: r.method,
    header: [],
    url: rawUrl,
    auth,
  };
  if (r.body && ['POST', 'PATCH', 'PUT', 'DELETE'].includes(r.method)) {
    request.header.push({
      key: 'Content-Type',
      value: 'application/json',
      type: 'text',
    });
    request.body = { mode: 'raw', raw: JSON.stringify(r.body, null, 2) };
  }
  if (r.query?.length) {
    const sep = rawUrl.includes('?') ? '&' : '?';
    request.url =
      rawUrl +
      sep +
      r.query
        .map(
          (q) => `${encodeURIComponent(q.key)}=${encodeURIComponent(q.value)}`,
        )
        .join('&');
  }
  return { name: r.name, request };
}

function flattenFolder(f) {
  return {
    name: f.name,
    item: f.item.map((x) => ('path' in x ? buildRequest(x) : flattenFolder(x))),
  };
}

const collection = {
  info: {
    name: 'TOP-DS-IMS API',
    description:
      'REST API for TOP-DS-IMS backend (global prefix /api/v1). Import and set baseUrl + accessToken.',
    schema:
      'https://schema.getpostman.com/json/collection/v2.1.0/collection.json',
  },
  variable: [
    { key: 'baseUrl', value: 'http://localhost:3000' },
    { key: 'accessToken', value: '' },
    { key: 'refreshToken', value: '' },
    { key: 'userId', value: '' },
  ],
  auth: {
    type: 'bearer',
    bearer: [{ key: 'token', value: '{{accessToken}}', type: 'string' }],
  },
  item: folders.map(flattenFolder),
};

fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, JSON.stringify(collection, null, 2), 'utf8');
console.log('Wrote', outPath);
