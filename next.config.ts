import os from "node:os";
import type { NextConfig } from "next";

/** LAN IPs change (Wi-Fi vs hotspot). Allow whatever this machine currently has. */
function lanDevOrigins(): string[] {
  const origins = new Set([
    "localhost",
    "127.0.0.1",
    "172.20.10.2",
    "172.23.193.82",
    "192.168.101.2",
  ]);

  for (const addrs of Object.values(os.networkInterfaces())) {
    for (const addr of addrs ?? []) {
      if (String(addr.family) === "IPv4" && !addr.internal) {
        origins.add(addr.address);
      }
    }
  }

  return [...origins];
}

const nextConfig: NextConfig = {
  allowedDevOrigins: lanDevOrigins(),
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
