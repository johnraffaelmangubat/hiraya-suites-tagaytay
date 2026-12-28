import type { NextConfig } from "next";

/* Pages that should never appear in Google search results */
const PRIVATE_PAGES = [
  "/book",
  "/payment",
  "/parking-availability",
  "/admin/:path*",
  "/api/:path*",
];

const nextConfig: NextConfig = {
  async headers() {
    return PRIVATE_PAGES.map((source) => ({
      source,
      headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
    }));
  },
};

export default nextConfig;
