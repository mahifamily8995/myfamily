import type { NextConfig } from "next";

// Every page is user-specific (Supabase session + RLS), so we keep rendering fully
// dynamic: no Cache Components / partial prefetching. This avoids any chance of one
// family member's data being cached and served to another.
const nextConfig: NextConfig = {
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  experimental: {
    serverActions: {
      bodySizeLimit: "10mb", // child document uploads
    },
  },
};

export default nextConfig;
