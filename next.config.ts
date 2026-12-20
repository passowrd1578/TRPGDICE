import type { NextConfig } from "next";

const pagesExport = process.env.PAGES_EXPORT === "1";
const nextConfig: NextConfig = {
  reactStrictMode: true,
  ...(pagesExport ? {
    output: "export",
    basePath: process.env.NEXT_PUBLIC_BASE_PATH || "",
    trailingSlash: true,
    images: { unoptimized: true },
  } : {}),
};

export default nextConfig;
