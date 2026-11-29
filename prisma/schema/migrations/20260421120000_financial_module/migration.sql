-- Financial module: currencies, wallets, invoices, payments, fees, providers

-- CreateEnum
CREATE TYPE "WalletOwnerType" AS ENUM ('USER', 'PLATFORM');

-- CreateEnum
CREATE TYPE "WalletAccountStatus" AS ENUM ('ACTIVE', 'LOCKED', 'FROZEN', 'CLOSED');

-- CreateEnum
CREATE TYPE "WalletLedgerTransactionType" AS ENUM ('EARNING', 'WITHDRAWAL', 'PURCHASE', 'TOPUP', 'PAYOUT', 'ADJUSTMENT', 'TRANSFER_IN', 'TRANSFER_OUT', 'REFUND', 'FEE', 'VAT', 'REVERSAL', 'LOCK', 'UNLOCK');

-- CreateEnum
CREATE TYPE "WalletLedgerEntryStatus" AS ENUM ('PENDING', 'POSTED', 'REVERSED', 'FAILED');

-- CreateEnum
CREATE TYPE "FeeRuleType" AS ENUM ('PERCENTAGE', 'FIXED', 'TIERED', 'VAT');

-- CreateEnum
CREATE TYPE "FeeRuleAppliesTo" AS ENUM ('TRANSACTION', 'TOPUP', 'PAYOUT', 'PURCHASE', 'WITHDRAWAL', 'INVOICE_ITEM');

-- CreateEnum
CREATE TYPE "InvoiceStatus" AS ENUM ('DRAFT', 'OPEN', 'PAID', 'PARTIALLY_PAID', 'VOID', 'UNCOLLECTIBLE', 'REFUNDED');

-- CreateEnum
CREATE TYPE "ChargeItemType" AS ENUM ('PRODUCT', 'SERVICE', 'SUBSCRIPTION', 'FEE', 'TAX', 'DISCOUNT', 'ADJUSTMENT');

-- CreateEnum
CREATE TYPE "FinancialPaymentMethod" AS ENUM ('WALLET', 'CHAPA', 'STRIPE', 'FREE', 'MANUAL', 'BANK_TRANSFER', 'MOBILE_MONEY', 'CARD');

-- CreateEnum
CREATE TYPE "FinancialTransactionStatus" AS ENUM ('PENDING', 'PROCESSING', 'SUCCESS', 'FAILED', 'CANCELLED', 'REFUNDED', 'PARTIALLY_REFUNDED', 'REVERSED');

-- CreateEnum
CREATE TYPE "FinancialTransactionIntent" AS ENUM ('PAY_INVOICE', 'TOP_UP', 'PAYOUT', 'REFUND', 'ADJUSTMENT', 'TRANSFER');

-- CreateEnum
CREATE TYPE "RefundRecordStatus" AS ENUM ('PENDING', 'PROCESSING', 'COMPLETED', 'FAILED');

