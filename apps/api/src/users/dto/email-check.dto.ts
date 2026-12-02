import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, MaxLength } from 'class-validator';

export class EmailCheckDto {
  @ApiProperty({ example: 'persona@correo.cl', maxLength: 320 })
  @IsEmail({}, { message: 'Correo inválido.' })
  @MaxLength(320)
  email: string;
}
