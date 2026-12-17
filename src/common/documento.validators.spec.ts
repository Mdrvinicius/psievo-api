import { validate } from 'class-validator';
import { IsCPF, IsCNPJ } from './documento.validators';

class AlvoCpf {
  @IsCPF()
  cpf!: string;
}

class AlvoCnpj {
  @IsCNPJ()
  cnpj!: string;
}

describe('documento.validators', () => {
  describe('IsCPF', () => {
    it('passa na validacao com CPF valido', async () => {
      const alvo = new AlvoCpf();
      alvo.cpf = '52998224725';
      const erros = await validate(alvo);
      expect(erros).toHaveLength(0);
    });

    it('falha com CPF invalido e usa a mensagem padrao', async () => {
      const alvo = new AlvoCpf();
      alvo.cpf = '12345678900';
      const erros = await validate(alvo);
      expect(erros).toHaveLength(1);
      expect(erros[0].constraints?.isCPF).toBe('CPF inválido');
    });

    it('falha quando o valor nao e string', async () => {
      const alvo = new AlvoCpf();
      (alvo as any).cpf = 12345678900;
      const erros = await validate(alvo);
      expect(erros).toHaveLength(1);
    });
  });

  describe('IsCNPJ', () => {
    it('passa na validacao com CNPJ valido', async () => {
      const alvo = new AlvoCnpj();
      alvo.cnpj = '11222333000181';
      const erros = await validate(alvo);
      expect(erros).toHaveLength(0);
    });

    it('falha com CNPJ invalido e usa a mensagem padrao', async () => {
      const alvo = new AlvoCnpj();
      alvo.cnpj = '11111111111111';
      const erros = await validate(alvo);
      expect(erros).toHaveLength(1);
      expect(erros[0].constraints?.isCNPJ).toBe('CNPJ inválido');
    });

    it('falha quando o valor nao e string', async () => {
      const alvo = new AlvoCnpj();
      (alvo as any).cnpj = 11111111111111;
      const erros = await validate(alvo);
      expect(erros).toHaveLength(1);
    });
  });
});
