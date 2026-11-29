import { DocumentBuilder } from '@nestjs/swagger';
import { Env } from '../utils/env';

export function buildSwaggerConfig() {
  const builder = new DocumentBuilder()
    .setTitle(`${Env.appName} API`)
    .setDescription(`${Env.appName} REST API.`)
    .setVersion('1.0')
    .addBearerAuth(
      { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
      'access-token',
    );

  const tags = [
    ['Health', 'Liveness and dependency checks'],
    ['Auth', 'Registration, login, logout, session'],
    ['Me', 'Authenticated user profile'],
    [
      'Users',
      'User profile, preferences, address, security, and admin listing',
    ],
    ['Admins', 'Admin APIs (elevated roles / permissions)'],
    ['Groups', 'Named groups and membership (admin)'],
    ['Documents', 'File upload, versioning, sharing, and folder management'],
    ['Storage', 'Storage configuration and diagnostics'],
    ['Approvals', 'Approval requests'],
    ['Approval Workflows', 'Multi-stage workflow definitions'],
    ['Announcements', 'Global announcements and read tracking'],
    ['Notifications', 'In-app notifications and bulk dispatch'],
    ['Permissions', 'Policies, authority bundles, custom roles, assignments'],
    ['Audit Logs', 'Audit log reads'],
    ['System Settings', 'Singleton application settings'],
    ['Financial — Currency', 'Currencies and exchange rates'],
    ['Financial — Fee rules', 'Fee rule configuration'],
    ['Financial — Settings', 'Financial system settings'],
    ['Financial — Transactions', 'Checkout sessions and user transactions'],
    ['Financial — Invoices', 'User invoices and charge lines'],
    ['Financial — Providers', 'Payment provider configuration'],
    ['Financial — Chapa', 'Chapa bank list'],
    ['Financial — Payouts', 'User payout requests'],
    ['Financial — Platform wallet', 'Platform wallet balances'],
    ['Financial — Wallet (self)', 'Current user wallet and ledger'],
    ['Financial — Webhooks (public)', 'Provider webhooks and callbacks'],
  ] as const;

  tags.forEach(([name, desc]) => builder.addTag(name, desc));
  return builder.build();
}
