import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  compiler: {
    // Debug console.log calls (payloads, user profile, tokens' owners) must not
    // reach users' browsers. Keep console.error / console.warn.
    removeConsole:
      process.env.NODE_ENV === "production"
        ? { exclude: ["error", "warn"] }
        : false,
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "dev-api.sawiha.com",
      },
      {
        protocol: "https",
        hostname: "juniorpro-001-site1.ntempurl.com",
      },
      {
        protocol: "http",
        hostname: "localhost",
      },
    ],
  },
  redirects: async () => {
    return [
      {
        source: "/",
        destination: "/home",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
