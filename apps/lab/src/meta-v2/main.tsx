import { StrictMode, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { useHash } from "../stacks/useHash";
import { byId } from "../stacks-v2/model";
import { Catalog } from "./Catalog";
import { StackPage } from "./StackPage";
import { Footer, Header } from "./chrome";
import "./theme.css";

export function Page() {
  const route = useHash().replace(/^#\/?/, "");
  const stack = route ? byId.get(route) : undefined;

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [route]);

  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="flex-1">{stack ? <StackPage stack={stack} /> : <Catalog />}</main>
      <Footer />
    </div>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Page />
  </StrictMode>,
);
