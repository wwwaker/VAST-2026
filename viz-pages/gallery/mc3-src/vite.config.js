import { defineConfig } from "vite";
import tailwindcss from "tailwindcss";
import { resolve } from "node:path";
const shim = resolve("platform.jsx");
export default defineConfig({
  base: "./",
  esbuild: { jsx: "automatic" },
  resolve: {
    alias: {
      "@jaegertracing/plexus": resolve("vendor/jaeger-ui/plexus"),
      "@langfuse/icons": shim,
      "@/src/components/ui/button": shim,
      "@/src/utils/reportError": shim,
      "@/src/utils/tailwind": shim,
      "@/src/components/ItemBadge": shim,
    },
  },
  css: {
    postcss: {
      plugins: [
        tailwindcss({
          content: ["./vendor/langfuse/components/*.tsx"],
          corePlugins: { preflight: false },
          theme: {
            extend: {
              colors: {
                primary: "#75dfcb",
                ring: "#75dfcb",
                background: "#122b40",
                foreground: "#e2efff",
                "muted-foreground": "#bbe1ff",
                ...Object.fromEntries(
                  [
                    "agent",
                    "tool",
                    "generation",
                    "span",
                    "chain",
                    "retriever",
                    "evaluator",
                    "event",
                    "embedding",
                    "guardrail",
                  ].map((s, i) => [
                    "observation-" + s + "-line",
                    [
                      "#82c5ff",
                      "#bb9dff",
                      "#76e5da",
                      "#90acc8",
                      "#7bd9ed",
                      "#fbb572",
                      "#90d7fc",
                      "#93e3b8",
                      "#ffc275",
                      "#ff8691",
                    ][i],
                  ]),
                ),
              },
            },
          },
        }),
      ],
    },
  },
  build: {
    outDir: "../lab/mc3",
    emptyOutDir: true,
    chunkSizeWarningLimit: 3000,
  },
});
