import { IsNotEmpty, IsEmail } from 'class-validator';

export class SignupTo {
    @IsNotEmpty()
    @IsEmail()
    email: string;
}
