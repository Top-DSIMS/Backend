import {
  AccidentReportStatus,
  AccidentSeverity,
  Prisma,
  VehicleStatus,
  VehicleSubstatus,
  WorkOrderStatus,
} from '../../../prisma/generated/client';

/** Work orders that keep the vehicle in the workshop. */
export const OPEN_WORK_ORDER_STATUSES: WorkOrderStatus[] = [
  WorkOrderStatus.OPENED,
  WorkOrderStatus.DIAGNOSED,
  WorkOrderStatus.APPROVED,
  WorkOrderStatus.IN_PROGRESS,
];

/** Accident reports whose investigation is not resolved. */
export const OPEN_ACCIDENT_STATUSES: AccidentReportStatus[] = [
  AccidentReportStatus.SUBMITTED,
  AccidentReportStatus.UNDER_REVIEW,
  AccidentReportStatus.CONFIRMED,
];

/** Severities that put the vehicle on hold when reported. */
const HOLDING_SEVERITIES: AccidentSeverity[] = [
  AccidentSeverity.LEVEL_2,
  AccidentSeverity.LEVEL_3,
];

export interface VehicleState {
  status: VehicleStatus;
  statusSubstate: VehicleSubstatus;
}

type Db = Pick<
  Prisma.TransactionClient,
  'workOrder' | 'accidentReport' | 'vehicle' | 'vehicleStatusHistory'
>;

/**
 * What still keeps the vehicle out of service, strongest first, or null.
 * `except` names the work order / accident that is being closed right now.
 */
export async function findVehicleBlocker(
  db: Db,
  vehicleId: string,
  except: { workOrderId?: string; accidentId?: string } = {},
): Promise<VehicleSubstatus | null> {
  const otherWorkOrder = except.workOrderId
    ? { id: { not: except.workOrderId } }
    : {};

  const accident = await db.accidentReport.findFirst({
    where: {
      vehicleId,
      ...(except.accidentId ? { id: { not: except.accidentId } } : {}),
      status: { in: OPEN_ACCIDENT_STATUSES },
      severity: { in: HOLDING_SEVERITIES },
      inspectedAt: null,
    },
    select: { id: true },
  });
  if (accident) return VehicleSubstatus.ACCIDENT_HOLD;

  const openOrder = await db.workOrder.findFirst({
    where: {
      vehicleId,
      ...otherWorkOrder,
      status: { in: OPEN_WORK_ORDER_STATUSES },
    },
    select: { id: true },
  });
  if (openOrder) return VehicleSubstatus.IN_WORKSHOP;

  const awaitingInspection = await db.workOrder.findFirst({
    where: {
      vehicleId,
      ...otherWorkOrder,
      status: WorkOrderStatus.COMPLETED,
    },
    select: { id: true },
  });
  return awaitingInspection ? VehicleSubstatus.NEEDS_INSPECTION : null;
}

/** Writes the state and its history row; does nothing when it is unchanged. */
export async function applyVehicleState(
  db: Db,
  vehicleId: string,
  next: VehicleState,
  reason: string,
  actorUserId?: string,
): Promise<void> {
  const current = await db.vehicle.findUniqueOrThrow({
    where: { id: vehicleId },
    select: { status: true, statusSubstate: true },
  });
  if (
    current.status === next.status &&
    current.statusSubstate === next.statusSubstate
  ) {
    return;
  }
  await db.vehicle.update({
    where: { id: vehicleId },
    data: { status: next.status, statusSubstate: next.statusSubstate },
  });
  await db.vehicleStatusHistory.create({
    data: {
      vehicleId,
      fromStatus: current.status,
      toStatus: next.status,
      fromSubstate: current.statusSubstate,
      toSubstate: next.statusSubstate,
      reason,
      actorUserId,
      isSystem: !actorUserId,
    },
  });
}

/**
 * State after a work order is cancelled. The service was not carried out, so
 * the vehicle returns to what it was before it entered the workshop rather than
 * straight to AVAILABLE, and overdue service or expired papers still count.
 */
export async function stateAfterCancelledWorkOrder(
  db: Db,
  vehicleId: string,
  workOrderId: string,
): Promise<VehicleState> {
  const vehicle = await db.vehicle.findUniqueOrThrow({
    where: { id: vehicleId },
    select: {
      status: true,
      statusSubstate: true,
      nextServiceDueDate: true,
      insuranceExpiry: true,
      registrationExpiry: true,
    },
  });
  if (vehicle.status === VehicleStatus.RETIRED) return vehicle;

  const blocker = await findVehicleBlocker(db, vehicleId, { workOrderId });
  if (blocker) {
    return { status: VehicleStatus.OUT_OF_SERVICE, statusSubstate: blocker };
  }

  const beforeWorkshop = await db.vehicleStatusHistory.findFirst({
    where: {
      vehicleId,
      toSubstate: VehicleSubstatus.IN_WORKSHOP,
      fromSubstate: { not: VehicleSubstatus.IN_WORKSHOP },
    },
    orderBy: { createdAt: 'desc' },
    select: { fromStatus: true, fromSubstate: true },
  });
  // An accident hold that no longer has an open accident has been resolved.
  if (
    beforeWorkshop?.fromStatus === VehicleStatus.OUT_OF_SERVICE &&
    beforeWorkshop.fromSubstate &&
    beforeWorkshop.fromSubstate !== VehicleSubstatus.ACCIDENT_HOLD
  ) {
    return {
      status: VehicleStatus.OUT_OF_SERVICE,
      statusSubstate: beforeWorkshop.fromSubstate,
    };
  }

  const now = new Date();
  const expired = (date: Date | null) => date != null && date <= now;
  if (expired(vehicle.insuranceExpiry) || expired(vehicle.registrationExpiry)) {
    return {
      status: VehicleStatus.ACTIVE,
      statusSubstate: VehicleSubstatus.DOCS_EXPIRED,
    };
  }
  return {
    status: VehicleStatus.ACTIVE,
    statusSubstate: expired(vehicle.nextServiceDueDate)
      ? VehicleSubstatus.SERVICE_OVERDUE
      : VehicleSubstatus.AVAILABLE,
  };
}
