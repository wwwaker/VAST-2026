import { createRoot } from "react-dom/client";
import Mc1Workspace from "./features/mc1/Mc1Workspace.jsx";
import "./shared/styles/theme-tokens.css";
import "./shared/styles/document.css";
import "./shared/styles/workspace-base.css";
import "./shared/styles/workspace-layout.css";
import "./shared/styles/workspace-theme.css";
import "./shared/styles/window-range.css";
import "./mc1-gallery.css";

// This entry already runs in an isolated gallery frame.
createRoot(document.getElementById("root")).render(<Mc1Workspace />);
