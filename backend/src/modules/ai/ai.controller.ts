import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { AiService } from './ai.service';
import { JwtAuthGuard, Public } from '../../common/auth.guard';

@Controller('ai')
@UseGuards(JwtAuthGuard)
export class AiController {
  constructor(private svc: AiService) {}

  @Public()
  @Post('triage')
  triage(@Body() body: any) {
    return this.svc.triage(body);
  }

  @Post('voice-to-order')
  voice(@Body() body: { transcript: string }) {
    return this.svc.voiceToOrder(body.transcript || '');
  }

  @Post('prescription-ocr')
  ocr(@Body() body: { image_base64: string }) {
    return this.svc.prescriptionOcr(body.image_base64);
  }
}
