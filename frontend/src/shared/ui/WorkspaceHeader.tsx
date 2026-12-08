import type { ReactNode } from "react";
import type { DatasetId } from "../types/dataset";
import { ThemeSelect } from "./ThemeSelect";

export function WorkspaceHeader({
  title,
  dataset,
  change,
  children,
}: {
  title: string;
  dataset: DatasetId;
  change: (id: DatasetId) => void;
  children?: ReactNode;
}) {
  const chapterView = { MC1: "disclosure", MC2: "mail", CUSTOM: "shifts" }[dataset];

  return (
    <header className="compact-header">
      <div className="workspace-heading">
        <h1>{title}</h1>
      </div>
      <nav
        className="workspace-nav"
        aria-label="工作区导航"
      >
        <a href={`?view=${chapterView}`}>追踪异常</a>
        {(["MC1", "MC2", "CUSTOM"] as const).map((id) =>
          id === dataset ? (
            <span
              key={id}
              className="nav-current"
            >
              {id}
            </span>
          ) : (
            <button
              key={id}
              onClick={() => change(id)}
            >
              {id}
            </button>
          ),
        )}
        {children}
        <ThemeSelect />
      </nav>
    </header>
  );
}
