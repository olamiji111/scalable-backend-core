import { Controller, Get, Res } from '@nestjs/common';
import { AppService } from './app.service';
import type { Response } from 'express';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) { }

  @Get()
  getHello(): string {
    return this.appService.getHello();
  }

  @Get('/health/db')
  checkDatabase(@Res() res: Response) {
    const dbStatus = this.appService.checkDatabase() as {
      status: string;
      httpStatus: number;
    };
    return res
      .status(dbStatus.httpStatus)
      .json({ status: dbStatus.status, httpStatus: dbStatus.httpStatus });
  }
}
