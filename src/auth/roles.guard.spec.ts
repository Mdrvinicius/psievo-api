import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RolesGuard } from './roles.guard';
import { JwtAuthGuard } from './jwt-auth.guard';
import { Roles, ROLES_KEY } from './roles.decorator';

function contextoFake(user: any): ExecutionContext {
  return {
    getHandler: () => () => undefined,
    getClass: () => class {},
    switchToHttp: () => ({ getRequest: () => ({ user }) }),
  } as any;
}

describe('RolesGuard', () => {
  let guard: RolesGuard;
  let reflector: Reflector;

  beforeEach(() => {
    reflector = new Reflector();
    guard = new RolesGuard(reflector);
  });

  it('libera quando a rota nao exige papel', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(undefined as any);
    expect(guard.canActivate(contextoFake({ papel: 'PACIENTE' }))).toBe(true);
  });

  it('libera quando o papel do usuario esta na lista permitida', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(['PROFISSIONAL']);
    expect(guard.canActivate(contextoFake({ papel: 'PROFISSIONAL' }))).toBe(true);
  });

  it('bloqueia quando o papel do usuario nao esta na lista', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(['PROFISSIONAL']);
    expect(guard.canActivate(contextoFake({ papel: 'PACIENTE' }))).toBe(false);
  });
});

describe('JwtAuthGuard', () => {
  it('pode ser instanciado (estende AuthGuard jwt)', () => {
    expect(new JwtAuthGuard()).toBeInstanceOf(JwtAuthGuard);
  });
});

describe('Roles decorator', () => {
  it('registra os papeis na metadata com a chave correta', () => {
    class Alvo {
      @Roles('PROFISSIONAL', 'CLINICA')
      metodo() {}
    }
    const papeis = Reflect.getMetadata(ROLES_KEY, Alvo.prototype.metodo);
    expect(papeis).toEqual(['PROFISSIONAL', 'CLINICA']);
  });
});
