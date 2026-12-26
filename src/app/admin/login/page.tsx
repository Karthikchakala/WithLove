import type { Metadata } from "next";
import { signInAction } from "../actions";
import "../admin.css";

export const metadata: Metadata = { title: "Sign in" };

export default async function Page({ searchParams }: { searchParams: Promise<{ blocked?: string; failed?: string }> }) {
  const { blocked, failed } = await searchParams;
  return (
    <main className="grid min-h-svh place-items-center px-5">
      <form action={signInAction} className="w-full max-w-sm text-center">
        <h1 className="font-title text-4xl">Private dashboard</h1>
        <p className="mt-3 text-muted">Only the owner's Google account can open this.</p>
        {(blocked || failed) && (
          <p role="alert" className="mt-5 rounded-xl bg-red-50 px-4 py-3 text-red-800">
            {blocked ? "That account doesn't have access." : "Google sign-in didn't start. Try again."}
          </p>
        )}
        <button className="btn-primary mt-6 w-full">Continue with Google</button>
      </form>
    </main>
  );
}
