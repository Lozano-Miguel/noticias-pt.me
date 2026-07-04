/** @type {import('next').NextConfig} */
const nextConfig = {
  /* config options here */
  reactCompiler: true,
  // Only the Docker image wants a standalone server.js bundle — "next start"
  // (the non-Docker VPS deployment documented in the README) refuses to run
  // when output is "standalone", so this must stay opt-in via the Dockerfile.
  ...(process.env.DOCKER_BUILD === "1" ? { output: "standalone" } : {}),
};

export default nextConfig;
