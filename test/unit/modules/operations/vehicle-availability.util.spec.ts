import { stateAfterCancelledWorkOrder } from '@/modules/operations/vehicle-availability.util';

describe('stateAfterCancelledWorkOrder', () => {
  const future = new Date(Date.now() + 86_400_000);
  const past = new Date(Date.now() - 86_400_000);

  const state = (o: {
    vehicle?: object;
    accident?: object;
    orders?: Array<object | null>;
    before?: object;
  }) => {
    const orders = jest.fn().mockResolvedValue(null);
    (o.orders ?? []).forEach((v) => orders.mockResolvedValueOnce(v));
    const db = {
      vehicle: {
        findUniqueOrThrow: jest.fn().mockResolvedValue({
          status: 'OUT_OF_SERVICE',
          statusSubstate: 'IN_WORKSHOP',
          nextServiceDueDate: future,
          insuranceExpiry: future,
          registrationExpiry: future,
          ...o.vehicle,
        }),
      },
      accidentReport: {
        findFirst: jest.fn().mockResolvedValue(o.accident ?? null),
      },
      workOrder: { findFirst: orders },
      vehicleStatusHistory: {
        findFirst: jest.fn().mockResolvedValue(o.before ?? null),
      },
    };
    return stateAfterCancelledWorkOrder(db as never, 'v1', 'w1');
  };

  it('returns the vehicle to service when nothing else holds it', async () => {
    expect(await state({})).toEqual({
      status: 'ACTIVE',
      statusSubstate: 'AVAILABLE',
    });
  });

  it.each([
    ['an open accident', { accident: { id: 'a' } }, 'ACCIDENT_HOLD'],
    ['another open order', { orders: [{ id: 'w2' }] }, 'IN_WORKSHOP'],
    [
      'a pending inspection',
      { orders: [null, { id: 'w3' }] },
      'NEEDS_INSPECTION',
    ],
  ])('keeps it out of service for %s', async (_name, input, substate) => {
    expect(await state(input)).toEqual({
      status: 'OUT_OF_SERVICE',
      statusSubstate: substate,
    });
  });

  it.each([
    ['expired papers', { insuranceExpiry: past }, 'DOCS_EXPIRED'],
    ['overdue service', { nextServiceDueDate: past }, 'SERVICE_OVERDUE'],
  ])('does not hide %s', async (_name, vehicle, substate) => {
    expect((await state({ vehicle })).statusSubstate).toBe(substate);
  });

  it('never revives a retired vehicle', async () => {
    const retired = { status: 'RETIRED', statusSubstate: 'AVAILABLE' };
    expect(await state({ vehicle: retired })).toMatchObject(retired);
  });
});
