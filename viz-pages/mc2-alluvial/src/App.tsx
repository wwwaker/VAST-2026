import { MC2WorkloadAlluvial } from "./components/MC2WorkloadAlluvial";

export default function App() {
  const handleDrillDown = (postId: string) => {
    window.dispatchEvent(
      new CustomEvent("mc2:drilldown-marey", {
        detail: { postId },
      }),
    );
    window.onDrillDownToMarey?.(postId);
  };

  return <MC2WorkloadAlluvial onDrillDownToMarey={handleDrillDown} />;
}
