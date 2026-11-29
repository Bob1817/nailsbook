import { TechnicianUploadModule } from '../technician-upload/technician-upload.module';
import { ArtistInvitationController } from './artist-invitation.controller';
import { ArtistInteractionsController } from './artist-interactions.controller';
import { Module } from '@nestjs/common';
import { PrismaModule } from '../common/prisma/prisma.module';
import { TechnicianWorksController } from './technician-works.controller';
import { PublicWorksController } from './public-works.controller';
import { PublicArtistController } from './public-artist.controller';
import { TechnicianWorksService } from './technician-works.service';
import { SubscriptionsModule } from '../subscriptions/subscriptions.module';
import { ClientArtistFollowsController } from './client-artist-follows.controller';
import { QualificationsController } from './qualifications.controller';
import { ReviewsController } from './reviews.controller';
import { WorkShareCodeService } from './work-share-code.service';
import { PublicBrandController } from './public-brand.controller';
import { PublicBrandService } from './public-brand.service';
import { PublicMiniprogramController } from './public-miniprogram.controller';
import { ClientArtistHomepageInteractionsController } from './client-artist-homepage-interactions.controller';

@Module({
  imports: [PrismaModule, SubscriptionsModule, TechnicianUploadModule],
  controllers: [
    TechnicianWorksController,
    ArtistInteractionsController,
    ArtistInvitationController,
    PublicWorksController,
    PublicArtistController,
    ClientArtistFollowsController,
    ClientArtistHomepageInteractionsController,
    QualificationsController,
    ReviewsController,
    PublicBrandController,
    PublicMiniprogramController,
  ],
  providers: [TechnicianWorksService, WorkShareCodeService, PublicBrandService],
  exports: [WorkShareCodeService],
})
export class TechnicianWorksModule {}
