/** @type {import('next').NextConfig} */
const nextConfig = {
  typescript: {
    ignoreBuildErrors: true,
  },
  async redirects() {
    return [
      { source: '/mission-protocols', destination: '/protocols', permanent: true },
      { source: '/simulation-lab', destination: '/simulation', permanent: true },
    ]
  },
  images: {
    unoptimized: true,
  },
}

export default nextConfig
