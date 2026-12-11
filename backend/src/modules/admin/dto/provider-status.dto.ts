import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination.dto';

/** ACC-15: optional reason, recorded in the audit log and shown to the provider's moderators. */
export class ProviderStatusDto {
  @ApiPropertyOptional({ example: 'Repeated policy violations', maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}

/** ACC-15 / ACC-13: admin list of every airline or hotel, including inactive ones. */
export class ProviderListQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ description: 'Search by name (airlines also by code)', maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string;

  @ApiPropertyOptional({ enum: ['active', 'inactive'] })
  @IsOptional()
  @IsIn(['active', 'inactive'])
  status?: 'active' | 'inactive';
}
