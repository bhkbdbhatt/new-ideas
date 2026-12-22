export class ValidationError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ValidationError';
  }
}

export class ForbiddenError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ForbiddenError';
  }
}

const ID = /^[A-Za-z0-9_-]{1,64}$/;
const DATE = /^\d{4}-\d\d-\d\d$/;

export function checkDate(value, label) {
  if (typeof value !== 'string' || !DATE.test(value) ||
      new Date(value).toISOString().slice(0, 10) !== value)
    throw new ValidationError(`${label} must be a valid YYYY-MM-DD date.`);
  return value;
}

export function checkId(value, label) {
  if (typeof value !== 'string' || !ID.test(value))
    throw new ValidationError(`${label} must be 1-64 letters, digits, _ or -.`);
  return value;
}

export function fields(input, spec) {
  if (!input || typeof input !== 'object' || Array.isArray(input))
    throw new ValidationError('Expected a JSON object.');
  const out = {};
  for (const [key, rule] of Object.entries(spec)) {
    if (!(key in input) || input[key] === null || input[key] === undefined) {
      if (rule.required) throw new ValidationError(`${key} is required.`);
      if (input[key] === null) out[key] = null;
      continue;
    }
    const value = input[key];
    switch (rule.type) {
      case 'id': out[key] = checkId(value, key); break;
      case 'date': out[key] = checkDate(value, key); break;
      case 'bool':
        if (typeof value !== 'boolean') throw new ValidationError(`${key} must be true or false.`);
        out[key] = value; break;
      case 'int':
        if (!Number.isSafeInteger(value) || value < (rule.min ?? 0) || value > (rule.max ?? 1e9))
          throw new ValidationError(`${key} must be a whole number in range.`);
        out[key] = value; break;
      case 'enum':
        if (!rule.values.includes(value)) throw new ValidationError(`${key} is not an allowed value.`);
        out[key] = value; break;
      case 'text': {
        if (typeof value !== 'string') throw new ValidationError(`${key} must be text.`);
        const text = value.trim();
        if (text.length > (rule.max ?? 2000)) throw new ValidationError(`${key} is too long.`);
        if (rule.required && !text) throw new ValidationError(`${key} is required.`);
        out[key] = text || null;
        break;
      }
    }
  }
  const allowed = new Set([...Object.keys(spec)]);
  for (const key of Object.keys(input)) {
    if (!allowed.has(key)) throw new ValidationError(`Unknown field: ${key}.`);
  }
  return out;
}

export function patchFields(input, spec, current) {
  if (!input || typeof input !== 'object' || Array.isArray(input))
    throw new ValidationError('Expected a JSON object.');
  if (!Object.keys(input).length) throw new ValidationError('No fields to update.');
  return { ...current, ...fields(input, spec) };
}
