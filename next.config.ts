import type { NextConfig } from "next";

// Cache Components is deliberately left off: every screen is user-specific and
// must reflect the live state of the waiting room, so request-time rendering
// (the "previous model") is simpler and safer than per-session caching here.
const nextConfig: NextConfig = {
  poweredByHeader: false,
  experimental: {
    // Documents of the patient record go up to 5 MB (plus multipart overhead).
    serverActions: { bodySizeLimit: "6mb" },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
