import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV === "development";

const nextConfig: NextConfig = {
  // Only use static export for production builds
  // Development needs normal server for COOP/COEP headers (required by FHEVM SDK v0.3.0)
  ...(isDev ? {} : { output: "export" }),
  images: {
    unoptimized: true,
  },
  trailingSlash: true,
  reactStrictMode: true,
  // Headers for FHEVM SDK (requires SharedArrayBuffer support)
  // Note: Only works in dev mode, not with static export
  async headers() {
    if (isDev) {
      return [
        {
          source: "/:path*",
          headers: [
            { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
            { key: "Cross-Origin-Embedder-Policy", value: "require-corp" },
          ],
        },
        {
          source: "/:path*.wasm",
          headers: [
            { key: "Content-Type", value: "application/wasm" },
            { key: "Cross-Origin-Embedder-Policy", value: "require-corp" },
          ],
        },
      ];
    }
    return [];
  },
};

export default nextConfig;
