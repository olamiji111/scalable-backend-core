import {
    Injectable,
    Logger,
    OnModuleInit,
    OnModuleDestroy,
} from '@nestjs/common';
import Redis, { Redis as IORedisClient } from 'ioredis';
import { REDIS } from './redis.constant';

type KafkaEventType =
    | 'USER_SIGNED_UP'
    | 'USER_LOGGED_IN'
    | 'USER_BLOCKED'
    | (string & {});

interface UserEventPayload {
    userId: string;
    email?: string;
}
interface KafkaEvent<T = UserEventPayload> {
    type: KafkaEventType;
    payload: T;
}

@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
    private readonly logger = new Logger(RedisService.name);

    private client!: IORedisClient;
    private publisher!: IORedisClient;
    private subscriber!: IORedisClient;

    /* ----------------------------------
       Lifecycle hooks for redis clients
    -----------------------------------*/

    async onModuleInit() {
        try {
            const url = REDIS.DEFAULT_URL;

            // Standard client (caching , sessions. e.t.c)
            this.client = new Redis(url);

            //Publisher client (pub, sub pattern)
            this.publisher = new Redis(url);
            this.subscriber = new Redis(url);

            //Error Logging
            [this.client, this.publisher, this.subscriber].forEach((c) =>
                c.on('error', (err) => this.logger.error('Redis error', err)),
            );

            //Optional: ready event logging
            await Promise.all([
                new Promise<void>((res) => this.client.once('ready', res)),
                new Promise<void>((res) => this.publisher.once('ready', res)),
                new Promise<void>((res) => this.subscriber.once('ready', res)),
            ]);

            const pong = await this.client.ping();

            this.logger.log(`Redis (ioredis) connected successfully: ${pong}`);

            console.log('Redis is ready! PING returned:', pong);
        } catch (error) {
            this.logger.error('Redis conncetion failed', error);
            throw error;
        }
    }

    async onModuleDestroy() {
        await Promise.all([
            this.client?.quit(),
            this.publisher?.quit(),
            this.subscriber?.quit(),
        ]);
        this.logger.log('Redis (ioredis) closed successfully');
    }
    /* ------Core access (for BullMQ or direct commands)--------*/
    getClient(): IORedisClient {
        return this.client;
    }

    /* ------------- caching helpers ----------*/
    async setCache<T>(key: string, value: T, ttlSeconds?: number) {
        const payload = JSON.stringify(value);
        if (ttlSeconds) {
            await this.client.set(key, payload, 'EX', ttlSeconds);
        } else {
            await this.client.set(key, payload);
        }
    }

    async getCache<T>(key: string): Promise<T | null> {
        const value = await this.client.get(key);
        return value ? (JSON.parse(value) as T) : null;
    }

    async delCache(key: string): Promise<void> {
        await this.client.del(key);
    }

    /* ------------- Session Storage  ----------*/
    async setSession(
        sessionId: string,
        data: Record<string, any>,
        ttlSeconds: 3600,
    ) {
        const key = `session:${sessionId}`;
        await this.client.hset(key, data);
        await this.client.expire(key, ttlSeconds);
    }

    async getSession(sessionId: string): Promise<Record<string, string> | null> {
        return this.client
            .hgetall(`session:${sessionId}`)
            .then((data) => (Object.keys(data).length ? data : null));
    }

    async delSession(sessionId: string): Promise<void> {
        await this.client.del(`session:${sessionId}`);
    }

    /* ------------- Atomic counters (rate limits , metrics)  ----------*/
    async increment(key: string, ttlSeconds: number): Promise<number> {
        const count = await this.client.incr(key);
        if (ttlSeconds && count === 1) {
            await this.client.expire(key, ttlSeconds);
        }
        return count;
    }

    /* ------------- Pub/Sub for real time events  ----------*/
    async publish(channel: string, payload: unknown) {
        await this.publisher.publish(channel, JSON.stringify(payload));
    }

    async subscribe<T>(channel: string, handler: (message: T) => void) {
        try {
            await this.subscriber.subscribe(channel);

            this.subscriber.on(
                'message',
                (receivedChannel: string, message: string) => {
                    if (receivedChannel !== channel) return;

                    let parsed: T;
                    try {
                        parsed = JSON.parse(message) as T;
                    } catch {
                        parsed = message as unknown as T;
                    }

                    handler(parsed);
                },
            );

            this.logger.log(`Subscribed to channel: ${channel}`);
        } catch (err) {
            if (err instanceof Error) {
                this.logger.error(
                    `Subscribe error on channel ${channel}: ${err.message}`,
                );
            } else {
                this.logger.error(
                    `Subscribe error on channel ${channel}: ${String(err)}`,
                );
            }
        }
    }
    /* ------------- Kafka → Redis bridge: handle and forward Kafka events to Redis pub/sub ----------*/
    async handleKafkaEvent(event: KafkaEvent<UserEventPayload>) {
        switch (event.type) {
            case 'USER_SIGNED_UP':
                await this.publish(REDIS.CHANNELS.SIGNUP_SUCCESS, event.payload);
                this.logger.log(
                    `Redis published signup.success for ${event.payload.userId}`,
                );
                break;

            case 'USER_BLOCKED':
                await this.publish(REDIS.CHANNELS.SIGNUP_BLOCKED, event.payload);
                this.logger.log(
                    `Redis published signup.blocked for ${event.payload.userId} `,
                );
                break;

            default:
                this.logger.debug(`Unhandled Kafka event: ${event.type}`);
        }
    }
}
