#!/usr/bin/env node
import { Command } from "commander";
import { loginCommand } from "./commands/login";
import { runCommand } from "./commands/run";
import { deployCommand } from "./commands/deploy";
import {
  checksListCommand,
  checksGetCommand,
  checksStatsCommand,
} from "./commands/checks";

// Re-export config helpers for use in shipr.config.ts and *.check.ts files
export { defineConfig, defineCheck, defineSuite } from "./types";

const program = new Command();

program
  .name("shipr")
  .description("CLI tool for running Shipr checks")
  .version("0.1.0");

program
  .command("login")
  .description("Authenticate with your Shipr account via browser")
  .option("-t, --token", "Use manual API key entry instead of browser login")
  .action(loginCommand);

program
  .command("run")
  .description("Run a Playwright check script or project suite")
  .argument("[script]", "Path to a .spec.ts or .ts file")
  .option("--suite <name>", "Run a project suite (e.g. enterprise, lite)")
  .option("--command <cmd>", "Custom test command (default: npx playwright test)")
  .option("--environment <name>", "Environment to run against", "production")
  .option(
    "-e, --env <KEY=VALUE...>",
    "Environment variables to pass to the check (repeatable)"
  )
  .option("-c, --check <checkHashId>", "Associate run with a saved check")
  .option("-v, --verbose", "Stream live output from the running check")
  .action(runCommand);

const checks = program
  .command("checks")
  .description("List, inspect, and analyze checks");

checks
  .command("list")
  .description("List all checks in your account")
  .option("-s, --status <status>", "Filter by status (healthy, degraded, failed)")
  .option("-t, --tag <tag>", "Filter by tag")
  .option("-q, --search <query>", "Search checks by name")
  .action(checksListCommand);

checks
  .command("get")
  .description("Get details of a specific check")
  .argument("<hashId>", "Check hash ID")
  .option("--no-runs", "Skip recent runs")
  .option("--errors", "Show error groups")
  .option("-p, --period <period>", "Time period for runs (1h, 3h, 24h, 7d, 30d)", "24h")
  .action(checksGetCommand);

checks
  .command("stats")
  .description("Show analytics stats for a check")
  .argument("<hashId>", "Check hash ID")
  .option("-p, --period <period>", "Time period (1h, 3h, 24h, 7d, 30d)", "24h")
  .action(checksStatsCommand);

program
  .command("deploy")
  .description("Deploy checks from local config to the server")
  .option("-p, --preview", "Show what would change without deploying")
  .option("-f, --force", "Skip confirmation prompt")
  .option("--config <path>", "Path to shipr.config.ts")
  .option("-u, --upload", "Upload project tarball for suite-based checks")
  .action(deployCommand);

program.parse();
