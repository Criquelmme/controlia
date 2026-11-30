import { ApiProperty } from '@nestjs/swagger';
import { IsString, Length } from 'class-validator';

export class RedeemLicenseDto {
  @ApiProperty({ example: 'CONTROLIA-TEST-2026' })
  @IsString()
  @Length(1, 200)
  code: string;
}
