import { PrismaClient } from '../generated/client';

export async function seedFinancial(prisma: PrismaClient): Promise<void> {
  const currencies = [
    {
      code: 'ETB',
      name: 'Ethiopian Birr',
      symbol: 'Br',
      decimalPlaces: 2,
      isDefault: true,
    },
    {
      code: 'USD',
      name: 'US Dollar',
      symbol: '$',
      decimalPlaces: 2,
      isDefault: false,
    },
    {
      code: 'EUR',
      name: 'Euro',
      symbol: '€',
      decimalPlaces: 2,
      isDefault: false,
    },
  ];

  for (const c of currencies) {
    await prisma.currency.upsert({
      where: { code: c.code },
      update: {
        name: c.name,
        symbol: c.symbol,
        decimalPlaces: c.decimalPlaces,
        isActive: true,
        isDefault: c.isDefault,
      },
      create: {
        code: c.code,
        name: c.name,
        symbol: c.symbol,
        decimalPlaces: c.decimalPlaces,
        isActive: true,
        isDefault: c.isDefault,
      },
    });
  }
  console.log(`  ✔ ${currencies.length} currencies upserted.`);

  const fsCount = await prisma.financialSettings.count();
  if (fsCount === 0) {
    await prisma.financialSettings.create({
      data: {
        defaultProviderByCurrency: {
          ETB: 'chapa',
          USD: 'stripe',
          EUR: 'stripe',
        },
        minAmountsByCurrency: { ETB: '10', USD: '1', EUR: '1' },
      },
    });
    console.log('  ✔ FinancialSettings singleton created.');
  } else {
    console.log('  ↳ FinancialSettings already present, skipping.');
  }

  const providers = [
    {
      slug: 'chapa',
      displayName: 'Chapa',
      isActive: false,
      supportedCurrencies: ['ETB'],
      capabilities: {
        supportsCheckout: true,
        supportsPayout: true,
        supportsRefund: false,
      },
      config: { baseUrl: 'https://api.chapa.co/v1' },
      priority: 10,
    },
    {
      slug: 'stripe',
      displayName: 'Stripe',
      isActive: false,
      supportedCurrencies: ['USD', 'EUR'],
      capabilities: {
        supportsCheckout: true,
        supportsPayout: true,
        supportsRefund: true,
      },
      config: {},
      priority: 20,
    },
  ];

  for (const p of providers) {
    await prisma.paymentProviderConfig.upsert({
      where: { slug: p.slug },
      update: {
        displayName: p.displayName,
        supportedCurrencies: p.supportedCurrencies,
        capabilities: p.capabilities,
        config: p.config,
        priority: p.priority,
      },
      create: {
        slug: p.slug,
        displayName: p.displayName,
        isActive: p.isActive,
        supportedCurrencies: p.supportedCurrencies,
        capabilities: p.capabilities,
        config: p.config,
        priority: p.priority,
      },
    });
  }
  console.log(`  ✔ ${providers.length} payment provider configs upserted.`);
}
