#!/usr/bin/env node

import { Command } from 'commander';
import chalk from 'chalk';
import { readFileSync, existsSync } from 'fs';
import { SchemaDiffer } from './index.js';

interface CliOptions {
  color?: boolean;
  type?: string;
  validate?: boolean;
  forward?: boolean;
  backward?: boolean;
}

const program = new Command();

program
  .name('json-schema-diff')
  .description('Compare two JSON schemas and generate migration scripts')
  .version('1.0.0')
  .option('-c, --color', 'Force color output')
  .option('--no-color', 'Disable color output', false)
  .option('-t, --type <type>', 'Migration script type (javascript|typescript)', 'javascript')
  .option('-v, --validate', 'Validate output against new schema', false)
  .option('-f, --forward', 'Forward migration (old → new)', true)
  .option('-b, --backward', 'Backward migration (new → old)', false)
  .action((options: CliOptions) => {
    globalOptions.color = options.color !== false;
    globalOptions.migrationType = (options.type === 'javascript' || options.type === 'typescript') ? options.type as 'javascript' | 'typescript' : 'javascript';
    globalOptions.validateOutput = options.validate || false;
    globalOptions.forward = options.forward !== false && options.backward !== true;
  });

// Compare command
program
  .command('compare <old> <new>')
  .description('Compare two JSON schemas')
  .action((oldPath, newPath) => {
    try {
      const oldSchema = loadSchema(oldPath);
      const newSchema = loadSchema(newPath);

      const differ = new SchemaDiffer();
      const comparison = differ.compare(oldSchema, newSchema);

      console.log();
      console.log(chalk.bold('Schema Comparison'));
      console.log(chalk.gray('═'.repeat(50)));

      const output = differ.formatComparison(comparison, globalOptions.color);
      console.log(output);

      console.log();
      console.log(chalk.bold('Summary'));
      console.log(chalk.gray('─'.repeat(50)));
      console.log(chalk.green(`  + Added:     ${comparison.added.length}`));
      console.log(chalk.red(`  - Removed:   ${comparison.removed.length}`));
      console.log(chalk.yellow(`  ~ Modified:  ${comparison.modified.length}`));
      console.log(chalk.magenta(`  * Type Changed: ${comparison.typeChanged.length}`));
      console.log();
    } catch (error) {
      console.error(chalk.red(`Error: ${error instanceof Error ? error.message : String(error)}`));
      process.exit(1);
    }
  });

// Migrate command
program
  .command('migrate <old> <new>')
  .description('Generate migration script between two schemas')
  .action((oldPath, newPath) => {
    try {
      const oldSchema = loadSchema(oldPath);
      const newSchema = loadSchema(newPath);

      const differ = new SchemaDiffer();
      const script = differ.generateMigrationScript(oldSchema, newSchema, globalOptions.migrationType);

      console.log(script);

      console.log();
      console.log(chalk.gray('// Usage:'));
      console.log(chalk.gray('// const data = { /* your old data */ };'));
      console.log(chalk.gray('// const migrated = migrate(data);'));
      console.log();
    } catch (error) {
      console.error(chalk.red(`Error: ${error instanceof Error ? error.message : String(error)}`));
      process.exit(1);
    }
  });

// Apply command (test migration on data)
program
  .command('apply <old> <new> <data>')
  .description('Apply migration to data file')
  .action((oldPath, newPath, dataPath) => {
    try {
      const oldSchema = loadSchema(oldPath);
      const newSchema = loadSchema(newPath);
      const data = loadData(dataPath);

      const differ = new SchemaDiffer();
      const migrationFn = differ.generateMigrationFunction(oldSchema, newSchema, {
        validateOutput: globalOptions.validateOutput,
        forward: globalOptions.forward,
        throwOnUnknown: true,
      });

      const migrated = migrationFn(data);

      console.log(JSON.stringify(migrated, null, 2));
    } catch (error) {
      console.error(chalk.red(`Error: ${error instanceof Error ? error.message : String(error)}`));
      process.exit(1);
    }
  });

// Info command
program
  .command('info <old> <new>')
  .description('Show detailed diff information')
  .action((oldPath, newPath) => {
    try {
      const oldSchema = loadSchema(oldPath);
      const newSchema = loadSchema(newPath);

      const differ = new SchemaDiffer();
      const comparison = differ.compare(oldSchema, newSchema);

      console.log();
      console.log(chalk.bold('Detailed Diff Information'));
      console.log(chalk.gray('═'.repeat(50)));

      const categories = [
        { name: 'Added', changes: comparison.added, color: 'green' as 'green' | 'red' | 'yellow' | 'magenta' },
        { name: 'Removed', changes: comparison.removed, color: 'red' as 'green' | 'red' | 'yellow' | 'magenta' },
        { name: 'Modified', changes: comparison.modified, color: 'yellow' as 'green' | 'red' | 'yellow' | 'magenta' },
        { name: 'Type Changed', changes: comparison.typeChanged, color: 'magenta' as 'green' | 'red' | 'yellow' | 'magenta' },
      ];

      for (const category of categories) {
        if (category.changes.length === 0) continue;

        console.log();
        const colorFn = category.color === 'green' ? chalk.green : category.color === 'red' ? chalk.red : category.color === 'yellow' ? chalk.yellow : chalk.magenta;
        console.log(colorFn.bold(`${category.name} (${category.changes.length})`));
        console.log(chalk.gray('─'.repeat(50)));

        for (const change of category.changes) {
          console.log(`  ${change.path}`);

          if (change.oldValue !== undefined) {
            console.log(`    Old: ${JSON.stringify(change.oldValue)}`);
          }
          if (change.newValue !== undefined) {
            console.log(`    New: ${JSON.stringify(change.newValue)}`);
          }
          if (change.oldType !== undefined && change.newType !== undefined) {
            console.log(
              `    Type: ${colorFn(change.oldType)} → ${colorFn(change.newType)}`
            );
          }
        }
      }

      console.log();
    } catch (error) {
      console.error(chalk.red(`Error: ${error instanceof Error ? error.message : String(error)}`));
      process.exit(1);
    }
  });

function loadSchema(path: string): any {
  if (!existsSync(path)) {
    throw new Error(`Schema file not found: ${path}`);
  }

  const content = readFileSync(path, 'utf-8');
  try {
    return JSON.parse(content);
  } catch (error) {
    throw new Error(`Failed to parse JSON from ${path}`);
  }
}

function loadData(path: string): any {
  if (!existsSync(path)) {
    throw new Error(`Data file not found: ${path}`);
  }

  const content = readFileSync(path, 'utf-8');
  try {
    return JSON.parse(content);
  } catch (error) {
    throw new Error(`Failed to parse JSON from ${path}`);
  }
}

const globalOptions: {
  color: boolean;
  migrationType: 'javascript' | 'typescript';
  validateOutput: boolean;
  forward: boolean;
} = {
  color: true,
  migrationType: 'javascript',
  validateOutput: false,
  forward: true,
};

program.parse();
