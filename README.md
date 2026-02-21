# json-schema-diff

Schema comparison tool with breaking change detection and migration script generation.

## Features

- 🔍 **Deep Schema Comparison**: Detects all changes between two JSON schemas
- 🚨 **Breaking Change Detection**: Identifies potentially breaking API changes
- 📜 **Migration Script Generation**: Auto-generates code snippets for handling schema changes
- 📊 **Multiple Output Formats**: Text, JSON, and Markdown reports
- 🎯 **Granular Filtering**: Filter by severity, breaking changes only
- 🛡️ **Type Safety**: Analyzes type narrowing/widening for breaking changes

## Installation

### Global Installation

```bash
npm install -g json-schema-diff
```

### Local Installation

```bash
npm install --save-dev json-schema-diff
```

## Usage

### Basic Usage

```bash
# Compare two schema files
json-schema-diff schema-v1.json schema-v2.json

# Compare with custom names
json-schema-diff old-schema.json new-schema.json
```

### Advanced Options

```bash
# Output as JSON
json-schema-diff --format json schema-v1.json schema-v2.json > diff.json

# Output as Markdown
json-schema-diff --format markdown schema-v1.json schema-v2.json > diff.md

# Only show breaking changes
json-schema-diff --breaking-only schema-v1.json schema-v2.json

# Filter by severity (error, warning, info)
json-schema-diff --severity error schema-v1.json schema-v2.json

# Save report to file
json-schema-diff --output report.txt schema-v1.json schema-v2.json

# Skip migration script generation
json-schema-diff --no-migrations schema-v1.json schema-v2.json
```

### CLI Options

| Option | Alias | Description | Default |
|---------|----------|-------------|---------|
| `--format, -f` | Output format (text, json, markdown) | `text` |
| `--output, -o` | Write report to file | `-` (stdout) |
| `--breaking-only, -b` | Only show breaking changes | `false` |
| `--severity, -s` | Minimum severity (error, warning, info) | `info` |
| `--no-migrations` | Skip migration script generation | `false` |

## Breaking Change Detection

The tool detects the following as breaking changes:

### Type Changes

- **Number to String**: `42` → `"42"`
- **String to Number**: `"42"` → `42`
- **Boolean to String**: `true` → `"true"`
- **Boolean to Number**: `true` → `1`
- **Any to Null**: any value → `null`
- **Null to Any**: `null` → any value

### Required Field Removal

When a field marked as `required` in the schema is removed, it's flagged as breaking.

### Type Widening

When a type becomes more permissive (e.g., `string` → `any`), it's flagged as breaking.

**Not Breaking**: Type narrowing (e.g., `any` → `string`)

## Example Schemas

### schema-v1.json

```json
{
  "type": "object",
  "properties": {
    "name": {
      "type": "string"
    },
    "age": {
      "type": "number"
    },
    "active": {
      "type": "boolean"
    }
  },
  "required": ["name", "age"]
}
```

### schema-v2.json

```json
{
  "type": "object",
  "properties": {
    "name": {
      "type": "string"
    },
    "age": {
      "type": "string"
    },
    "email": {
      "type": "string"
    }
  },
  "required": ["name", "email"]
}
```

### Diff Output

```
🔍 json-schema-diff v1.0.0
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

📊 Summary
Comparing: schema-v1.json → schema-v2.json

  Added: 1
  Removed: 1
  Changed: 1
  Breaking: 2

📋 Changes

1. 🔄 changed
   ❌ BREAKING
   Changed field "age" from 30 to "30"
   Path: age

2. ➖ removed
   ❌ BREAKING
   Removed field "active" (required field - breaking change)
   Path: age.active

3. ➕ added
   ℹ️ INFO
   Added field "email"
   Path: properties.email

📜 Migration Scripts

1. type-conversion
   Type change for "age": number to string
   // Convert string to number
   const ageAsNumber = Number(age);

2. deprecation
   Field "active" was removed
   // Handle removal of "active" field
   // Consider migrating to alternative or removing from database
```

## Output Formats

### Text Output (Default)

Human-readable format with colored output and emoji indicators for quick scanning.

### JSON Output

Machine-readable JSON for integration with CI/CD or other tools:

```json
{
  "tool": "json-schema-diff",
  "version": "1.0.0",
  "timestamp": "2024-02-22T00:00:00.000Z",
  "from": "schema-v1.json",
  "to": "schema-v2.json",
  "summary": {
    "added": 1,
    "removed": 1,
    "changed": 1,
    "breaking": 2
  },
  "changes": [...],
  "migrations": [...]
}
```

### Markdown Output

Formatted Markdown for documentation and GitHub pull requests:

```markdown
# Schema Diff Report

**Tool:** json-schema-diff v1.0.0
**Timestamp:** 2024-02-22T00:00:00.000Z
**Comparing:** `schema-v1.json` → `schema-v2.json`

## Summary

- **Added:** 1
- **Removed:** 1
- **Changed:** 1
- **Breaking:** 2

## Changes

### 1. changed
...
```

## CI/CD Integration

### GitHub Actions Example

```yaml
name: Schema Diff
on: [pull_request]

jobs:
  schema-diff:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - name: Install json-schema-diff
        run: npm install -g json-schema-diff
      - name: Compare schemas
        run: |
          json-schema-diff \
            --format json \
            --severity error \
            --output schema-diff.json \
            schema-v1.json schema-v2.json
      - name: Upload diff report
        uses: actions/upload-artifact@v3
        with:
          name: schema-diff
          path: schema-diff.json
```

### GitLab CI Example

```yaml
schema_diff:
  stage: test
  image: node:18
  script:
    - npm install -g json-schema-diff
    - json-schema-diff --format json schema-v1.json schema-v2.json > diff.json
  artifacts:
    paths:
      - diff.json
    when: always
```

## Migration Scripts

The tool generates code snippets for handling schema changes:

### Type Conversions

```javascript
// Convert string to number
const ageAsNumber = Number(age);

// Convert boolean to string
const activeAsString = active ? 'true' : 'false';
```

### Deprecations

```javascript
// Handle removal of "active" field
// Consider migrating to alternative or removing from database
```

### Array Modifications

```javascript
// Review array changes at "items"
```

## Limitations

- Nested object comparisons are path-based, not semantic
- Complex schema validation (anyOf, oneOf, allOf) are not analyzed semantically
- Migration scripts are code snippets that need review and adaptation

## Contributing

Contributions welcome! Please read our contributing guidelines.

## License

MIT © AVA

## Support

- 🐛 [Report bugs](https://github.com/ava-avant-iconic/json-schema-diff/issues)
- 💡 [Feature requests](https://github.com/ava-avant-iconic/json-schema-diff/issues)
- 📖 [Documentation](https://github.com/ava-avant-iconic/json-schema-diff#readme)
