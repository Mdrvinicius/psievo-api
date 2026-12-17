import { validarCpf, validarCnpj } from './documentos.util';

describe('documentos.util', () => {
  describe('validarCpf', () => {
    it('aceita um CPF valido', () => {
      expect(validarCpf('52998224725')).toBe(true);
    });

    it('rejeita quando nao tem 11 digitos', () => {
      expect(validarCpf('123')).toBe(false);
      expect(validarCpf('abcdefghijk')).toBe(false);
    });

    it('rejeita quando todos os digitos sao iguais', () => {
      expect(validarCpf('11111111111')).toBe(false);
    });

    it('rejeita quando o primeiro digito verificador nao bate', () => {
      expect(validarCpf('52998224715')).toBe(false);
    });

    it('rejeita quando o segundo digito verificador nao bate', () => {
      expect(validarCpf('52998224724')).toBe(false);
    });
  });

  describe('validarCnpj', () => {
    it('aceita um CNPJ valido', () => {
      expect(validarCnpj('11222333000181')).toBe(true);
    });

    it('rejeita quando nao tem 14 digitos', () => {
      expect(validarCnpj('123')).toBe(false);
      expect(validarCnpj('abcdefghijklmn')).toBe(false);
    });

    it('rejeita quando todos os digitos sao iguais', () => {
      expect(validarCnpj('11111111111111')).toBe(false);
    });

    it('rejeita quando o primeiro digito verificador nao bate', () => {
      expect(validarCnpj('11222333000171')).toBe(false);
    });

    it('rejeita quando o segundo digito verificador nao bate', () => {
      expect(validarCnpj('11222333000180')).toBe(false);
    });
  });
});
