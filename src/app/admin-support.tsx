import { OperationsScreen } from "@/features/operations/OperationsScreen";
/** The API enforces the administrator role even for a manually opened deep link. */
export default function AdminSupport() {
  return <OperationsScreen mode="admin" />;
}
