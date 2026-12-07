import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import { PermissionModule } from '../permission/permission.module';
import { FeeCalculatorService } from './common/fee-calculator.service';
import { CurrencyController } from './currency/currency.controller';
import { CurrencyService } from './currency/currency.service';
import { FeeRuleController } from './fee-rule/fee-rule.controller';
import { FeeRuleService } from './fee-rule/fee-rule.service';
import { FinancialSettingsController } from './financial-settings/financial-settings.controller';
import { FinancialSettingsService } from './financial-settings/financial-settings.service';
import { ChapaBanksController } from './payment-provider/chapa/chapa-banks.controller';
import { ChapaService } from './payment-provider/chapa/chapa.service';
import { PaymentProviderConfigController } from './payment-provider/payment-provider-config.controller';
import { PaymentProviderConfigService } from './payment-provider/payment-provider-config.service';
import { StripePaymentService } from './payment-provider/stripe/stripe-payment.service';

@Module({
  imports: [PrismaModule, PermissionModule],
  controllers: [
    ChapaBanksController,
    CurrencyController,
    FeeRuleController,
    FinancialSettingsController,
    PaymentProviderConfigController,
  ],
  providers: [
    ChapaService,
    CurrencyService,
    FeeCalculatorService,
    FeeRuleService,
    FinancialSettingsService,
    PaymentProviderConfigService,
    StripePaymentService,
  ],
  exports: [
    ChapaService,
    CurrencyService,
    FeeCalculatorService,
    FeeRuleService,
    FinancialSettingsService,
    PaymentProviderConfigService,
    StripePaymentService,
  ],
})
export class FinancialCatalogModule {}
