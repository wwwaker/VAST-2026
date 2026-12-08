import { lazy, Suspense, useEffect, useState } from "react";
import { DATASETS, type DatasetId } from "../shared/types/dataset";
import { datasetFromUrl, selectDatasetUrl, normalizeWorkspaceUrl } from "./navigation";

const Exhibit = lazy(() => import("../features/exhibit/Exhibit"));

const Mc1Page = lazy(() =>
  import("../features/mc1/Mc1Page").then((module) => ({ default: module.Mc1Page })),
);

const Mc2Page = lazy(() =>
  import("../features/mc2/Mc2Page").then((module) => ({ default: module.Mc2Page })),
);

const CustomPage = lazy(() =>
  import("../features/custom/CustomPage").then((module) => ({ default: module.CustomPage })),
);

/** Explicit dataset links open the investigation workspace for that dataset. */
export default function App() {
  const [url, setUrl] = useState(() => new URL(window.location.href));
  const dataset = datasetFromUrl(url);

  const workspace =
    url.searchParams.has("run") || DATASETS.some((id) => url.searchParams.has(id.toLowerCase()));

  useEffect(() => {
    const sync = () => {
      const url = normalizeWorkspaceUrl(new URL(window.location.href));
      if (url.href !== window.location.href) {
        window.history.replaceState(null, "", url);
      }
      setUrl(url);
    };

    sync();
    window.addEventListener("popstate", sync);

    return () => window.removeEventListener("popstate", sync);
  }, []);

  const select = (id: DatasetId) => {
    const next = selectDatasetUrl(new URL(window.location.href), id);
    window.history.replaceState(null, "", next);
    setUrl(next);
  };

  return (
    <Suspense
      fallback={
        <p
          role="status"
          style={{ padding: 24 }}
        >
          正在载入…
        </p>
      }
    >
      {!workspace ? (
        <Exhibit />
      ) : dataset === "MC1" ? (
        <Mc1Page onDatasetChange={select} />
      ) : dataset === "MC2" ? (
        <Mc2Page onDatasetChange={select} />
      ) : (
        <CustomPage onDatasetChange={select} />
      )}
    </Suspense>
  );
}
