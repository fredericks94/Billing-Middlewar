/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  serverExternalPackages: ['drizzle-orm', 'pg'],
  images: {
    unoptimized: true,
  },
  transpilePackages: ['shared'],
  webpack: (config) => {
    config.resolve.alias = {
      ...config.resolve.alias,
      '@shared': './shared',
    };
    return config;
  },
};

export default nextConfig;
