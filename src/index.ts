import * as diff from 'diff';

export interface SchemaDiff {
  path: string;
  type: 'added' | 'removed' | 'modified' | 'type_changed';
  oldValue?: any;
  newValue?: any;
  oldType?: string;
  newType?: string;
}

export interface SchemaComparison {
  added: SchemaDiff[];
  removed: SchemaDiff[];
  modified: SchemaDiff[];
  typeChanged: SchemaDiff[];
}

export interface MigrationFunction {
  input: any;
  output: any;
}

export interface MigrationOptions {
  validateOutput?: boolean;
  forward?: boolean;
  throwOnUnknown?: boolean;
}

export class SchemaDiffer {
  /**
   * Deep compare two JSON schemas and detect differences
   */
  compare(oldSchema: any, newSchema: any): SchemaComparison {
    const result: SchemaComparison = {
      added: [],
      removed: [],
      modified: [],
      typeChanged: [],
    };

    this.diffObjects(oldSchema, newSchema, '', result);

    return result;
  }

  /**
   * Recursively diff two objects
   */
  private diffObjects(
    oldObj: any,
    newObj: any,
    path: string,
    result: SchemaComparison
  ): void {
    const oldKeys = Object.keys(oldObj || {});
    const newKeys = Object.keys(newObj || {});
    const allKeys = new Set([...oldKeys, ...newKeys]);

    for (const key of allKeys) {
      const currentPath = path ? `${path}.${key}` : key;
      const oldVal = oldObj?.[key];
      const newVal = newObj?.[key];

      if (oldVal === undefined && newVal !== undefined) {
        result.added.push({
          path: currentPath,
          type: 'added',
          newValue: newVal,
        });
      } else if (oldVal !== undefined && newVal === undefined) {
        result.removed.push({
          path: currentPath,
          type: 'removed',
          oldValue: oldVal,
        });
      } else if (this.isEqual(oldVal, newVal)) {
        continue;
      } else {
        const oldType = this.getType(oldVal);
        const newType = this.getType(newVal);

        if (oldType !== newType && this.isPrimitiveTypeChange(oldType, newType)) {
          result.typeChanged.push({
            path: currentPath,
            type: 'type_changed',
            oldValue: oldVal,
            newValue: newVal,
            oldType,
            newType,
          });
        } else if (typeof oldVal === 'object' && typeof newVal === 'object') {
          this.diffObjects(oldVal, newVal, currentPath, result);
        } else {
          result.modified.push({
            path: currentPath,
            type: 'modified',
            oldValue: oldVal,
            newValue: newVal,
          });
        }
      }
    }
  }

  /**
   * Get JSON Schema type of a value
   */
  private getType(value: any): string {
    if (value === null) return 'null';
    if (Array.isArray(value)) return 'array';
    if (typeof value === 'object' && typeof value !== null) return 'object';
    return typeof value;
  }

  /**
   * Check if this is a primitive type change (not object/array nesting)
   */
  private isPrimitiveTypeChange(oldType: string, newType: string): boolean {
    const primitives = ['string', 'number', 'boolean', 'null', 'integer'];
    return primitives.includes(oldType) || primitives.includes(newType);
  }

  /**
   * Deep equality check
   */
  private isEqual(a: any, b: any): boolean {
    if (a === b) return true;
    if (typeof a !== typeof b) return false;
    if (a === null || b === null) return a === b;
    if (Array.isArray(a) && Array.isArray(b)) {
      if (a.length !== b.length) return false;
      return a.every((item, i) => this.isEqual(item, b[i]));
    }
    if (typeof a === 'object' && typeof b === 'object') {
      const keysA = Object.keys(a);
      const keysB = Object.keys(b);
      if (keysA.length !== keysB.length) return false;
      return keysA.every((key) => this.isEqual(a[key], b[key]));
    }
    return false;
  }

  /**
   * Generate a migration function to transform old data to new schema format
   */
  generateMigrationFunction(
    oldSchema: any,
    newSchema: any,
    options: MigrationOptions = {}
  ): (data: any) => any {
    const comparison = this.compare(oldSchema, newSchema);

    return (data: any): any => {
      const result = this.applyMigration(data, comparison, options);

      if (options.validateOutput) {
        this.validateAgainstSchema(result, newSchema);
      }

      return result;
    };
  }

