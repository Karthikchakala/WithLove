import type { Metadata } from "next";
import { ThemeButton } from "@/components/ThemeButton";
import { signInAction } from "../actions";
import "../admin.css";

export const metadata: Metadata = { title: "Sign in" };

export default async function Page({ searchParams }: { searchParams: Promise<{ blocked?: string; failed?: string }> }) {
  const { blocked, failed } = await searchParams;
  return (
    <main className="grid min-h-svh place-items-center px-5">
      <ThemeButton className="absolute top-3 right-3" />
      <form action={signInAction} className="reveal panel w-full max-w-sm px-6 py-10 text-center sm:px-10">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.svg" alt="" width={72} height={72} className="mx-auto mb-5" />
        <h1 className="font-title text-4xl">Occasions</h1>
        <p className="mt-3 text-muted">A private dashboard. Only the owner's Google account can open it.</p>
        {(blocked || failed) && (
          <p role="alert" className="mt-5 rounded-xl bg-danger/10 px-4 py-3 text-danger">
            {blocked ? "That account doesn't have access." : "Google sign-in didn't start. Try again."}
          </p>
        )}
        <button className="btn-primary mt-6 w-full">Continue with Google</button>
      </form>
    </main>
  );
}
