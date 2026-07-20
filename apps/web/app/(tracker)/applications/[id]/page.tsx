"use client";

import { useParams } from "next/navigation";

import { TelegramLoginButton } from "@/features/auth/telegram-login-button";
import { useSession } from "@/features/auth/use-session";
import { ApplicationDetailView } from "./_components/ApplicationDetailView";

// Application detail. Client-rendered + inline auth guard (Bearer token is
// client-side). Reads the route id via useParams (client-side equivalent of the
// awaited `params` used by the SSR investigation pages).
export default function ApplicationDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { isLoggedIn, isLoading } = useSession();

  if (isLoading) {
    return (
      <p className="font-mono text-2xs uppercase tracking-wider text-text-muted">loading…</p>
    );
  }

  if (!isLoggedIn) {
    return (
      <div className="mx-auto max-w-sm border border-border bg-bg-card p-6 shadow-brut">
        <h1 className="mb-2 font-display text-lg text-text-primary">log in to view this</h1>
        <TelegramLoginButton />
      </div>
    );
  }

  return <ApplicationDetailView id={id} />;
}
