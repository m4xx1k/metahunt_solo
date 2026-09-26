import { StrictMode, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { useHash } from "../stacks/useHash";
import { Catalog } from "./Catalog";
import { byId } from "./model";
import { StackPage } from "./StackPage";
import "./v2.css";

export function Page() {
  const route = useHash().replace(/^#\/?/, "");
  const stack = route ? byId.get(route) : undefined;

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [route]);

  return (
    <div className="v2">
      <div className="topbar">
        <a href="#/" className="brand">[metahunt] <span>stacks</span></a>
        <a href="index.html" className="toplink">Lab →</a>
      </div>
      <main className="wrap">{stack ? <StackPage stack={stack} /> : <Catalog />}</main>
    </div>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Page />
  </StrictMode>,
);
