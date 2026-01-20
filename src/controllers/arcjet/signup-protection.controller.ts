import { ARCJET, type ArcjetNest, protectSignup } from '@arcjet/nest';
import { isSpoofedBot } from '@arcjet/inspect';
import {
    Body,
    Controller,
    HttpException,
    HttpStatus,
    Inject,
    Logger,
    Post,
    Req,
    UseInterceptors,
} from '@nestjs/common';
import type { Request } from 'express';
import { NoFilesInterceptor } from '@nestjs/platform-express';
import { SignupService } from '../../services/signup.service';
import { SignupTo } from '../../dto/signup.dto';

@Controller('signup')
export class SignupController {
    private readonly logger = new Logger(SignupController.name);

    constructor(
        private readonly signupService: SignupService,
        @Inject(ARCJET) private readonly arcjet: ArcjetNest,
    ) { }
    @Post()
    @UseInterceptors(NoFilesInterceptor())
    async index(@Req() req: Request, @Body() body: SignupTo) {
        const decision = await this.arcjet
            .withRule(
                protectSignup({
                    email: {
                        mode: 'LIVE',
                        deny: ['DISPOSABLE', 'INVALID', 'NO_MX_RECORDS'],
                    },
                    bots: {
                        mode: 'LIVE',
                        allow: ['CURL'],
                    },
                    rateLimit: {
                        mode: 'LIVE',
                        interval: '2m',
                        max: 5,
                    },
                }),
            )
            .protect(req, { email: body.email });
        this.logger.log(`Arcjet.id=${decision.id}`);
        this.logger.log(`Arcjet: decision: ${decision.conclusion}`);

        if (decision.isDenied()) {
            if (decision.reason.isBot()) {
                throw new HttpException('No bots allowed', HttpStatus.FORBIDDEN);
            } else if (decision.reason.isRateLimit()) {
                throw new HttpException(
                    'Too many requests',
                    HttpStatus.TOO_MANY_REQUESTS,
                );
            } else if (decision.reason.isEmail()) {
                this.logger.log(
                    `Arcjet: email error = ${decision.reason.emailTypes.join(', ')}`,
                );
                let message: string;
                if (decision.reason.emailTypes.includes('INVALID')) {
                    message = 'Email address format is invalid. Is there any typo?';
                } else if (decision.reason.emailTypes.includes('DISPOSABLE')) {
                    message = 'We do not allow disposable email addresses.';
                } else if (decision.reason.emailTypes.includes('NO_MX_RECORDS')) {
                    message =
                        'Your email domain does not have an MX record. is there a typo?';
                } else {
                    message = 'Invalid email.';
                }

                throw new HttpException(`Error: ${message}`, HttpStatus.BAD_REQUEST);
            } else {
                throw new HttpException('Forbidden', HttpStatus.FORBIDDEN);
            }
        }
        if (decision.results.some((r) => !!isSpoofedBot(r))) {
            throw new HttpException('Forbidden', HttpStatus.FORBIDDEN);
        }

        return this.signupService.signup(body.email);
    }
}
