#!/usr/bin/env node
import { Command } from "commander";
import { loginCommand } from "./commands/login";
import { runCommand } from "./commands/run";

const program = new Command();

program
  .name("shipr")
  .description("CLI tool for running Shipr checks")
  .version("0.1.0");

program
  .command("login")
  .description("Save your API key and server URL")
  .action(loginCommand);

program
  .command("run")
  .description("Run a Playwright check script")
  .argument("<script>", "Path to a .spec.ts or .ts file")
  .option("-e, --env <environment>", "Environment to run against", "production")
  .option("-c, --check <checkHashId>", "Associate run with a saved check")
  .action(runCommand);

program.parse();
