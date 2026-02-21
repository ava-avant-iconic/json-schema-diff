const deepDiff = require('deep-diff');
const fs = require('fs');
const path = require('path');

/**
 * SchemaDiff - Main class for JSON Schema comparison
 */
class SchemaDiff {
  constructor(options = {}) {
    this.detectBreaking = options.detectBreaking !== false;
    this.generateMigrations = options.generateMigrations !== false;
    this.report = {
      tool: 'json-schema-diff',
      version: require('../package').version,
      timestamp: new Date().toISOString(),
      from: '',
      to: '',
      summary: {
        added: 0,
        removed: 0,
        changed: 0,
        breaking: 0
      },
      changes: [],
      migrations: []
    };
  }

  /**
   * Compare two JSON schemas
   */
  compare(fromSchema, toSchema, fromName = 'from', toName = 'to') {
    this.report.from = fromName;
    this.report.to = toName;

    const from = typeof fromSchema === 'string' ? this.loadSchema(fromSchema) : fromSchema;
    const to = typeof toSchema === 'string' ? this.loadSchema(toSchema) : toSchema;

    const diffs = deepDiff(from, to);

    diffs.forEach(diff => {
      const change = this.analyzeChange(diff, fromName, toName);
      if (change) {
        this.report.changes.push(change);
        this.updateSummary(change);
      }
    });

    if (this.generateMigrations) {
      this.report.migrations = this.generateMigrationScripts(from, to);
    }

    return this.report;
  }

  /**
   * Load schema from file
   */
  loadSchema(filePath) {
    try {
      const content = fs.readFileSync(filePath, 'utf8');
      return JSON.parse(content);
    } catch (error) {
      throw new Error(`Failed to load schema from ${filePath}: ${error.message}`);
    }
  }

  /**
   * Analyze a change and determine if it's breaking
   */
  analyzeChange(diff, fromName, toName) {
    const change = {
      kind: diff.kind,
      path: this.formatPath(diff.path),
      isBreaking: false,
      severity: 'info',
      description: ''
    };

    switch (diff.kind) {
      case 'N':
        change.kind = 'added';
        change.severity = 'info';
        change.description = `Added field "${this.getLastKey(diff.path)}"`;
        break;

      case 'D':
        change.kind = 'removed';
        change.isBreaking = this.detectBreaking && this.isRequiredField(diff.path, diff.lhs);
        change.severity = change.isBreaking ? 'error' : 'warning';
        change.description = `Removed field "${this.getLastKey(diff.path)}"${change.isBreaking ? ' (required field - breaking change)' : ''}`;
        break;

      case 'E':
        change.kind = 'changed';
        change.oldValue = diff.lhs;
        change.newValue = diff.rhs;
        change.isBreaking = this.detectBreaking && this.isBreakingTypeChange(diff.lhs, diff.rhs, diff.path);
        change.severity = change.isBreaking ? 'error' : 'info';
        change.description = `Changed field "${this.getLastKey(diff.path)}" from ${this.formatValue(diff.lhs)} to ${this.formatValue(diff.rhs)}`;
        break;

      case 'A':
        // Array changes
        change.kind = 'array-change';
        change.isBreaking = this.detectBreaking && this.isArrayRemoval(diff);
        change.severity = change.isBreaking ? 'error' : 'info';
        const action = diff.index !== undefined ? 'at index' : '';
        change.description = `Array change at "${this.getLastKey(diff.path)}" ${action}`;
        break;

      default:
        return null;
    }

    return change;
  }

  /**
   * Check if a field path refers to a required field
   */
  isRequiredField(path, fromSchema) {
    if (!fromSchema || typeof fromSchema !== 'object') return false;

    const key = this.getLastKey(path);
    // Navigate to parent object
    let current = fromSchema;
    for (let i = 0; i < path.length - 1; i++) {
      if (typeof current === 'object' && current[path[i]] !== undefined) {
        current = current[path[i]];
      } else {
        return false;
      }
    }

    // Check if parent has required array and contains this key
    return typeof current === 'object' &&
           Array.isArray(current.required) &&
           current.required.includes(key);
  }

