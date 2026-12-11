import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // better-sqlite3 is a native module: keep it on the Node.js runtime and
  // outside the bundler.
  serverExternalPackages: ["better-sqlite3"],
};

export default nextConfig;
