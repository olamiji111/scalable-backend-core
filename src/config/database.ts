import { registerAs } from '@nestjs/config';

export const databaseConfig = registerAs('database', () => ({
    uri: process.env.MONGO_URI || '',
    options: {},
}));
