declare module "d3" {
  interface ChordGroup {
    index: number;
    startAngle: number;
    endAngle: number;
  }

  interface Chord {
    source: ChordGroup;
    target: ChordGroup;
  }

  interface ChordLayout {
    padAngle(angle: number): ChordLayout;
    (matrix: number[][]): Chord[] & { groups: ChordGroup[] };
  }

  interface Ribbon {
    radius(radius: number): Ribbon;
    headRadius(radius: number): Ribbon;
    (chord: Chord): string;
  }

  export function chordDirected(): ChordLayout;
  export function ribbonArrow(): Ribbon;
}
