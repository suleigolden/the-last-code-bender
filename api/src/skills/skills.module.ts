import { Module } from '@nestjs/common';
import { SkillsController } from './skills.controller';
import { SkillsService } from './skills.service';
import { SkillBundleService } from './skill-bundle.service';
import { AwardXpService } from '../common/award-xp.service';

@Module({
  controllers: [SkillsController],
  providers: [SkillsService, SkillBundleService, AwardXpService],
})
export class SkillsModule {}