  /**
   * Apply migration rules to data
   */
  private applyMigration(data: any, comparison: SchemaComparison, options: MigrationOptions): any {
    if (data === undefined || data === null) return data;

    let result = JSON.parse(JSON.stringify(data));

    // Handle removed properties (throw if configured)
    for (const removal of comparison.removed) {
      this.removeProperty(result, removal.path);
    }

    // Handle type changes
    for (const change of comparison.typeChanged) {
      this.applyTypeChange(result, change, options);
    }

    // Handle modifications
    for (const mod of comparison.modified) {
      this.setProperty(result, mod.path, mod.newValue);
    }

    // Note: Added properties are not added to existing data
    // They would need to be provided via migration hooks or defaults

    return result;
  }

  /**
   * Apply type conversion
   */
  private applyTypeChange(data: any, change: SchemaDiff, options: MigrationOptions): void {
    const value = this.getProperty(data, change.path);
    if (value === undefined) return;

    const converted = this.convertType(value, change.newType!, options);
    this.setProperty(data, change.path, converted);
  }

  /**
   * Convert value to new type
   */
  private convertType(value: any, targetType: string, options: MigrationOptions): any {
    const currentType = typeof value;

    if (currentType === targetType) return value;
    if (targetType === 'string') return String(value);
    if (targetType === 'number' || targetType === 'integer') {
      const num = Number(value);
      if (isNaN(num)) return value;
      return targetType === 'integer' ? Math.floor(num) : num;
    }
    if (targetType === 'boolean') return Boolean(value);

    // Can't safely convert object/array
    return value;
  }

  /**
   * Get nested property by path
   */
  private getProperty(obj: any, path: string): any {
    const keys = path.split('.');
    let current = obj;
    for (const key of keys) {
      if (current === undefined || current === null) return undefined;
      if (Array.isArray(current)) {
        current = current[parseInt(key, 10)];
      } else {
        current = current[key];
      }
    }
    return current;
  }

  /**
   * Set nested property by path
   */
  private setProperty(obj: any, path: string, value: any): void {
    const keys = path.split('.');
    let current = obj;
    for (let i = 0; i < keys.length - 1; i++) {
      const key = keys[i];
      if (current[key] === undefined) {
        current[key] = {};
      }
      current = current[key];
    }
    current[keys[keys.length - 1]] = value;
  }

  /**
   * Remove nested property by path
   */
  private removeProperty(obj: any, path: string): void {
    const keys = path.split('.');
    let current = obj;
    for (let i = 0; i < keys.length - 1; i++) {
      const key = keys[i];
      if (current[key] === undefined) return;
      current = current[key];
    }
    delete current[keys[keys.length - 1]];
  }

  /**
   * Validate data against schema (basic validation)
   */
  private validateAgainstSchema(data: any, schema: any): void {
    // Basic type validation based on schema properties
    if (!schema || !schema.properties) return;

    for (const [key, propSchema] of Object.entries(schema.properties)) {
      const value = data?.[key];

      if (value === undefined) {
        if (schema.required?.includes(key)) {
          throw new Error(`Validation error: required property '${key}' is missing`);
        }
        continue;
      }

      const propType = (propSchema as any).type;
      const valueType = Array.isArray(value) ? 'array' : typeof value;

      if (propType === 'integer' && valueType !== 'number') {
        throw new Error(`Validation error: '${key}' should be integer`);
      }
      if (propType && valueType !== propType && valueType !== 'array') {
        throw new Error(`Validation error: '${key}' should be ${propType}`);
      }
    }
  }

