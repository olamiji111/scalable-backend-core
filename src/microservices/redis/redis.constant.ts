// redis.constant.ts

export const REDIS = {
    DEFAULT_URL: process.env.REDIS_URL || 'redis://localhost:6379',

    // Common keys for caching
    KEYS: {
        USER_PREFIX: 'user:',
        SESSION_PREFIX: 'session:',
        RATE_LIMIT_PREFIX: 'rate_limit:',
    },

    // Pub/Sub channels
    CHANNELS: {
        SIGNUP_SUCCESS: 'signup.success',
        SIGNUP_BLOCKED: 'signup.blocked',
        USER_LOGGED_IN: 'user.logged_in',
    },

    // Default TTLs in seconds
    TTL: {
        CACHE_DEFAULT: 3600, // 1 hour
        SESSION_DEFAULT: 3600,
        RATE_LIMIT_DEFAULT: 60, // 1 minute
    },
};
