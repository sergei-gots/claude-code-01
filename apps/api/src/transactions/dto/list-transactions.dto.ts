import { TransactionType } from '@expense-tracker/database';
import { IsDateString, IsEnum, IsOptional, IsUUID } from 'class-validator';

export class ListTransactionsDto {
  @IsOptional()
  @IsDateString()
  dateFrom?: string;

  @IsOptional()
  @IsDateString()
  dateTo?: string;

  @IsOptional()
  @IsEnum(TransactionType)
  type?: TransactionType;

  @IsOptional()
  @IsUUID()
  categoryId?: string;
}
