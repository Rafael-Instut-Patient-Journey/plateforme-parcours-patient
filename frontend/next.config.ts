import type { NextConfig } from "next";

const config: NextConfig = {
  // The app talks only to our FastAPI backend (NEXT_PUBLIC_API_URL); Next.js serves the pages.
  reactStrictMode: true,
  // Agent rules live in the repo's own AGENTS.md; don't generate another one here.
  agentRules: false,
};

export default config;