  /**
   * Check if a type change is breaking
   */
  isBreakingTypeChange(oldValue, newValue, path) {
    const oldType = this.getValueType(oldValue);
    const newType = this.getValueType(newValue);

    // Narrowing type is not breaking (e.g., number -> number|string)
    if (this.isTypeNarrowing(oldType, newType)) {
      return false;
    }

    // Widening type is breaking (e.g., number -> any)
    if (this.isTypeWidening(oldType, newType)) {
      return true;
    }

    // Specific breaking type changes
    const breakingChanges = [
      ['number', 'string'],
      ['string', 'number'],
      ['boolean', 'string'],
      ['boolean', 'number'],
      ['null', 'any'],
      ['any', 'null'],
    ];

    return breakingChanges.some(pair =>
      pair[0] === oldType && pair[1] === newType
    );
  }

  /**
   * Check if new type is a narrowing of old type
   */
  isTypeNarrowing(oldType, newType) {
    if (oldType === 'any') return true;
    if (newType === 'any') return false;

    const typeHierarchy = {
      'string': ['any'],
      'number': ['any'],
      'boolean': ['any'],
      'null': ['any'],
      'array': ['any'],
      'object': ['any']
    };

    return typeHierarchy[newType]?.includes(oldType);
  }

  /**
   * Check if new type is a widening of old type
   */
  isTypeWidening(oldType, newType) {
    return this.isTypeNarrowing(newType, oldType);
  }

  /**
   * Check if array change is a removal
   */
  isArrayRemoval(diff) {
    return diff.item && diff.item.kind === 'D';
  }

  /**
   * Get value type for comparison
   */
  getValueType(value) {
    if (value === null) return 'null';
    if (Array.isArray(value)) return 'array';
    if (typeof value === 'object') return 'object';
    return typeof value;
  }

  /**
   * Get last key from a path array
   */
  getLastKey(path) {
    if (!path || path.length === 0) return '';
    return path[path.length - 1];
  }

  /**
   * Format a path array to a string
   */
  formatPath(path) {
    return path.length > 0 ? path.join('.') : 'root';
  }

  /**
   * Format a value for display
   */
  formatValue(value) {
    if (value === null) return 'null';
    if (typeof value === 'string') return `"${value}"`;
    if (typeof value === 'object') return JSON.stringify(value).slice(0, 50) + '...';
    return String(value);
  }

  /**
   * Update summary counts
   */
  updateSummary(change) {
    if (change.kind === 'added') {
      this.report.summary.added++;
    } else if (change.kind === 'removed') {
      this.report.summary.removed++;
    } else if (change.kind === 'changed' || change.kind === 'array-change') {
      this.report.summary.changed++;
    }

    if (change.isBreaking) {
      this.report.summary.breaking++;
    }
  }

  /**
   * Generate migration scripts for schema changes
   */
  generateMigrationScripts(fromSchema, toSchema) {
    const migrations = [];

    this.report.changes.forEach(change => {
      if (change.isBreaking || change.kind === 'changed') {
        const script = this.generateMigration(change, fromSchema);
        if (script) {
          migrations.push(script);
        }
      }
    });

    return migrations;
  }

  /**
   * Generate a single migration script
   */
  generateMigration(change, fromSchema) {
    const key = this.getLastKey(change.path.split('.'));

    switch (change.kind) {
      case 'removed':
        return {
          type: 'deprecation',
          description: `Field "${key}" was removed`,
          code: `// Handle removal of "${key}" field\n// Consider migrating to alternative or removing from database`
        };

      case 'changed':
        return this.generateTypeMigration(change, key);

      case 'array-change':
        return {
          type: 'array-modification',
          description: `Array structure changed at "${key}"`,
          code: `// Review array changes at "${key}"`
        };

      default:
        return null;
    }
  }

  /**
   * Generate type migration code
   */
  generateTypeMigration(change, key) {
    const oldType = this.getValueType(change.oldValue);
    const newType = this.getValueType(change.newValue);

    const migrations = {
      'number->string': `// Convert number to string\nconst ${key}AsString = String(${key});`,
      'string->number': `// Convert string to number\nconst ${key}AsNumber = Number(${key});`,
      'boolean->string': `// Convert boolean to string\nconst ${key}AsString = ${key} ? 'true' : 'false';`,
      'boolean->number': `// Convert boolean to number\nconst ${key}AsNumber = ${key} ? 1 : 0;`
    };

    const typeChange = `${oldType}->${newType}`;
    if (migrations[typeChange]) {
      return {
        type: 'type-conversion',
        description: `Type change for "${key}": ${oldType} to ${newType}`,
        code: migrations[typeChange]
      };
    }

    return {
      type: 'generic-change',
      description: `Value changed for "${key}"`,
      code: `// Handle change for "${key}" from ${oldType} to ${newType}`
    };
  }
}

module.exports = SchemaDiff;
