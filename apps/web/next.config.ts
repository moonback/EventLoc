import path from 'node:path';
import type { NextConfig } from 'next';

// Racine du monorepo (évite que Next choisisse un package-lock.json parent).
const config: NextConfig = { outputFileTracingRoot: path.resolve(process.cwd(), '../..') };

export default config;
