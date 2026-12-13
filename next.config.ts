import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /** PGlite (local preview database) loads its own wasm files at runtime and must not be bundled. */
  serverExternalPackages: ["@electric-sql/pglite"],
  poweredByHeader: false,
  /** Migrations, Batch 01 image files and the demo snapshot are read from disk at runtime (demo mode / local preview); ship them with every function. */
  outputFileTracingIncludes: { "/**": ["./db/migrations/**", "./db/evidence/**", "./db/demo-snapshot.tar.gz"] },
  experimental: {
    serverActions: { bodySizeLimit: "9mb" }, // evidence uploads (8 MB cap enforced in the database and action)
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
    ];
  },
};

export default nextConfig;
