import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Vercel bundles the role prompt of Luis with the route that reads it.
  outputFileTracingIncludes: { "/api/field-chat": ["./assets/prompts/luis-role.md"] },
};

export default nextConfig;
