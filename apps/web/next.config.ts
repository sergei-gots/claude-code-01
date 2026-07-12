import type { NextConfig } from 'next';
import { join } from 'node:path';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // This app lives in a monorepo; pin the tracing root to the repo root.
  outputFileTracingRoot: join(__dirname, '../../'),
};

export default nextConfig;
