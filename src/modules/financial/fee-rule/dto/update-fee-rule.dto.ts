import { PartialType } from '@nestjs/swagger';
import { CreateFeeRuleDto } from './create-fee-rule.dto';

export class UpdateFeeRuleDto extends PartialType(CreateFeeRuleDto) {}
