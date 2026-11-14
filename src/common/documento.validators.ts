import { registerDecorator, ValidationOptions } from 'class-validator';
import { validarCpf, validarCnpj } from './documentos.util';

export function IsCPF(validationOptions?: ValidationOptions) {
  return function (object: object, propertyName: string) {
    registerDecorator({
      name: 'isCPF',
      target: object.constructor,
      propertyName,
      options: validationOptions,
      validator: {
        validate(value: any) {
          return typeof value === 'string' && validarCpf(value);
        },
        defaultMessage() {
          return 'CPF inválido';
        },
      },
    });
  };
}

export function IsCNPJ(validationOptions?: ValidationOptions) {
  return function (object: object, propertyName: string) {
    registerDecorator({
      name: 'isCNPJ',
      target: object.constructor,
      propertyName,
      options: validationOptions,
      validator: {
        validate(value: any) {
          return typeof value === 'string' && validarCnpj(value);
        },
        defaultMessage() {
          return 'CNPJ inválido';
        },
      },
    });
  };
}