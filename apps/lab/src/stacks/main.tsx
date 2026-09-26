import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "../index.css";

export function StacksPage() {
  return <div>hello</div>;
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <StacksPage />
  </StrictMode>,
);
