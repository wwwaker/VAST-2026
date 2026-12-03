export {};

declare global {
  interface Window {
    onDrillDownToMarey?: (postId: string) => void;
  }
}
