import { useParams } from "react-router";
import { DeliveryDetail } from "./DeliveryDetail";

export default function DeliveryDetailPage() {
  const { id = "" } = useParams();
  return <DeliveryDetail key={id} id={id} variant="page" />;
}
