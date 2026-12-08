import { AccueilScreen } from "@/features/dashboard/components/AccueilScreen";
import { StockSpotlight } from "@/features/stock/components/StockSpotlight";

export default function AccueilPage() {
  return <AccueilScreen stock={<StockSpotlight />} />;
}
