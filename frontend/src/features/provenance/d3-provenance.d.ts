declare module "d3" {
  interface ProvenanceTransform {
    x: number;
    y: number;
    k: number;
    toString(): string;
    translate(x: number, y: number): ProvenanceTransform;
  }
  interface ProvenanceSelection {
    call(callback: (...args: never[]) => unknown, ...args: unknown[]): ProvenanceSelection;
    on(typename: string, listener: null): ProvenanceSelection;
  }
  interface ProvenanceZoom {
    (selection: ProvenanceSelection): void;
    scaleExtent(extent: [number, number]): ProvenanceZoom;
    on(typename: "zoom", listener: (event: {transform: ProvenanceTransform}) => void): ProvenanceZoom;
    transform(selection: ProvenanceSelection, transform: ProvenanceTransform): void;
    scaleBy(selection: ProvenanceSelection, factor: number): void;
  }
  export function select(node: SVGSVGElement): ProvenanceSelection;
  export function zoom(): ProvenanceZoom;
  export const zoomIdentity: ProvenanceTransform;
}
