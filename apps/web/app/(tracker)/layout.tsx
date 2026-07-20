import type { ReactNode } from "react";

import { Header } from "@/app/_components/Header";
import { HeaderAuth } from "@/features/auth/header-auth";

// Tracker chrome. The page-level client components enforce the auth guard (the
// session token is client-side), so this layout is just header + a wide
// container (the board scrolls horizontally across status columns).
export default function TrackerLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <Header cta={<HeaderAuth />} />
      <main className="mx-auto min-h-screen w-full max-w-[1280px] px-6 py-10">{children}</main>
    </>
  );
}
