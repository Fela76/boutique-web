import { MoreScreen } from "@/features/navigation/components/MoreScreen";
import { StockSpotlight } from "@/features/stock/components/StockSpotlight";

export default function PlusPage() {
  return <MoreScreen stock={<StockSpotlight />} />;
}