-- CreateEnum
CREATE TYPE "TopUpRequestStatus" AS ENUM ('PENDING', 'PROCESSING', 'COMPLETED', 'FAILED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "TopUpPaymentMethod" AS ENUM ('CHAPA', 'STRIPE', 'BANK_TRANSFER', 'MOBILE_MONEY', 'CARD');

-- CreateEnum
CREATE TYPE "PayoutRequestStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'PROCESSING', 'COMPLETED', 'FAILED');

-- CreateEnum
CREATE TYPE "PayoutBankAccountStatus" AS ENUM ('ACTIVE', 'INACTIVE', 'VERIFIED', 'PENDING_VERIFICATION');

-- CreateEnum
CREATE TYPE "WebhookEventStatus" AS ENUM ('PENDING', 'PROCESSING', 'SUCCESS', 'FAILED');

-- CreateEnum
CREATE TYPE "WalletRequestType" AS ENUM ('TOPUP', 'PAYOUT', 'EXPORT', 'SHARE', 'OTHER');

-- CreateEnum
CREATE TYPE "WalletRequestHistoryStatus" AS ENUM ('PENDING', 'SUCCESS', 'FAILED', 'RATE_LIMITED');

-- CreateEnum
CREATE TYPE "WalletSharingPermission" AS ENUM ('VIEW', 'VIEW_AND_EXPORT', 'FULL');

-- CreateEnum
CREATE TYPE "WalletSharingStatus" AS ENUM ('PENDING', 'ACTIVE', 'REVOKED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "WalletSharingType" AS ENUM ('PERSONAL', 'BUSINESS');

-- CreateEnum
CREATE TYPE "WalletNotificationType" AS ENUM ('TRANSACTION', 'PAYOUT', 'TOPUP', 'SECURITY', 'SYSTEM');

-- CreateEnum
CREATE TYPE "WalletNotificationPriority" AS ENUM ('LOW', 'NORMAL', 'HIGH', 'URGENT');

-- CreateEnum
CREATE TYPE "WalletNotificationStatus" AS ENUM ('UNREAD', 'READ', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "TransactionReceiptStatus" AS ENUM ('PENDING', 'GENERATED', 'SENT', 'FAILED');

-- CreateEnum
CREATE TYPE "TransactionReceiptFormat" AS ENUM ('PDF', 'HTML', 'JSON');

-- CreateTable
CREATE TABLE "currency" (
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "symbol" TEXT NOT NULL,
    "decimalPlaces" INTEGER NOT NULL DEFAULT 2,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "currency_pkey" PRIMARY KEY ("code")
);

-- CreateTable
CREATE TABLE "exchange_rate" (
    "id" TEXT NOT NULL,
    "fromCode" TEXT NOT NULL,
    "toCode" TEXT NOT NULL,
    "rate" DECIMAL(20,8) NOT NULL,
    "source" TEXT NOT NULL DEFAULT 'manual',
    "validFrom" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "validUntil" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "exchange_rate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "financial_settings" (
    "id" TEXT NOT NULL,
    "walletEnabled" BOOLEAN NOT NULL DEFAULT true,
    "topUpEnabled" BOOLEAN NOT NULL DEFAULT true,
    "payoutEnabled" BOOLEAN NOT NULL DEFAULT true,
    "invoiceNumberPrefix" TEXT NOT NULL DEFAULT 'INV',
    "invoiceDefaultDueDays" INTEGER NOT NULL DEFAULT 14,
    "payoutRequiresApproval" BOOLEAN NOT NULL DEFAULT true,
    "minAmountsByCurrency" JSONB,
    "maxAmountsByCurrency" JSONB,
    "defaultProviderByCurrency" JSONB,
    "walletAllowNegativeBalance" BOOLEAN NOT NULL DEFAULT false,
    "requireBankAccountVerification" BOOLEAN NOT NULL DEFAULT true,
    "maxPendingPayouts" INTEGER NOT NULL DEFAULT 3,
    "payoutCooldownHours" INTEGER NOT NULL DEFAULT 24,
    "taxInclusive" BOOLEAN NOT NULL DEFAULT false,
    "webhookMaxRetries" INTEGER NOT NULL DEFAULT 5,
    "rateLimitWindowMinutes" INTEGER NOT NULL DEFAULT 60,
    "rateLimitMaxRequestsPerType" INTEGER NOT NULL DEFAULT 10,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "financial_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payment_provider_config" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "displayName" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT false,
    "supportedCurrencies" TEXT[],
    "capabilities" JSONB,
    "credentials" JSONB,
    "config" JSONB,
    "priority" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "payment_provider_config_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fee_rule" (
    "id" TEXT NOT NULL,
    "referenceId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "feeType" "FeeRuleType" NOT NULL,
    "appliesTo" "FeeRuleAppliesTo" NOT NULL,
    "entityType" TEXT,
    "currencyCode" TEXT,
    "percentage" DECIMAL(10,6),
    "fixedAmount" DECIMAL(20,4),
    "tiers" JSONB,
    "stackable" BOOLEAN NOT NULL DEFAULT true,
    "priority" INTEGER NOT NULL DEFAULT 0,
    "effectiveFrom" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "effectiveUntil" TIMESTAMP(3),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fee_rule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "invoice" (
    "id" TEXT NOT NULL,
    "referenceId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "currencyCode" TEXT NOT NULL,
    "status" "InvoiceStatus" NOT NULL DEFAULT 'DRAFT',
    "subtotal" DECIMAL(20,4) NOT NULL DEFAULT 0,
    "taxTotal" DECIMAL(20,4) NOT NULL DEFAULT 0,
    "feeTotal" DECIMAL(20,4) NOT NULL DEFAULT 0,
    "discountTotal" DECIMAL(20,4) NOT NULL DEFAULT 0,
    "total" DECIMAL(20,4) NOT NULL DEFAULT 0,
    "amountPaid" DECIMAL(20,4) NOT NULL DEFAULT 0,
    "amountDue" DECIMAL(20,4) NOT NULL DEFAULT 0,
    "amountRefunded" DECIMAL(20,4) NOT NULL DEFAULT 0,
    "dueAt" TIMESTAMP(3),
    "issuedAt" TIMESTAMP(3),
    "paidAt" TIMESTAMP(3),
    "voidedAt" TIMESTAMP(3),
    "relatedEntityType" TEXT,
    "relatedEntityId" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "invoice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "charge_item" (
    "id" TEXT NOT NULL,
    "referenceId" TEXT NOT NULL,
    "invoiceId" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "quantity" DECIMAL(20,6) NOT NULL DEFAULT 1,
    "unitAmount" DECIMAL(20,4) NOT NULL,
    "amount" DECIMAL(20,4) NOT NULL,
    "taxAmount" DECIMAL(20,4) NOT NULL DEFAULT 0,
    "feeAmount" DECIMAL(20,4) NOT NULL DEFAULT 0,
    "type" "ChargeItemType" NOT NULL DEFAULT 'PRODUCT',
    "appliedFeeRuleId" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "charge_item_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "financial_transaction" (
    "id" TEXT NOT NULL,
    "referenceId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "invoiceId" TEXT,
    "currencyCode" TEXT NOT NULL,
    "amount" DECIMAL(20,4) NOT NULL,
    "feeAmount" DECIMAL(20,4) NOT NULL DEFAULT 0,
    "netAmount" DECIMAL(20,4) NOT NULL DEFAULT 0,
    "paymentMethod" "FinancialPaymentMethod" NOT NULL,
    "providerSlug" TEXT,
    "externalRef" TEXT,
    "status" "FinancialTransactionStatus" NOT NULL DEFAULT 'PENDING',
    "intent" "FinancialTransactionIntent" NOT NULL,
    "parentTransactionId" TEXT,
    "idempotencyKey" TEXT NOT NULL,
    "callbackUrl" TEXT,
    "returnUrl" TEXT,
    "paidAt" TIMESTAMP(3),
    "failedAt" TIMESTAMP(3),
    "failureReason" TEXT,
    "settlementEntityType" TEXT,
    "settlementEntityId" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "financial_transaction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "refund_record" (
    "id" TEXT NOT NULL,
    "referenceId" TEXT NOT NULL,
    "transactionId" TEXT NOT NULL,
    "amount" DECIMAL(20,4) NOT NULL,
    "currencyCode" TEXT NOT NULL,
    "status" "RefundRecordStatus" NOT NULL DEFAULT 'PENDING',
    "reason" TEXT,
    "externalRef" TEXT,
    "processedAt" TIMESTAMP(3),
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "refund_record_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "wallet" (
    "id" TEXT NOT NULL,
    "referenceId" TEXT NOT NULL,
    "ownerType" "WalletOwnerType" NOT NULL,
    "ownerId" TEXT,
    "status" "WalletAccountStatus" NOT NULL DEFAULT 'ACTIVE',
    "isLocked" BOOLEAN NOT NULL DEFAULT false,
    "lockReason" TEXT,
    "lockedAt" TIMESTAMP(3),
    "lockedByUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "wallet_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "wallet_balance" (
    "id" TEXT NOT NULL,
    "walletId" TEXT NOT NULL,
    "currencyCode" TEXT NOT NULL,
    "available" DECIMAL(20,4) NOT NULL DEFAULT 0,
    "locked" DECIMAL(20,4) NOT NULL DEFAULT 0,
    "totalEarned" DECIMAL(20,4) NOT NULL DEFAULT 0,
    "totalWithdrawn" DECIMAL(20,4) NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "wallet_balance_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "wallet_ledger_entry" (
    "id" TEXT NOT NULL,
    "referenceId" TEXT NOT NULL,
    "walletId" TEXT NOT NULL,
    "currencyCode" TEXT NOT NULL,
    "type" "WalletLedgerTransactionType" NOT NULL,
    "sourceType" TEXT NOT NULL,
    "amount" DECIMAL(20,4) NOT NULL,
    "availableBefore" DECIMAL(20,4) NOT NULL DEFAULT 0,
    "availableAfter" DECIMAL(20,4) NOT NULL DEFAULT 0,
    "lockedBefore" DECIMAL(20,4) NOT NULL DEFAULT 0,
    "lockedAfter" DECIMAL(20,4) NOT NULL DEFAULT 0,
    "status" "WalletLedgerEntryStatus" NOT NULL DEFAULT 'POSTED',
    "isLocked" BOOLEAN NOT NULL DEFAULT false,
    "description" TEXT,
    "relatedEntityType" TEXT,
    "relatedEntityId" TEXT,
    "externalTransactionId" TEXT,
    "parentLedgerEntryId" TEXT,
    "paymentTransactionId" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "wallet_ledger_entry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "wallet_earnings" (
    "id" TEXT NOT NULL,
    "walletId" TEXT NOT NULL,
    "currencyCode" TEXT NOT NULL,
    "sourceType" TEXT NOT NULL,
    "totalEarned" DECIMAL(20,4) NOT NULL DEFAULT 0,
    "available" DECIMAL(20,4) NOT NULL DEFAULT 0,
    "pending" DECIMAL(20,4) NOT NULL DEFAULT 0,
    "lastEarningAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "wallet_earnings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "wallet_top_up_request" (
    "id" TEXT NOT NULL,
    "referenceId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "walletId" TEXT NOT NULL,
    "amount" DECIMAL(20,4) NOT NULL,
    "currencyCode" TEXT NOT NULL,
    "status" "TopUpRequestStatus" NOT NULL DEFAULT 'PENDING',
    "paymentMethod" "TopUpPaymentMethod" NOT NULL,
    "providerSlug" TEXT,
    "externalTransactionId" TEXT,
    "paymentUrl" TEXT,
    "failureReason" TEXT,
    "completedAt" TIMESTAMP(3),
    "failedAt" TIMESTAMP(3),
    "notes" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "wallet_top_up_request_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "wallet_payout_request" (
    "id" TEXT NOT NULL,
    "referenceId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "walletId" TEXT NOT NULL,
    "requestedAmount" DECIMAL(20,4) NOT NULL,
    "currencyCode" TEXT NOT NULL,
    "status" "PayoutRequestStatus" NOT NULL DEFAULT 'PENDING',
    "providerSlug" TEXT,
    "bankCode" TEXT,
    "accountNumber" TEXT,
    "accountName" TEXT,
    "payoutBankAccountReferenceId" TEXT,
    "providerTransferRef" TEXT,
    "providerBatchId" TEXT,
    "reason" TEXT,
    "adminNotes" TEXT,
    "processedAt" TIMESTAMP(3),
    "processedByUserId" TEXT,
    "failureReason" TEXT,
    "failedAt" TIMESTAMP(3),
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "wallet_payout_request_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payout_bank_account" (
    "id" TEXT NOT NULL,
    "referenceId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "walletId" TEXT,
    "providerBankCode" TEXT,
    "accountNumber" TEXT NOT NULL,
    "accountHolderName" TEXT NOT NULL,
    "bankName" TEXT,
    "status" "PayoutBankAccountStatus" NOT NULL DEFAULT 'PENDING_VERIFICATION',
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "verificationNotes" TEXT,
    "verifiedAt" TIMESTAMP(3),
    "verifiedByUserId" TEXT,
    "lastUsedAt" TIMESTAMP(3),
    "usageCount" INTEGER NOT NULL DEFAULT 0,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "payout_bank_account_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "webhook_event" (
    "id" TEXT NOT NULL,
    "providerSlug" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "externalEventId" TEXT NOT NULL,
    "signatureValid" BOOLEAN NOT NULL DEFAULT false,
    "payload" JSONB NOT NULL,
    "status" "WebhookEventStatus" NOT NULL DEFAULT 'PENDING',
    "retryCount" INTEGER NOT NULL DEFAULT 0,
    "nextRetryAt" TIMESTAMP(3),
    "lastError" TEXT,
    "processedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "webhook_event_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "wallet_request_history" (
    "id" TEXT NOT NULL,
    "referenceId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "walletId" TEXT,
    "requestType" "WalletRequestType" NOT NULL,
    "status" "WalletRequestHistoryStatus" NOT NULL DEFAULT 'PENDING',
    "amount" DECIMAL(20,4),
    "requestReferenceId" TEXT,
    "externalTransactionId" TEXT,
    "description" TEXT,
    "metadata" JSONB,
    "failureReason" TEXT,
    "rateLimitedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "wallet_request_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "wallet_sharing" (
    "id" TEXT NOT NULL,
    "referenceId" TEXT NOT NULL,
    "walletId" TEXT NOT NULL,
    "ownerUserId" TEXT NOT NULL,
    "sharedWithUserId" TEXT NOT NULL,
    "permission" "WalletSharingPermission" NOT NULL,
    "status" "WalletSharingStatus" NOT NULL DEFAULT 'PENDING',
    "type" "WalletSharingType" NOT NULL DEFAULT 'PERSONAL',
    "message" TEXT,
    "restrictions" JSONB,
    "requiresApproval" BOOLEAN NOT NULL DEFAULT false,
    "sendNotifications" BOOLEAN NOT NULL DEFAULT true,
    "activityLog" JSONB,
    "acceptedAt" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),
    "expiresAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "wallet_sharing_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "wallet_notification" (
    "id" TEXT NOT NULL,
    "referenceId" TEXT NOT NULL,
    "walletId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" "WalletNotificationType" NOT NULL,
    "priority" "WalletNotificationPriority" NOT NULL DEFAULT 'NORMAL',
    "status" "WalletNotificationStatus" NOT NULL DEFAULT 'UNREAD',
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "metadata" JSONB,
    "readAt" TIMESTAMP(3),
    "archivedAt" TIMESTAMP(3),
    "emailSent" BOOLEAN NOT NULL DEFAULT false,
    "smsSent" BOOLEAN NOT NULL DEFAULT false,
    "pushSent" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "wallet_notification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "transaction_receipt" (
    "id" TEXT NOT NULL,
    "referenceId" TEXT NOT NULL,
    "walletId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "ledgerEntryId" TEXT NOT NULL,
    "status" "TransactionReceiptStatus" NOT NULL DEFAULT 'PENDING',
    "format" "TransactionReceiptFormat" NOT NULL DEFAULT 'PDF',
    "fileName" TEXT,
    "fileUrl" TEXT,
    "receiptData" JSONB NOT NULL,
    "generatedAt" TIMESTAMP(3),
    "sentAt" TIMESTAMP(3),
    "retryCount" INTEGER NOT NULL DEFAULT 0,
    "lastError" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "transaction_receipt_pkey" PRIMARY KEY ("id")
);

-- Unique indexes
CREATE UNIQUE INDEX "exchange_rate_fromCode_toCode_validFrom_key" ON "exchange_rate"("fromCode", "toCode", "validFrom");
CREATE UNIQUE INDEX "payment_provider_config_slug_key" ON "payment_provider_config"("slug");
CREATE UNIQUE INDEX "fee_rule_referenceId_key" ON "fee_rule"("referenceId");
CREATE UNIQUE INDEX "fee_rule_slug_key" ON "fee_rule"("slug");
CREATE UNIQUE INDEX "invoice_referenceId_key" ON "invoice"("referenceId");
CREATE UNIQUE INDEX "charge_item_referenceId_key" ON "charge_item"("referenceId");
CREATE UNIQUE INDEX "financial_transaction_referenceId_key" ON "financial_transaction"("referenceId");
CREATE UNIQUE INDEX "financial_transaction_idempotencyKey_key" ON "financial_transaction"("idempotencyKey");
CREATE UNIQUE INDEX "refund_record_referenceId_key" ON "refund_record"("referenceId");
CREATE UNIQUE INDEX "wallet_referenceId_key" ON "wallet"("referenceId");
CREATE UNIQUE INDEX "wallet_ownerType_ownerId_key" ON "wallet"("ownerType", "ownerId");
CREATE UNIQUE INDEX "wallet_balance_walletId_currencyCode_key" ON "wallet_balance"("walletId", "currencyCode");
CREATE UNIQUE INDEX "wallet_ledger_entry_referenceId_key" ON "wallet_ledger_entry"("referenceId");
CREATE UNIQUE INDEX "wallet_earnings_walletId_currencyCode_sourceType_key" ON "wallet_earnings"("walletId", "currencyCode", "sourceType");
CREATE UNIQUE INDEX "wallet_top_up_request_referenceId_key" ON "wallet_top_up_request"("referenceId");
CREATE UNIQUE INDEX "wallet_payout_request_referenceId_key" ON "wallet_payout_request"("referenceId");
CREATE UNIQUE INDEX "payout_bank_account_referenceId_key" ON "payout_bank_account"("referenceId");
CREATE UNIQUE INDEX "webhook_event_providerSlug_externalEventId_key" ON "webhook_event"("providerSlug", "externalEventId");
CREATE UNIQUE INDEX "wallet_request_history_referenceId_key" ON "wallet_request_history"("referenceId");
CREATE UNIQUE INDEX "wallet_sharing_referenceId_key" ON "wallet_sharing"("referenceId");
CREATE UNIQUE INDEX "wallet_notification_referenceId_key" ON "wallet_notification"("referenceId");
CREATE UNIQUE INDEX "transaction_receipt_referenceId_key" ON "transaction_receipt"("referenceId");
CREATE UNIQUE INDEX "transaction_receipt_ledgerEntryId_key" ON "transaction_receipt"("ledgerEntryId");

-- Foreign keys
ALTER TABLE "exchange_rate" ADD CONSTRAINT "exchange_rate_fromCode_fkey" FOREIGN KEY ("fromCode") REFERENCES "currency"("code") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "exchange_rate" ADD CONSTRAINT "exchange_rate_toCode_fkey" FOREIGN KEY ("toCode") REFERENCES "currency"("code") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "invoice" ADD CONSTRAINT "invoice_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "invoice" ADD CONSTRAINT "invoice_currencyCode_fkey" FOREIGN KEY ("currencyCode") REFERENCES "currency"("code") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "charge_item" ADD CONSTRAINT "charge_item_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "invoice"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "charge_item" ADD CONSTRAINT "charge_item_appliedFeeRuleId_fkey" FOREIGN KEY ("appliedFeeRuleId") REFERENCES "fee_rule"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "financial_transaction" ADD CONSTRAINT "financial_transaction_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "financial_transaction" ADD CONSTRAINT "financial_transaction_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "invoice"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "financial_transaction" ADD CONSTRAINT "financial_transaction_currencyCode_fkey" FOREIGN KEY ("currencyCode") REFERENCES "currency"("code") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "financial_transaction" ADD CONSTRAINT "financial_transaction_parentTransactionId_fkey" FOREIGN KEY ("parentTransactionId") REFERENCES "financial_transaction"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "refund_record" ADD CONSTRAINT "refund_record_transactionId_fkey" FOREIGN KEY ("transactionId") REFERENCES "financial_transaction"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "refund_record" ADD CONSTRAINT "refund_record_currencyCode_fkey" FOREIGN KEY ("currencyCode") REFERENCES "currency"("code") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "wallet" ADD CONSTRAINT "wallet_lockedByUserId_fkey" FOREIGN KEY ("lockedByUserId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "wallet_balance" ADD CONSTRAINT "wallet_balance_walletId_fkey" FOREIGN KEY ("walletId") REFERENCES "wallet"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "wallet_balance" ADD CONSTRAINT "wallet_balance_currencyCode_fkey" FOREIGN KEY ("currencyCode") REFERENCES "currency"("code") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "wallet_ledger_entry" ADD CONSTRAINT "wallet_ledger_entry_walletId_fkey" FOREIGN KEY ("walletId") REFERENCES "wallet"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "wallet_ledger_entry" ADD CONSTRAINT "wallet_ledger_entry_currencyCode_fkey" FOREIGN KEY ("currencyCode") REFERENCES "currency"("code") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "wallet_ledger_entry" ADD CONSTRAINT "wallet_ledger_entry_parentLedgerEntryId_fkey" FOREIGN KEY ("parentLedgerEntryId") REFERENCES "wallet_ledger_entry"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "wallet_ledger_entry" ADD CONSTRAINT "wallet_ledger_entry_paymentTransactionId_fkey" FOREIGN KEY ("paymentTransactionId") REFERENCES "financial_transaction"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "wallet_earnings" ADD CONSTRAINT "wallet_earnings_walletId_fkey" FOREIGN KEY ("walletId") REFERENCES "wallet"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "wallet_earnings" ADD CONSTRAINT "wallet_earnings_currencyCode_fkey" FOREIGN KEY ("currencyCode") REFERENCES "currency"("code") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "wallet_top_up_request" ADD CONSTRAINT "wallet_top_up_request_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "wallet_top_up_request" ADD CONSTRAINT "wallet_top_up_request_walletId_fkey" FOREIGN KEY ("walletId") REFERENCES "wallet"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "wallet_top_up_request" ADD CONSTRAINT "wallet_top_up_request_currencyCode_fkey" FOREIGN KEY ("currencyCode") REFERENCES "currency"("code") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "wallet_payout_request" ADD CONSTRAINT "wallet_payout_request_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "wallet_payout_request" ADD CONSTRAINT "wallet_payout_request_walletId_fkey" FOREIGN KEY ("walletId") REFERENCES "wallet"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "wallet_payout_request" ADD CONSTRAINT "wallet_payout_request_currencyCode_fkey" FOREIGN KEY ("currencyCode") REFERENCES "currency"("code") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "wallet_payout_request" ADD CONSTRAINT "wallet_payout_request_processedByUserId_fkey" FOREIGN KEY ("processedByUserId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "payout_bank_account" ADD CONSTRAINT "payout_bank_account_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "payout_bank_account" ADD CONSTRAINT "payout_bank_account_walletId_fkey" FOREIGN KEY ("walletId") REFERENCES "wallet"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "payout_bank_account" ADD CONSTRAINT "payout_bank_account_verifiedByUserId_fkey" FOREIGN KEY ("verifiedByUserId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "wallet_request_history" ADD CONSTRAINT "wallet_request_history_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "wallet_request_history" ADD CONSTRAINT "wallet_request_history_walletId_fkey" FOREIGN KEY ("walletId") REFERENCES "wallet"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "wallet_sharing" ADD CONSTRAINT "wallet_sharing_walletId_fkey" FOREIGN KEY ("walletId") REFERENCES "wallet"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "wallet_sharing" ADD CONSTRAINT "wallet_sharing_ownerUserId_fkey" FOREIGN KEY ("ownerUserId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "wallet_sharing" ADD CONSTRAINT "wallet_sharing_sharedWithUserId_fkey" FOREIGN KEY ("sharedWithUserId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "wallet_notification" ADD CONSTRAINT "wallet_notification_walletId_fkey" FOREIGN KEY ("walletId") REFERENCES "wallet"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "wallet_notification" ADD CONSTRAINT "wallet_notification_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "transaction_receipt" ADD CONSTRAINT "transaction_receipt_walletId_fkey" FOREIGN KEY ("walletId") REFERENCES "wallet"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "transaction_receipt" ADD CONSTRAINT "transaction_receipt_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "transaction_receipt" ADD CONSTRAINT "transaction_receipt_ledgerEntryId_fkey" FOREIGN KEY ("ledgerEntryId") REFERENCES "wallet_ledger_entry"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Indexes
CREATE INDEX "exchange_rate_fromCode_toCode_idx" ON "exchange_rate"("fromCode", "toCode");
CREATE INDEX "invoice_userId_status_idx" ON "invoice"("userId", "status");
CREATE INDEX "invoice_relatedEntityType_relatedEntityId_idx" ON "invoice"("relatedEntityType", "relatedEntityId");
CREATE INDEX "charge_item_invoiceId_idx" ON "charge_item"("invoiceId");
CREATE INDEX "financial_transaction_userId_status_idx" ON "financial_transaction"("userId", "status");
CREATE INDEX "financial_transaction_invoiceId_idx" ON "financial_transaction"("invoiceId");
CREATE INDEX "financial_transaction_externalRef_providerSlug_idx" ON "financial_transaction"("externalRef", "providerSlug");
CREATE INDEX "financial_transaction_settlementEntityType_settlementEntityId_idx" ON "financial_transaction"("settlementEntityType", "settlementEntityId");
CREATE INDEX "refund_record_transactionId_idx" ON "refund_record"("transactionId");
CREATE INDEX "wallet_ownerType_idx" ON "wallet"("ownerType");
CREATE INDEX "wallet_ledger_entry_walletId_createdAt_idx" ON "wallet_ledger_entry"("walletId", "createdAt");
CREATE INDEX "wallet_ledger_entry_paymentTransactionId_idx" ON "wallet_ledger_entry"("paymentTransactionId");
CREATE INDEX "wallet_top_up_request_userId_status_idx" ON "wallet_top_up_request"("userId", "status");
CREATE INDEX "wallet_payout_request_userId_status_idx" ON "wallet_payout_request"("userId", "status");
CREATE INDEX "payout_bank_account_userId_idx" ON "payout_bank_account"("userId");
CREATE INDEX "webhook_event_status_nextRetryAt_idx" ON "webhook_event"("status", "nextRetryAt");
CREATE INDEX "wallet_request_history_userId_requestType_createdAt_idx" ON "wallet_request_history"("userId", "requestType", "createdAt");
CREATE INDEX "wallet_sharing_walletId_idx" ON "wallet_sharing"("walletId");
CREATE INDEX "wallet_sharing_sharedWithUserId_status_idx" ON "wallet_sharing"("sharedWithUserId", "status");
CREATE INDEX "wallet_notification_walletId_status_idx" ON "wallet_notification"("walletId", "status");
CREATE INDEX "wallet_notification_userId_idx" ON "wallet_notification"("userId");
CREATE INDEX "transaction_receipt_userId_idx" ON "transaction_receipt"("userId");
CREATE INDEX "fee_rule_appliesTo_isActive_priority_idx" ON "fee_rule"("appliesTo", "isActive", "priority");
