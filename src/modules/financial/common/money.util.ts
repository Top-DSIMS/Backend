import { Prisma } from '../../../../prisma/generated/client';

export type Decimal = Prisma.Decimal;

export function money(value: string | number | Prisma.Decimal): Prisma.Decimal {
  return new Prisma.Decimal(value);
}

export function roundMoney(
  amount: Prisma.Decimal,
  decimalPlaces: number,
): Prisma.Decimal {
  return amount.toDecimalPlaces(decimalPlaces);
}