  /**
   * Generate a text-based migration script
   */
  generateMigrationScript(
    oldSchema: any,
    newSchema: any,
    scriptType: 'javascript' | 'typescript' = 'javascript'
  ): string {
    const comparison = this.compare(oldSchema, newSchema);
    const script: string[] = [];

    if (scriptType === 'javascript') {
      script.push('// Auto-generated migration function');
      script.push('function migrate(data) {');
    } else {
      script.push('// Auto-generated migration function');
      script.push('export function migrate(data: any): any {');
    }

    script.push('  const result = JSON.parse(JSON.stringify(data));');
    script.push('');

    // Add transformations for each change
    for (const change of [...comparison.removed, ...comparison.typeChanged, ...comparison.modified]) {
      const line = this.generateTransformLine(change, scriptType);
      if (line) script.push(line);
    }

    script.push('');
    script.push('  return result;');
    script.push('}');

    return script.join('\n');
  }

  /**
   * Generate transformation line for migration script
   */
  private generateTransformLine(change: SchemaDiff, scriptType: string): string {
    const { path, type, newValue, newType } = change;

    if (type === 'removed') {
      const typeSuffix = scriptType === 'typescript' ? ': any' : '';
      return `  delete result${this.generatePropertyAccessor(path)};`;
    }

    if (type === 'type_changed' && newType) {
      const typeSuffix = scriptType === 'typescript' ? ': any' : '';
      const convertedValue = this.generateTypeConversion(newType, scriptType);
      return `  result${this.generatePropertyAccessor(path)} = ${convertedValue};`;
    }

    if (type === 'modified' && newValue !== undefined) {
      const valueLiteral = typeof newValue === 'string' ? `"${newValue}"` : String(newValue);
      return `  result${this.generatePropertyAccessor(path)} = ${valueLiteral};`;
    }

    return '';
  }

  /**
   * Generate property accessor string
   */
  private generatePropertyAccessor(path: string): string {
    const parts = path.split('.');
    if (parts.length === 1) {
      return `['${parts[0]}']`;
    }
    return parts.map((p) => `['${p}']`).join('');
  }

  /**
   * Generate type conversion code
   */
  private generateTypeConversion(targetType: string, scriptType: string): string {
    const accessor = this.generatePropertyAccessor('value');

    if (targetType === 'string') {
      return `String(${accessor})`;
    }
    if (targetType === 'number') {
      return `Number(${accessor})`;
    }
    if (targetType === 'integer') {
      return `Math.floor(Number(${accessor}))`;
    }
    if (targetType === 'boolean') {
      return `Boolean(${accessor})`;
    }
    return accessor;
  }

  /**
   * Format comparison as readable text with colors
   */
  formatComparison(comparison: SchemaComparison, useColors: boolean = true): string {
    const lines: string[] = [];

    if (comparison.added.length > 0) {
      const prefix = useColors ? '\x1b[32m+\x1b[0m' : '+';
      lines.push(`${this.formatChanges(comparison.added, prefix, 'green')}`);
    }

    if (comparison.removed.length > 0) {
      const prefix = useColors ? '\x1b[31m-\x1b[0m' : '-';
      lines.push(`${this.formatChanges(comparison.removed, prefix, 'red')}`);
    }

    if (comparison.modified.length > 0) {
      const prefix = useColors ? '\x1b[33m~\x1b[0m' : '~';
      lines.push(`${this.formatChanges(comparison.modified, prefix, 'yellow')}`);
    }

    if (comparison.typeChanged.length > 0) {
      const prefix = useColors ? '\x1b[35m*\x1b[0m' : '*';
      lines.push(`${this.formatChanges(comparison.typeChanged, prefix, 'magenta')}`);
    }

    return lines.join('\n');
  }

  /**
   * Format changes list
   */
  private formatChanges(changes: SchemaDiff[], prefix: string, colorName: string): string {
    const lines: string[] = [];
    const colorCode: Record<string, string> = {
      green: '32',
      red: '31',
      yellow: '33',
      magenta: '35',
    };

    for (const change of changes) {
      const color = `\x1b[${colorCode[colorName]}m`;
      const reset = '\x1b[0m';
      lines.push(
        `  ${color}${prefix} ${change.path}${reset}` +
          (change.oldType !== undefined && change.newType !== undefined
            ? ` ${color}(${change.oldType} → ${change.newType})${reset}`
            : '')
      );
    }

    return lines.join('\n');
  }
}

export default SchemaDiffer;
