import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  serverExternalPackages: ['drizzle-orm', 'pg'],
  images: {
    unoptimized: true,
  },
  transpilePackages: ['shared', 'konva', 'react-konva'],
  allowedDevOrigins: [
    'f0e176cb-554f-4851-b055-91b0d253e103-00-3o0gwb7hygw54.riker.replit.dev',
    '*.riker.replit.dev',
    '*.replit.dev',
  ],
  webpack: (config, { isServer }) => {
    config.resolve.alias = {
      ...config.resolve.alias,
      '@': path.resolve(__dirname, 'client/src'),
      '@shared': path.resolve(__dirname, 'shared'),
      '@assets': path.resolve(__dirname, 'attached_assets'),
    };
    
    if (!isServer) {
      config.resolve.fallback = {
        ...config.resolve.fallback,
        canvas: false,
        fs: false,
        path: false,
      };
      
      config.module = config.module || {};
      config.module.rules = config.module.rules || [];
      config.module.rules.push({
        test: /pdf\.worker(\.min)?\.mjs$/,
        type: 'asset/resource',
      });
    }
    
    if (isServer) {
      config.externals = config.externals || [];
      if (Array.isArray(config.externals)) {
        config.externals.push('canvas', 'pdfjs-dist');
      }
    }
    
    return config;
  },
};

export default nextConfig;
