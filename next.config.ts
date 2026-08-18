import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  allowedDevOrigins: ["172.20.10.2", "192.168.101.2"],
  async redirects() {
    return [
      {
        source: "/centers",
        destination: "/centres",
        permanent: false,
      },
    ];
  },
};

export default nextConfig;
