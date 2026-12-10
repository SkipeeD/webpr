"use client";

import { useRouter } from "next/navigation";
import { useState, type ComponentProps } from "react";
import { logOut } from "@/lib/auth";

/** Ends the session, then re-renders the page signed out. */
export function LogOutButton({
  className = "",
  ...props
}: ComponentProps<"button">) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function leave() {
    setBusy(true);
    try {
      await logOut();
    } finally {
      router.refresh();
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      onClick={leave}
      disabled={busy}
      className={`cursor-pointer border-0 bg-transparent p-0 underline underline-offset-4 disabled:opacity-40 ${className}`}
      {...props}
    >
      {busy ? "Logging out…" : "Log out"}
    </button>
  );
}
