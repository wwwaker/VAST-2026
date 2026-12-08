import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./app/App";
import "./shared/styles/theme-tokens.css";
import "./shared/styles/document.css";
import "./features/exhibit/styles.css";
import "./features/exhibit/discover.css";
import "./features/exhibit/mail-exchange.css";
import "./features/exhibit/agent-landscape.css";
import "./features/exhibit/run-shifts.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
