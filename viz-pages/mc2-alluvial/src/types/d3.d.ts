declare module "d3" {
  export type CurveFactory = unknown;

  export const curveBumpX: CurveFactory;

  export interface AreaGenerator<T> {
    x(accessor: (datum: T) => number): AreaGenerator<T>;
    y0(accessor: (datum: T) => number): AreaGenerator<T>;
    y1(accessor: (datum: T) => number): AreaGenerator<T>;
    curve(factory: CurveFactory): AreaGenerator<T>;
    (data: T[]): string | null;
  }

  export function area<T>(): AreaGenerator<T>;
}
