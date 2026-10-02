import type { GeoPoint } from "@/domain/location";
export type ServiceMapProps = {
  point: GeoPoint | null;
  onChange?: (point: GeoPoint) => void;
};
