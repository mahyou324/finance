import { Request, Response, NextFunction } from 'express';

type ValidationRule = {
  field: string;
  type: 'string' | 'number' | 'boolean' | 'email' | 'object' | 'array';
  required?: boolean;
  min?: number;
  max?: number;
  message?: string;
};

export function validate(rules: ValidationRule[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const errors: string[] = [];
    for (const rule of rules) {
      const value = req.body[rule.field];
      if (rule.required && (value === undefined || value === null || value === '')) {
        errors.push(rule.message || `Le champ "${rule.field}" est requis`);
        continue;
      }
      if (value === undefined || value === null) continue;
      if (rule.type === 'email') {
        const emailRegex = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*\.[a-zA-Z]{2,}$/;
        if (!emailRegex.test(String(value))) {
          errors.push(rule.message || `Le champ "${rule.field}" doit être un email valide`);
        }
      }
      if (rule.type === 'string' && typeof value !== 'string') {
        errors.push(rule.message || `Le champ "${rule.field}" doit être une chaîne`);
      }
      if (rule.type === 'number' && (typeof value !== 'number' || isNaN(value))) {
        errors.push(rule.message || `Le champ "${rule.field}" doit être un nombre`);
      }
      if (typeof value === 'string' && rule.min !== undefined && value.length < rule.min) {
        errors.push(rule.message || `Le champ "${rule.field}" doit contenir au moins ${rule.min} caractères`);
      }
    }
    if (errors.length > 0) {
      res.status(400).json({ success: false, error: errors.join('; ') });
      return;
    }
    next();
  };
}

export function asyncHandler(fn: (req: Request, res: Response, next: NextFunction) => Promise<any>) {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}
