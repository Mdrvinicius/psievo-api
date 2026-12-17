const enableCors = jest.fn();
const useGlobalPipes = jest.fn();
const listen = jest.fn().mockResolvedValue(undefined);

const createMock = jest.fn().mockResolvedValue({ enableCors, useGlobalPipes, listen });

jest.mock('@nestjs/core', () => ({
  NestFactory: { create: createMock },
}));

describe('bootstrap (main.ts)', () => {
  it('cria o app, habilita CORS, registra o ValidationPipe global e sobe o servidor', async () => {
    await import('./main');
    // deixa o microtask do bootstrap concluir
    await new Promise((r) => setTimeout(r, 0));

    expect(createMock).toHaveBeenCalledTimes(1);
    expect(enableCors).toHaveBeenCalledWith(
      expect.objectContaining({ credentials: true }),
    );
    expect(useGlobalPipes).toHaveBeenCalledTimes(1);
    expect(listen).toHaveBeenCalledTimes(1);
  });
});
