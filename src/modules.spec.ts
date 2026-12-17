import { AppModule } from './app.module';
import { DatabaseModule } from './database/database.module';
import { AuthModule } from './auth/auth.module';
import { EmailModule } from './email/email.module';
import { PdfModule } from './pdf/pdf.module';
import { ProfissionalModule } from './profissional/profissional.module';
import { VinculoModule } from './vinculo/vinculo.module';
import { DisponibilidadeModule } from './disponibilidade/disponibilidade.module';
import { AgendamentoModule } from './agendamento/agendamento.module';
import { ClinicaModule } from './clinica/clinica.module';
import { ProntuarioModule } from './prontuario/prontuario.module';
import { AvisoModule } from './aviso/aviso.module';
import { RelatorioModule } from './relatorio/relatorio.module';
import { RelatorioClinicaModule } from './relatorio-clinica/relatorio-clinica.module';

describe('Modulos', () => {
  it('todos os modulos da aplicacao estao definidos', () => {
    [
      AppModule,
      DatabaseModule,
      AuthModule,
      EmailModule,
      PdfModule,
      ProfissionalModule,
      VinculoModule,
      DisponibilidadeModule,
      AgendamentoModule,
      ClinicaModule,
      ProntuarioModule,
      AvisoModule,
      RelatorioModule,
      RelatorioClinicaModule,
    ].forEach((mod) => expect(mod).toBeDefined());
  });
});
