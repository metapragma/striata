import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App, ErrorPage } from "./app/App";
import { ErrorBoundary } from "./ui/ErrorBoundary";
import "./design/fonts.css";
import "./design/tokens.css";
import "./design/base.css";

const root = document.getElementById("root");
if (root === null) {
  throw new Error('index.html has no element with the id "root".');
}

createRoot(root).render(
  <StrictMode>
    <ErrorBoundary fallback={(message) => <ErrorPage message={message} />}>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);
