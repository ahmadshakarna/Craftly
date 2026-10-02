import { OperationsScreen } from "@/features/operations/OperationsScreen";
/** Authenticated inbox; ownership is enforced again by its API. */
export default function Notifications() {
  return <OperationsScreen mode="notifications" />;
}
