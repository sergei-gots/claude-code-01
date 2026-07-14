import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CreateTransactionCommand } from './commands/create-transaction.command';
import { DeleteTransactionCommand } from './commands/delete-transaction.command';
import { UpdateTransactionCommand } from './commands/update-transaction.command';
import { CreateTransactionDto } from './dto/create-transaction.dto';
import { ListTransactionsDto } from './dto/list-transactions.dto';
import { TransactionSummaryDto } from './dto/transaction-summary.dto';
import { UpdateTransactionDto } from './dto/update-transaction.dto';
import { GetTransactionByIdQuery } from './queries/get-transaction-by-id.query';
import { GetTransactionsQuery } from './queries/get-transactions.query';
import { GetTransactionsSummaryQuery } from './queries/get-transactions-summary.query';

interface AuthenticatedUser {
  userId: string;
  email: string;
  name: string;
}

@ApiTags('transactions')
@ApiBearerAuth()
@Controller('transactions')
@UseGuards(JwtAuthGuard)
export class TransactionsController {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
  ) {}

  @Post()
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateTransactionDto) {
    return this.commandBus.execute(
      new CreateTransactionCommand(
        user.userId,
        dto.amount,
        dto.type,
        dto.date,
        dto.categoryId,
        dto.description,
      ),
    );
  }

  @Get()
  findAll(@CurrentUser() user: AuthenticatedUser, @Query() query: ListTransactionsDto) {
    return this.queryBus.execute(
      new GetTransactionsQuery(
        user.userId,
        query.dateFrom,
        query.dateTo,
        query.type,
        query.categoryId,
        query.page,
        query.size,
      ),
    );
  }

  @Get('summary')
  summary(@CurrentUser() user: AuthenticatedUser, @Query() query: TransactionSummaryDto) {
    return this.queryBus.execute(
      new GetTransactionsSummaryQuery(user.userId, query.month, query.year),
    );
  }

  @Get(':id')
  findOne(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.queryBus.execute(new GetTransactionByIdQuery(id, user.userId));
  }

  @Patch(':id')
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: UpdateTransactionDto,
  ) {
    return this.commandBus.execute(
      new UpdateTransactionCommand(
        id,
        user.userId,
        dto.amount,
        dto.type,
        dto.date,
        dto.categoryId,
        dto.description,
      ),
    );
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.commandBus.execute(new DeleteTransactionCommand(id, user.userId));
  }
}
