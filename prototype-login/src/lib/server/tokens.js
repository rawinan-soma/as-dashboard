import crypto from 'node:crypto';
export const newToken = () => crypto.randomBytes(20).toString('base64url');
export const hashToken = (t) => crypto.createHash('sha256').update(t).digest('hex');
