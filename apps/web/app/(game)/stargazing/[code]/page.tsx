import { notFound } from "next/navigation";
import { StargazingRoom } from "./StargazingRoom";

/** Stargazing codes: 4 characters, letters and digits. */
const CODE = /^[A-Z0-9]{4}$/;

export default async function StargazingPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const code = (await params).code.toUpperCase();
  if (!CODE.test(code)) notFound();
  return <StargazingRoom code={code} />;
}
