import { ConfigService } from '@nestjs/config';
import { JwtStrategy } from './jwt.strategy';

describe('JwtStrategy', () => {
  let strategy: JwtStrategy;

  beforeEach(() => {
    const config = { get: jest.fn().mockReturnValue('segredo-de-teste') } as unknown as ConfigService;
    strategy = new JwtStrategy(config);
  });

  it('e instanciada com o segredo vindo do ConfigService', () => {
    expect(strategy).toBeInstanceOf(JwtStrategy);
  });

  it('validate traduz o payload do token em userId e papel', async () => {
    const resultado = await strategy.validate({ sub: 'user-1', papel: 'PROFISSIONAL' });
    expect(resultado).toEqual({ userId: 'user-1', papel: 'PROFISSIONAL' });
  });
});
