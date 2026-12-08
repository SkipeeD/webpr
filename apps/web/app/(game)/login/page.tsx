import type { Metadata } from "next";
import { AuthScreen } from "@/components/auth/AuthScreen";
import { GameScreen } from "@/components/GameScreen";

export const metadata: Metadata = { title: "Log in · Redshift" };

export default function LogInPage() {
  return (
    <GameScreen scroll>
      <AuthScreen initialMode="login" />
    </GameScreen>
  );
}
