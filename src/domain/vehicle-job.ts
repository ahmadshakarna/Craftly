/** The appointment reserves pickup; repair phases and quote approval are separate. */
export const VEHICLE_SERVICE = "car-pickup-repair-return";
export const VEHICLE_PHASES = [
  "awaiting_pickup",
  "picked_up",
  "diagnosing",
  "quote_pending",
  "quote_declined",
  "repairing",
  "returning",
  "delivered",
] as const;
export type VehiclePhase = (typeof VEHICLE_PHASES)[number];
export type VehicleDetails = {
  makeModel: string;
  plate: string;
  problem: string;
  returnAddress: string;
};
export type VehicleJob = VehicleDetails & {
  bookingId: string;
  status: VehiclePhase;
  version: number;
  quoteAgorot: number | null;
  quoteNote: string | null;
  approvedAt: string | null;
  declinedAt: string | null;
};
export const vehicleLabels: Record<VehiclePhase, { ar: string; en: string }> = {
  awaiting_pickup: { ar: "بانتظار الاستلام", en: "Awaiting pickup" },
  picked_up: { ar: "تم استلام السيارة", en: "Vehicle picked up" },
  diagnosing: { ar: "فحص وتشخيص", en: "Diagnosis" },
  quote_pending: {
    ar: "عرض الإصلاح بانتظار موافقتك",
    en: "Repair quote awaiting approval",
  },
  quote_declined: {
    ar: "تم رفض الإصلاح — ترتيب الإرجاع",
    en: "Repair declined — arrange return",
  },
  repairing: { ar: "الإصلاح بعد الموافقة", en: "Approved repair in progress" },
  returning: { ar: "السيارة في طريق العودة", en: "Vehicle returning" },
  delivered: { ar: "تم إرجاع السيارة", en: "Vehicle returned" },
};
