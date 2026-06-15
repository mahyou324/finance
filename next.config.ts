import type {NextConfig} from 'next';

const nextConfig: NextConfig = {
  output: process.env.FORSA_DISABLE_EXPORT === 'true' ? undefined : 'export',
  typescript: {
    ignoreBuildErrors: false,
  },

  eslint: {
    // Removed ignoreDuringBuilds for code quality
    ignoreDuringBuilds: false,
  },
  images: {
    unoptimized: true,
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'placehold.co',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'avatars.githubusercontent.com',
        port: '',
        pathname: '/**',
      },
    ],
  },

  env: {
    CUSTOM_KEY: process.env.CUSTOM_KEY,
  },
};

export default nextConfig;
