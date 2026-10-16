import { cohort, updated } from "./view";

export function Header() {
  return (
    <header className="sticky top-0 z-40 w-full border-b border-border bg-bg/80 px-6 py-4 backdrop-blur-md md:px-12">
      <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-6">
        <a href="#/" className="flex items-center gap-3" aria-label="all stacks">
          <img src="/metahunt-logo.webp" alt="" width={28} height={28} className="rounded-full" />
          <span className="font-display text-2xl font-black tracking-tight">
            <span className="text-accent">[</span>metahunt<span className="text-accent">]</span>
          </span>
          <span className="hidden font-mono text-sm text-text-muted sm:inline">/ stacks</span>
        </a>
        <nav className="flex shrink-0 items-center gap-6 font-mono text-sm text-text-secondary">
          <a href="#/" className="hidden hover:text-accent sm:inline">stacks</a>
          <a href="meta.html" className="hidden hover:text-accent sm:inline">v1</a>
          <a href="index.html" className="hover:text-accent">lab →</a>
        </nav>
      </div>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="border-t border-border px-6 py-6 md:px-12">
      <p className="mx-auto max-w-[1280px] font-mono text-2xs leading-relaxed text-text-muted">
        {cohort.toLocaleString("en-US")} jobs extracted with “or”-groups, aug–sep 2026, updated {updated} · required skills only ·
        × = share here ÷ share in all other jobs · stacks are hand-defined by role and anchor skill (pipeline/07-stacks.sql)
      </p>
    </footer>
  );
}
