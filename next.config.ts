import type { NextConfig } from "next";
const config: NextConfig = {
  outputFileTracingIncludes: { "/*": ["./fixtures/*.json"] },
  devIndicators: false,
};
export default config;
