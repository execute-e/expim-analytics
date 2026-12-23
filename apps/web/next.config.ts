import type { NextConfig } from 'next';

// Для `next start` адрес API фиксируется на этапе сборки.
const apiUrl = process.env.API_URL ?? 'http://127.0.0.1:4000';

const config: NextConfig = {
  async rewrites() {
    return [
      {
        source: '/api/:path*',
        // Только локальные имена: чужой домен может указывать на 127.0.0.1 (DNS rebinding).
        has: [{ type: 'host', value: '(localhost|127\\.0\\.0\\.1)' }],
        destination: `${apiUrl}/api/:path*`,
      },
    ];
  },
};

export default config;
