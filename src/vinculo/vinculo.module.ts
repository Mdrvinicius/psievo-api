import { Module } from '@nestjs/common';
import { VinculoService } from './vinculo.service';
import { VinculoController } from './vinculo.controller';

@Module({
  providers: [VinculoService],
  controllers: [VinculoController]
})
export class VinculoModule {}
