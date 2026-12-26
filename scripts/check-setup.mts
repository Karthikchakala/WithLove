import nextEnv from "@next/env";
import { checkSetup } from "../src/features/setup/checks.ts";

// Reads .env.local and .env exactly as the app does.
nextEnv.loadEnvConfig(process.cwd(), true, { info: () => {}, error: console.error });

const MARK = { working: "OK      ", off: "NOT SET ", problem: "PROBLEM " } as const;
const checks = await checkSetup(process.env);
console.log();
for (const check of checks) console.log(`${MARK[check.state]} ${check.name.padEnd(18)} ${check.message}`);
console.log();
process.exitCode = checks.some((c) => c.state === "problem") ? 1 : 0;
