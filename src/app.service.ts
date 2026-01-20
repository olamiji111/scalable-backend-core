import { Injectable, HttpStatus } from '@nestjs/common';
import { Connection } from 'mongoose';
import { InjectConnection } from '@nestjs/mongoose';

@Injectable()
export class AppService {
  constructor(@InjectConnection() private readonly connection: Connection) { }

  getHello(): string {
    return 'Hello World!';
  }

  checkDatabase(): { status: string; httpStatus: number } {
    // readyState: 0 = disconnected, 1 = connected, 2 = connecting, 3 = disconnecting
    const state: number = this.connection.readyState;
    switch (state) {
      case 0:
        return {
          status: 'Database disconnected',
          httpStatus: HttpStatus.SERVICE_UNAVAILABLE,
        };
      case 1:
        return { status: 'Database connected', httpStatus: HttpStatus.OK };
      case 2:
        return {
          status: 'Database connecting',
          httpStatus: HttpStatus.SERVICE_UNAVAILABLE,
        };
      case 3:
        return {
          status: 'Database disconnecting',
          httpStatus: HttpStatus.SERVICE_UNAVAILABLE,
        };
      default:
        return {
          status: 'Unknown database status ?',
          httpStatus: HttpStatus.INTERNAL_SERVER_ERROR,
        };
    }
  }
}
