import { Module } from '@nestjs/common';
import { AvisoService } from './aviso.service';
import { AvisoController } from './aviso.controller';
import { AvisoClinicaController } from './aviso-clinica.controller'; 

@Module({
  
  providers: [AvisoService],
  controllers: [AvisoController, AvisoClinicaController ],
})
export class AvisoModule {}