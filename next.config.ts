import type { NextConfig } from "next";
import { legacyRedirects } from "./lib/legacy-routes";

const nextConfig: NextConfig = {
  async redirects() {
    return Object.entries(legacyRedirects).map(([source, destination]) => ({
      source,
      destination,
      permanent: true,
    }));
  },
  cacheComponents: true,
  partialPrefetching: true,
};

export default nextConfig;
