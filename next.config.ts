import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The field chat route tests build into their own folder so they never touch the folder of `next dev`.
  ...(process.env.NEXT_DIST_DIR ? { distDir: process.env.NEXT_DIST_DIR } : {}),
  // Vercel bundles the role prompt of Luis with the route that reads it.
  outputFileTracingIncludes: { "/api/field-chat": ["./assets/prompts/luis-role.md"] },
};

export default nextConfig;
