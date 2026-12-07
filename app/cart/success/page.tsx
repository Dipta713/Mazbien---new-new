import SuccessView from "./SuccessView";

export const metadata = { title: "Order confirmed | Mazbien IntelliHub" };

export default function Success({ searchParams }: { searchParams: { session_id?: string } }) {
  return <SuccessView sessionId={searchParams.session_id ?? ""} />;
}
