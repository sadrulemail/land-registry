import { IsEmail, IsString, Length, MaxLength } from 'class-validator';
import { ToLowerCase } from '../../common/validation';

export class LoginDto {
  @ToLowerCase()
  @IsEmail({ require_tld: false })
  @MaxLength(254)
  email: string;

  @IsString()
  @Length(1, 128)
  password: string;
}
