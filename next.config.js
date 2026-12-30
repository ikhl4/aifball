/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'storage.googleapis.com', pathname: '/spl-ism-prd-01-assets/p*.png', search: '' },
      { protocol: 'https', hostname: 'resources.premierleague.com', pathname: '/premierleague25/photos/players/110x140/*.png', search: '' },
      { protocol: 'https', hostname: 'assets-fantasy.llt-services.com', pathname: '/players/**', search: '' },
    ],
  },
  productionBrowserSourceMaps: false,
  pageExtensions: ['ts', 'tsx', 'js', 'jsx', 'md', 'mdx'],
  experimental: {
    // appDir: true,
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
  typescript: {
    ignoreBuildErrors: false,
  },
  output: 'standalone',
};

module.exports = nextConfig;
