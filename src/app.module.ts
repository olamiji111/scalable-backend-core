import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { Connection } from 'mongoose';
import { APP_GUARD } from '@nestjs/core';
import { AppService } from './app.service';
import { MongooseModule } from '@nestjs/mongoose';
import {
  ArcjetGuard,
  ArcjetModule,
  shield,
  tokenBucket,
  detectBot,
  filter,
  sensitiveInfo,
} from '@arcjet/nest';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { databaseConfig } from './config/database';
import { arcjetConfig } from './config/arcjet';
import { SignupController } from './controllers/arcjet/signup-protection.controller';
import { SignupService } from './services/signup.service';
import { RedisService } from './microservices/redis/redis.service';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [databaseConfig, arcjetConfig],
    }),

    // MongoDB Database Connection
    MongooseModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        uri: configService.get<string>('database.uri'),
        onConnectionCreate: (connection: Connection) => {
          connection.on('connected', () => {
            console.log('Database connected successfully');
          });
          connection.on('error', (err) => {
            console.error('Database connection error:', err);
          });
          connection.on('disconnected', () => {
            console.log('Database disconnected');
          });
          return connection;
        },
      }),
    }),

    // Arcjet security protections
    ArcjetModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        const key = configService.get<string>('arcjet.key');

        if (!key) {
          throw new Error('ARCJET_KEY is missing');
        }

        console.log(
          'Arcjet protections are configured succesfully with mode:',
          configService.get('arcjet.mode'),
        );

        return {
          key,
          rules: [
            // Common attack protection
            shield({
              mode: configService.get<'LIVE' | 'DRY_RUN'>('arcjet.mode'),
            }),

            // Rate limiting
            tokenBucket({
              mode: 'LIVE',
              refillRate: 5,
              interval: 10,
              capacity: 10,
            }),

            // Bot detection
            detectBot({
              mode: 'LIVE',
              allow: ['CATEGORY:SEARCH_ENGINE'],
            }),

            // VPN / Tor / curl filtering
            filter({
              deny: [
                'ip.src.vpn or ip.src.tor or lower(http.request.headers["user-agent"]) matches "curl" or len(http.request.headers["user-agent"]) eq 0',
              ],
              mode: 'LIVE',
            }),

            // Sensitive info protection
            sensitiveInfo({
              mode: 'LIVE',
              deny: ['EMAIL', 'CREDIT_CARD', 'SSN'],
            }),
          ],
        };
      },
    }),
  ],

  controllers: [AppController, SignupController],

  providers: [
    AppService,
    SignupService,
    RedisService,

    // Apply Arcjet Guard globally
    {
      provide: APP_GUARD,
      useClass: ArcjetGuard,
    },
  ],
})
export class AppModule { }
