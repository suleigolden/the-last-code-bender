import { Module } from '@nestjs/common';
import { SkillsController } from './skills.controller';
import { SkillsService } from './skills.service';
import { SkillBundleService } from './skill-bundle.service';
import { InstallsService } from './installs.service';
import { AwardXpService } from '../common/award-xp.service';

@Module({
  controllers: [SkillsController],
  providers: [SkillsService, SkillBundleService, InstallsService, AwardXpService],
})
export class SkillsModule {}
