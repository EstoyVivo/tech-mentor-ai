import type { JSONSchema } from './providers/types.ts';

/** Validador mínimo de JSON Schema para las entradas de herramientas. Devuelve la lista de errores. */
export function validate(schema: JSONSchema, value: unknown, path = 'input'): string[] {
  const errors: string[] = [];
  const t = schema.type;
  if (value === undefined || value === null) return [`${path}: valor requerido`];
  if (t === 'object') {
    if (typeof value !== 'object' || Array.isArray(value)) return [`${path}: se esperaba un objeto`];
    const obj = value as Record<string, unknown>;
    for (const r of schema.required ?? []) if (obj[r] === undefined || obj[r] === null) errors.push(`${path}.${r}: requerido`);
    for (const [k, v] of Object.entries(obj)) {
      const s = schema.properties?.[k];
      if (!s) {
        if (schema.additionalProperties === false) errors.push(`${path}.${k}: propiedad no permitida`);
        continue;
      }
      if (v === undefined || v === null) continue;
      errors.push(...validate(s, v, `${path}.${k}`));
    }
    return errors;
  }
  if (t === 'array') {
    if (!Array.isArray(value)) return [`${path}: se esperaba un array`];
    if (schema.items) value.forEach((v, i) => errors.push(...validate(schema.items!, v, `${path}[${i}]`)));
    return errors;
  }
  if (t === 'string' && typeof value !== 'string') return [`${path}: se esperaba texto`];
  if ((t === 'integer' || t === 'number') && typeof value !== 'number') return [`${path}: se esperaba un número`];
  if (t === 'integer' && !Number.isInteger(value)) return [`${path}: se esperaba un entero`];
  if (t === 'boolean' && typeof value !== 'boolean') return [`${path}: se esperaba booleano`];
  if (schema.enum && !schema.enum.includes(value as string | number)) errors.push(`${path}: debe ser uno de ${schema.enum.join(', ')}`);
  if (typeof value === 'number') {
    if (schema.minimum !== undefined && value < schema.minimum) errors.push(`${path}: mínimo ${schema.minimum}`);
    if (schema.maximum !== undefined && value > schema.maximum) errors.push(`${path}: máximo ${schema.maximum}`);
  }
  return errors;
}
