import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Allow importing from src/ directory
  transpilePackages: [],
  serverExternalPackages: ['@anthropic-ai/sdk'],
};

export default nextConfig;
