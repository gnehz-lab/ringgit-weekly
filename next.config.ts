import type { NextConfig } from "next";

const pages = process.env.RINGGIT_PAGES === "1";
const config: NextConfig = {
  ...(pages
    ? {}
    : { outputFileTracingIncludes: { "/*": ["./fixtures/*.json"] } }),
  devIndicators: false,
  ...(pages
    ? {
        output: "export",
        basePath: "/ringgit-weekly",
        trailingSlash: true,
        staticPageGenerationTimeout: 180,
        experimental: { cpus: 1, staticGenerationMaxConcurrency: 1 },
      }
    : {}),
};
export default config;
