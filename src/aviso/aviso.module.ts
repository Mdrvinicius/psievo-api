import { Module } from '@nestjs/common';
import { AvisoService } from './aviso.service';
import { AvisoController } from './aviso.controller';

@Module({
  providers: [AvisoService],
  controllers: [AvisoController],
})
export class AvisoModule {}