#!/usr/bin/env node

const SchemaDiff = require('../src/index');
const chalk = require('chalk');
const fs = require('fs');
const path = require('path');

// Parse CLI arguments
const argv = require('yargs/yargs')(process.argv.slice(2))
  .usage('Usage: json-schema-diff [options] <from-schema> <to-schema>')
  .option('output', {
    alias: 'o',
    type: 'string',
    description: 'Write report to file',
    default: '-'
  })
  .option('format', {
    alias: 'f',
    type: 'string',
    description: 'Output format: text, json, markdown',
    default: 'text',
    choices: ['text', 'json', 'markdown']
  })
  .option('breaking-only', {
    alias: 'b',
    type: 'boolean',
    description: 'Only show breaking changes',
    default: false
  })
  .option('severity', {
    alias: 's',
    type: 'string',
    description: 'Minimum severity to show: error, warning, info',
    default: 'info',
    choices: ['error', 'warning', 'info']
  })
  .option('no-migrations', {
    type: 'boolean',
    description: 'Skip migration script generation',
    default: false
  })
  .help('help')
  .alias('help', 'h')
  .version(require('../package').version)
  .argv;

async function main() {
  if (argv._.length < 2) {
    console.error(chalk.red('Error: Two schema files are required'));
    console.log(chalk.yellow('\nUsage: json-schema-diff <from-schema> <to-schema> [options]'));
    console.log(chalk.gray('\nExample: json-schema-diff schema-v1.json schema-v2.json'));
    process.exit(1);
  }

  const [fromSchema, toSchema] = argv._;
  const fromName = path.basename(fromSchema, '.json');
  const toName = path.basename(toSchema, '.json');

  const diff = new SchemaDiff({
    detectBreaking: true,
    generateMigrations: !argv.noMigrations
  });

  try {
    const report = diff.compare(fromSchema, toSchema, fromName, toName);

    if (argv.format === 'json') {
      printJsonReport(report, argv);
    } else if (argv.format === 'markdown') {
      printMarkdownReport(report, argv);
    } else {
      printTextReport(report, argv);
    }
  } catch (error) {
    console.error(chalk.red(`Error: ${error.message}`));
    process.exit(2);
  }
}

function printTextReport(report, options) {
  console.log(chalk.cyan(`🔍 json-schema-diff v${report.version}`));
  console.log(chalk.gray('━'.repeat(50)));
  console.log();

  // Summary
  console.log(chalk.yellow('📊 Summary'));
  console.log(`Comparing: ${chalk.cyan(report.from)} → ${chalk.cyan(report.to)}`);
  console.log();
  console.log(`  ${chalk.green('Added')}: ${report.summary.added}`);
  console.log(`  ${chalk.red('Removed')}: ${report.summary.removed}`);
  console.log(`  ${chalk.yellow('Changed')}: ${report.summary.changed}`);
  console.log(`  ${chalk.red('Breaking')}: ${report.summary.breaking}`);
  console.log();

  // Filter changes based on options
  const filteredChanges = filterChanges(report.changes, options);

  if (filteredChanges.length === 0) {
    console.log(chalk.green('✅ No changes detected'));
    return;
  }

  // Changes
  console.log(chalk.yellow('📋 Changes'));
  filteredChanges.forEach((change, index) => {
    printChange(change, index + 1);
  });

  // Migrations
  if (report.migrations.length > 0) {
    console.log();
    console.log(chalk.yellow('📜 Migration Scripts'));
    report.migrations.forEach((migration, index) => {
      console.log(`\n${chalk.cyan(`${index + 1}. ${migration.type}`)}`);
      console.log(chalk.gray(`   ${migration.description}`));
      console.log(chalk.gray(`   ${migration.code}`));
    });
  }
}

