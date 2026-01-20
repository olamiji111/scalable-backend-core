import { registerAs } from '@nestjs/config';

export const arcjetConfig = registerAs('arcjet', () => ({
  key: process.env.ARCJET_KEY || '',
  mode: (process.env.ARCJET_MODE ?? 'LIVE') as 'LIVE' | 'DRY_RUN',
}));
