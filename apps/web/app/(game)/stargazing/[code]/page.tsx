import { notFound } from "next/navigation";
import { getMe } from "@/lib/me.server";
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
  // A named star joins as itself; anyone else is asked for a name.
  const me = await getMe();
  return <StargazingRoom code={code} accountName={me?.display_name ?? null} />;
}
