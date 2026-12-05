import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  output: 'export',
  basePath: '/AccessibleLectureNotesApp',
  assetPrefix: '/AccessibleLectureNotesApp/',
  images: { unoptimized: true },
}

export default nextConfig
