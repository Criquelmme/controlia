import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsString, Length, MaxLength } from 'class-validator';

export class CreateUserDto {
  @ApiProperty({ example: 'colaboradora@correo.cl', maxLength: 320 })
  @IsEmail()
  @MaxLength(320)
  email: string;

  @ApiProperty({ example: 'una-clave-segura-123', minLength: 12, maxLength: 128 })
  @IsString()
  @Length(12, 128)
  password: string;
}
