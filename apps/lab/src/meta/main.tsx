import { StrictMode, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { useHash } from "../stacks/useHash";
import { Catalog } from "./Catalog";
import { byId } from "../stacks-v2/model";
import { StackPage } from "./StackPage";
import "../stacks-v2/v2.css";
import "./meta.css";

export function Page() {
  const route = useHash().replace(/^#\/?/, "");
  const stack = route ? byId.get(route) : undefined;

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [route]);

  return (
    <div className="v2 meta">
      <div className="topbar">
        <a href="#/" className="brand">[metahunt] <span>meta</span></a>
        <nav className="toplinks">
          <a href="stacks-v2.html" className="toplink">v2</a>
          <a href="index.html" className="toplink">Lab →</a>
        </nav>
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
