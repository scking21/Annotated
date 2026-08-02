import type { NextConfig } from 'next'

const config: NextConfig = {
  // `@annotated/shared` is published as raw TypeScript inside the workspace, so Next has
  // to compile it rather than expecting pre-built JS.
  transpilePackages: ['@annotated/shared'],
}

export default config
