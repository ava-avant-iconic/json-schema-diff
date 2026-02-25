# json-schema-diff

Compare two JSON schemas and generate migration scripts for version transitions.

[![npm version](https://img.shields.io/npm/v/json-schema-diff)](https://www.npmjs.com/package/json-schema-diff)
[![GitHub license](https://img.shields.io/github/license/ava-avant-iconic/json-schema-diff)](https://github.com/ava-avant-iconic/json-schema-diff/blob/main/LICENSE)
[![npm tests](https://img.shields.io/npm/ci/json-schema-diff)](https://github.com/ava-avant-iconic/json-schema-diff)

## Features

✅ **Deep schema comparison** - Detect added/removed/modified properties
✅ **Type change detection** - Identify schema type migrations (string → number, etc.)
✅ **Migration script generation** - Auto-generate JavaScript/TypeScript migration functions
✅ **CLI interface** - Simple command-line tools for schema comparison
✅ **Programmatic API** - Use `SchemaDiffer` class in your code
✅ **Color-coded output** - Easy-to-read diff with terminal colors
✅ **Data validation** - Optional validation against new schema
✅ **Full TypeScript support** - Type definitions included

## Installation

```bash
npm install json-schema-diff
```

Or use without installation:

```bash
npx json-schema-diff
```

## Quick Start

### Compare two schemas

```bash
json-schema-diff compare old-schema.json new-schema.json
```

Output:
```
Schema Comparison
═══════════════════════════════════════════════════
  + user.email
  + user.profile.completed
  - user.password
  ~ settings.theme (dark → light)
  * user.age (string → integer)
```

### Generate migration script

```bash
json-schema-diff migrate old-schema.json new-schema.json
```

Output:
```javascript
// Auto-generated migration function
function migrate(data) {
  const result = JSON.parse(JSON.stringify(data));

  delete result['user']['password'];

  result['user']['age'] = Math.floor(Number(result['user']['age']));

  result['settings']['theme'] = "light";

  return result;
}
```

### Apply migration to data

```bash
json-schema-diff apply old-schema.json new-schema.json old-data.json
```

### Detailed diff information

```bash
json-schema-diff info old-schema.json new-schema.json
```

## Usage

### Commands

| Command | Description |
|---------|-------------|
| `compare <old> <new>` | Compare two JSON schemas with color-coded output |
| `migrate <old> <new>` | Generate migration script (JavaScript or TypeScript) |
| `apply <old> <new> <data>` | Apply migration to a data file |
| `info <old> <new>` | Show detailed diff information |

### Options

| Option | Alias | Description | Default |
|---------|---------|-------------|----------|
| `--no-color` | `-c` | Disable color output | enabled |
| `--type <type>` | `-t` | Migration script type (javascript/typescript) | javascript |
| `--validate` | `-v` | Validate output against new schema | false |
| `--forward` | `-f` | Forward migration (old → new) | true |
| `--backward` | `-b` | Backward migration (new → old) | false |

## Examples

### Basic Schema Comparison

**old-schema.json:**
```json
{
  "type": "object",
  "properties": {
    "name": { "type": "string" },
    "age": { "type": "string" },
    "email": { "type": "string" }
  },
  "required": ["name", "age", "email"]
}
```

**new-schema.json:**
```json
{
  "type": "object",
  "properties": {
    "name": { "type": "string" },
    "age": { "type": "integer" },
    "email": { "type": "string", "format": "email" },
    "profile": {
      "type": "object",
      "properties": {
        "completed": { "type": "boolean" }
      }
    }
  },
  "required": ["name", "age", "email"]
}
```

**Compare:**
```bash
json-schema-diff compare old-schema.json new-schema.json
```

**Output:**
```
Schema Comparison
═══════════════════════════════════════════════════
  + user.profile.completed
  * user.age (string → integer)
  ~ user.email (object → {"type":"string","format":"email"})
```

### TypeScript Migration Script

```bash
json-schema-diff migrate old.json new.json --type typescript
```

Output:
```typescript
// Auto-generated migration function
export function migrate(data: any): any {
  const result = JSON.parse(JSON.stringify(data));

  result['user']['age'] = Math.floor(Number(result['user']['age']));

  return result;
}
```

### Validating Migrated Data

```bash
json-schema-diff apply old.json new.json data.json --validate
```

This will apply the migration and validate the result against the new schema.

## Programmatic API

You can also use json-schema-diff as a library in your Node.js projects:

### Basic Comparison

```javascript
import { SchemaDiffer } from 'json-schema-diff';

const oldSchema = {
  type: 'object',
  properties: {
    name: { type: 'string' },
    age: { type: 'string' },
  },
};

const newSchema = {
  type: 'object',
  properties: {
    name: { type: 'string' },
    age: { type: 'integer' },
  },
};

const differ = new SchemaDiffer();
const comparison = differ.compare(oldSchema, newSchema);

console.log('Added:', comparison.added);
console.log('Removed:', comparison.removed);
console.log('Modified:', comparison.modified);
console.log('Type Changed:', comparison.typeChanged);
```

### Generate Migration Function

```javascript
const differ = new SchemaDiffer();
const migrate = differ.generateMigrationFunction(oldSchema, newSchema, {
  validateOutput: true,
  forward: true,
});

const oldData = {
  name: 'John',
  age: '30',
};

const newData = migrate(oldData);

console.log(newData);
// { name: 'John', age: 30 }
```

### Custom Migration Logic

```javascript
const differ = new SchemaDiffer();
const comparison = differ.compare(oldSchema, newSchema);

// Apply custom transformations before generating script
for (const change of comparison.typeChanged) {
  if (change.path === 'user.age' && change.newType === 'integer') {
    // Add custom validation
    console.log(`Converting age to integer with validation`);
  }
}

const migrate = differ.generateMigrationFunction(oldSchema, newSchema);
```

### Format Comparison as Text

```javascript
const comparison = differ.compare(oldSchema, newSchema);
const text = differ.formatComparison(comparison, useColors = true);
console.log(text);
```

## API Reference

### `SchemaDiffer`

Main class for schema comparison and migration generation.

#### Methods

##### `compare(oldSchema, newSchema)`

Compare two JSON schemas.

```typescript
compare(oldSchema: any, newSchema: any): SchemaComparison
```

Returns:
```typescript
interface SchemaComparison {
  added: SchemaDiff[];
  removed: SchemaDiff[];
  modified: SchemaDiff[];
  typeChanged: SchemaDiff[];
}
```

##### `generateMigrationFunction(oldSchema, newSchema, options)`

Generate a migration function.

```typescript
generateMigrationFunction(
  oldSchema: any,
  newSchema: any,
  options?: MigrationOptions
): (data: any) => any
```

Options:
```typescript
interface MigrationOptions {
  validateOutput?: boolean;
  forward?: boolean;
  throwOnUnknown?: boolean;
}
```

##### `generateMigrationScript(oldSchema, newSchema, scriptType)`

Generate a migration script as string.

```typescript
generateMigrationScript(
  oldSchema: any,
  newSchema: any,
  scriptType?: 'javascript' | 'typescript'
): string
```

##### `formatComparison(comparison, useColors)`

Format comparison as color-coded text.

```typescript
formatComparison(
  comparison: SchemaComparison,
  useColors?: boolean
): string
```

## Use Cases

### API Version Migration

Migrate data when your API schema changes between versions:

```bash
# Check what changed between v1 and v2
json-schema-diff compare api-v1-schema.json api-v2-schema.json

# Generate migration script
json-schema-diff migrate api-v1-schema.json api-v2-schema.js > migrate-v1-to-v2.js

# Apply to production data
node migrate-v1-to-v2.js production-data.json > migrated-data.json
```

### Database Schema Evolution

Track and migrate database schemas:

```javascript
const { SchemaDiffer } = require('json-schema-diff');

const db = {
  users: { schema: getCurrentUsersSchema() },
  posts: { schema: getCurrentPostsSchema() },
};

const newUsersSchema = getLatestUsersSchema();
const differ = new SchemaDiffer();

if (differ.compare(db.users.schema, newUsersSchema).typeChanged.length > 0) {
  console.log('Users schema needs migration');
  // Generate and apply migration
}
```

### Configuration Migration

Handle application configuration changes:

```bash
# Compare config schemas
json-schema-diff compare config-v1.json config-v2.json

# Generate TypeScript migration for type safety
json-schema-diff migrate config-v1.json config-v2.json --type typescript > migrateConfig.ts
```

## Best Practices

1. **Review auto-generated migrations**: Always review generated scripts before using in production
2. **Test migrations**: Run migrations on sample data first
3. **Use validation**: Enable `--validate` to catch data issues early
4. **Version control**: Keep schema versions in git for rollback
5. **Backward compatibility**: Consider maintaining both forward and backward migrations
6. **Type safety**: Use TypeScript migrations for production codebases

## Migration Guide

### Forward Migrations (old → new)

```bash
# Default: forward migration
json-schema-diff migrate old.json new.json > migrate.js
```

### Backward Migrations (new → old)

```bash
# Backward migration
json-schema-diff migrate old.json new.json --backward > migrate-back.js
```

### Rollback Strategy

Keep old schema and migration script for rollback:

```javascript
// Save migration with version
const migrationV1toV2 = generateMigration(schemaV1, schemaV2);

// Rollback: generate reverse migration
const migrationV2toV1 = generateMigration(schemaV2, schemaV1);
```

## Contributing

Contributions are welcome! Please open an issue or submit a pull request.

## License

MIT

## Support

For issues and questions, please open an issue on GitHub.
