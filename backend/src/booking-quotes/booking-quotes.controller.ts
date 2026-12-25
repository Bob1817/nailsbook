import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { ClientJwtAuthGuard } from '../client-auth/client-jwt-auth.guard';
import { TechnicianJwtAuthGuard } from '../technician-auth/technician-jwt-auth.guard';
import { TouristGuard } from '../technician-auth/tourist.guard';
import { BookingQuotesService } from './booking-quotes.service';
import { BookBookingQuoteDto } from './dto/book-booking-quote.dto';
import { CreateBookingQuoteDto } from './dto/create-booking-quote.dto';
import { DeclineBookingQuoteDto } from './dto/decline-booking-quote.dto';
import { UpdateBookingQuoteDto } from './dto/update-booking-quote.dto';

@Controller('technician/booking-quotes')
@UseGuards(TechnicianJwtAuthGuard, TouristGuard)
export class TechnicianBookingQuotesController {
  constructor(private readonly quotes: BookingQuotesService) {}
  @Post() create(
    @Req() req: { user: { technicianId: number } },
    @Body() dto: CreateBookingQuoteDto,
  ) {
    return this.quotes.create(req.user.technicianId, dto);
  }
  @Get() list(@Req() req: { user: { technicianId: number } }) {
    return this.quotes.list(req.user.technicianId);
  }
  @Get(':id') detail(
    @Req() req: { user: { technicianId: number } },
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.quotes.detail(req.user.technicianId, id);
  }
  @Get(':id/image') renderImage(
    @Req() req: { user: { technicianId: number } },
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.quotes.renderImage(req.user.technicianId, id);
  }
  @Patch(':id') update(
    @Req() req: { user: { technicianId: number } },
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateBookingQuoteDto,
  ) {
    return this.quotes.update(req.user.technicianId, id, dto);
  }
  @Patch(':id/withdraw') withdraw(
    @Req() req: { user: { technicianId: number } },
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.quotes.withdraw(req.user.technicianId, id);
  }
}

@Controller('public/booking-quotes')
export class PublicBookingQuotesController {
  constructor(private readonly quotes: BookingQuotesService) {}
  @Get(':token') detail(@Param('token') token: string) {
    return this.quotes.publicDetail(token);
  }
  @Get(':token/invitation') invitationImage(@Param('token') token: string) {
    return this.quotes.renderInvitationImage(token);
  }
  @Get(':token/share-card.png')
  async shareCardImage(@Param('token') token: string, @Res() res: Response) {
    const png = await this.quotes.renderShareCardImage(token);
    res.setHeader('Content-Type', 'image/png');
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.send(png);
  }
  @Post(':token/decline') decline(
    @Param('token') token: string,
    @Body() dto: DeclineBookingQuoteDto,
  ) {
    return this.quotes.decline(token, dto.reason);
  }
  @Post(':token/guest-book') guestBook(
    @Param('token') token: string,
    @Body()
    body: {
      phone?: string;
      wechat?: string;
      clientName?: string;
      serviceDate: string;
      startTime: string;
      address?: string;
      remark?: string;
      version?: number;
      bookingRulesAccepted?: boolean;
    },
  ) {
    return this.quotes.guestBook(token, body);
  }
}

@Controller('client/booking-quotes')
@UseGuards(ClientJwtAuthGuard)
export class ClientBookingQuotesController {
  constructor(private readonly quotes: BookingQuotesService) {}
  @Get(':token') detail(@Req() req: { user: { clientUserId: number } }, @Param('token') token: string) {
    return this.quotes.clientDetail(req.user.clientUserId, token);
  }
  @Post(':token/decline') decline(@Req() req: { user: { clientUserId: number } },
    @Param('token') token: string, @Body() dto: DeclineBookingQuoteDto) {
    return this.quotes.declineOwned(req.user.clientUserId, token, dto.reason);
  }
  @Post(':token/accept') accept(
    @Req() req: { user: { clientUserId: number } },
    @Param('token') token: string,
  ) {
    return this.quotes.accept(req.user.clientUserId, token);
  }
  @Post(':token/book') book(
    @Req() req: { user: { clientUserId: number } },
    @Param('token') token: string,
    @Body() dto: BookBookingQuoteDto,
  ) {
    return this.quotes.book(req.user.clientUserId, token, dto);
  }
}
