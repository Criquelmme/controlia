import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, Length, MaxLength } from 'class-validator';

export class UploadPhotoDto {
  @ApiProperty({ description: 'Identificador local del dispositivo (UUID).', example: 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d' })
  @IsString()
  @Length(1, 100)
  id: string;

  @ApiProperty({ enum: ['product', 'supplier'], example: 'product' })
  @IsIn(['product', 'supplier'])
  kind: 'product' | 'supplier';

  @ApiProperty({ required: false, description: 'Id del producto/proveedor si se conoce.', nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  entityId?: string | null;

  @ApiProperty({ description: 'Contenido de la imagen en base64 (sin prefijo data URL).' })
  @IsString()
  @MaxLength(8_000_000)
  base64: string;

  @ApiProperty({ required: false, example: 'image/jpeg' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  mime?: string;

  @ApiProperty({ required: false, description: 'URI local del dispositivo (referencia).', nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  localUri?: string | null;

  @ApiProperty({ required: false, example: '2026-11-29T20:00:00.000Z' })
  @IsOptional()
  @IsString()
  createdAt?: string;
}
