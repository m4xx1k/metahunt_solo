import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { CatalogView } from "./CatalogView";
import { data } from "./data";
import { StackView } from "./StackView";
import { useHash } from "./useHash";
import "../index.css";

const fmt = (n: number) => n.toLocaleString("en-US").replace(/,/g, "\u00A0");

export function StacksPage() {
  const hash = useHash();
  const route = hash.replace(/^#\/?/, "");
  const stack = route ? data.stacks.find((s) => s.id === route) : null;

  return (
    <div className="lab-shell min-h-screen">
      <main className="relative mx-auto max-w-[1440px] px-5 pb-24 pt-6">
        <header className="mb-8 flex items-baseline justify-between gap-4 border-b border-rule pb-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-ink">Stacks</h1>
            <p className="mt-1 font-mono text-xs text-ink-3">
              {fmt(data.provenance.familyPositions)} positions · {data.provenance.generatedAt.slice(0, 10)}
            </p>
          </div>
          <a
            href="index.html"
            className="font-mono text-xs text-signal hover:underline shrink-0"
          >
            Lab →
          </a>
        </header>

        {stack ? (
          <StackView stack={stack} data={data} />
        ) : (
          <CatalogView data={data} />
        )}
      </main>
    </div>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <StacksPage />
  </StrictMode>,
);
