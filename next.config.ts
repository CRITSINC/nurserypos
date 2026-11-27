import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "res.cloudinary.com",
      },
      {
        protocol: "http",
        hostname: "192.168.0.114",
        port: "5001",
      },
      {
        protocol: "https",
        hostname: "qscaping.com",
      },
      {
        protocol: "https",
        hostname: "**.qscaping.com",
      },
    ],
  },
};

export default nextConfig;