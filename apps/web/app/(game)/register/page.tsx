import type { Metadata } from "next";
import { AuthScreen } from "@/components/auth/AuthScreen";
import { GameScreen } from "@/components/GameScreen";

export const metadata: Metadata = { title: "Register · Redshift" };

export default function RegisterPage() {
  return (
    <GameScreen scroll>
      <AuthScreen initialMode="register" />
    </GameScreen>
  );
}