function printChange(change, index) {
  const severityColors = {
    info: chalk.blue,
    warning: chalk.yellow,
    error: chalk.red
  };

  const kindIcons = {
    'added': '➕',
    'removed': '➖',
    'changed': '🔄',
    'array-change': '📊'
  };

  const severityLabel = change.isBreaking ? '❌ BREAKING' : change.severity.toUpperCase();
  const severityColor = severityColors[change.severity];

  console.log(`\n${chalk.bold(`${index}. ${kindIcons[change.kind]} ${change.kind}`)}`);
  console.log(`   ${severityColor(change.severity)} ${severityLabel}`);
  console.log(`   ${chalk.gray(change.description)}`);

  if (change.oldValue !== undefined) {
    console.log(`   ${chalk.gray('  Old:')} ${formatValueText(change.oldValue)}`);
  }
  if (change.newValue !== undefined) {
    console.log(`   ${chalk.gray('  New:')} ${formatValueText(change.newValue)}`);
  }
  console.log(`   ${chalk.gray('Path:')} ${chalk.cyan(change.path)}`);
}

function formatValueText(value) {
  if (value === null) return 'null';
  if (typeof value === 'string') return `"${value}"`;
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

function printJsonReport(report, options) {
  const filteredChanges = filterChanges(report.changes, options);

  const jsonReport = {
    ...report,
    changes: filteredChanges
  };

  const output = JSON.stringify(jsonReport, null, 2);

  if (argv.output === '-') {
    console.log(output);
  } else {
    fs.writeFileSync(argv.output, output);
    console.log(chalk.green(`Report written to ${argv.output}`));
  }
}

function printMarkdownReport(report, options) {
  const filteredChanges = filterChanges(report.changes, options);

  let output = `# Schema Diff Report\n\n`;
  output += `**Tool:** json-schema-diff v${report.version}\n`;
  output += `**Timestamp:** ${report.timestamp}\n`;
  output += `**Comparing:** \`${report.from}\` → \`${report.to}\`\n\n`;

  output += `## Summary\n\n`;
  output += `- **Added:** ${report.summary.added}\n`;
  output += `- **Removed:** ${report.summary.removed}\n`;
  output += `- **Changed:** ${report.summary.changed}\n`;
  output += `- **Breaking:** ${report.summary.breaking}\n\n`;

  if (filteredChanges.length > 0) {
    output += `## Changes\n\n`;

    filteredChanges.forEach((change, index) => {
      const severityBadge = change.isBreaking ? '🔴 BREAKING' : change.severity.toUpperCase();
      output += `### ${index + 1}. ${change.kind}\n\n`;
      output += `**Severity:** ${severityBadge}\n\n`;
      output += `**Description:** ${change.description}\n\n`;
      if (change.path) output += `**Path:** \`${change.path}\`\n\n`;
      if (change.oldValue !== undefined) output += `**Old:** \`${JSON.stringify(change.oldValue)}\`\n\n`;
      if (change.newValue !== undefined) output += `**New:** \`${JSON.stringify(change.newValue)}\`\n\n`;
      output += '---\n\n';
    });

    if (report.migrations.length > 0) {
      output += `## Migration Scripts\n\n`;

      report.migrations.forEach((migration, index) => {
        output += `### ${index + 1}. ${migration.type}\n\n`;
        output += `${migration.description}\n\n`;
        output += `\`\`\`javascript\n${migration.code}\n\`\`\`\n\n`;
      });
    }
  } else {
    output += `## ✅ No Changes Detected\n\n`;
  }

  if (argv.output === '-') {
    console.log(output);
  } else {
    fs.writeFileSync(argv.output, output);
    console.log(chalk.green(`Report written to ${argv.output}`));
  }
}

function filterChanges(changes, options) {
  let filtered = changes;

  if (options.breakingOnly) {
    filtered = filtered.filter(c => c.isBreaking);
  }

  const severityLevels = ['error', 'warning', 'info'];
  const minSeverity = severityLevels.indexOf(options.severity);
  const filteredSeverities = severityLevels.slice(0, minSeverity + 1);

  return filtered.filter(c => filteredSeverities.includes(c.severity));
}

main();
