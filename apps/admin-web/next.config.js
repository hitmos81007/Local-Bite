/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: [
    '@localbite/design-tokens',
    '@localbite/shared-types',
    '@localbite/shared-validation',
  ],
  reactStrictMode: true,
};

module.exports = nextConfig;
