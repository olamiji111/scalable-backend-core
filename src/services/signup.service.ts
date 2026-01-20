import { Injectable, Logger } from '@nestjs/common';

@Injectable()
export class SignupService {
    private readonly logger = new Logger(SignupService.name);

    signup(email: string): { message: string } {
        this.logger.log(`Signing up user with email: ${email}`);
        return {
            message: 'Hello World!',
        };
    }
}
