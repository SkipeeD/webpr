import { notFound } from "next/navigation";
import { ObservatoryRoom } from "./ObservatoryRoom";

/** Observatory codes: 4 characters, letters and digits. */
const CODE = /^[A-Z0-9]{4}$/;

export default async function ObservatoryPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const code = (await params).code.toUpperCase();
  if (!CODE.test(code)) notFound();
  return <ObservatoryRoom code={code} />;
}
