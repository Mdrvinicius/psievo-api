import { ConfigService } from '@nestjs/config';

const mockQuery = jest.fn();
const mockConnect = jest.fn();

jest.mock('pg', () => ({
  Pool: jest.fn().mockImplementation(() => ({
    query: mockQuery,
    connect: mockConnect,
  })),
}));

import { DatabaseService } from './database.service';
import { Pool } from 'pg';

describe('DatabaseService', () => {
  let service: DatabaseService;

  beforeEach(() => {
    jest.clearAllMocks();
    const config = { get: jest.fn().mockReturnValue('x') } as unknown as ConfigService;
    service = new DatabaseService(config);
  });

  it('cria o Pool usando as configuracoes do ConfigService', () => {
    expect(Pool).toHaveBeenCalled();
  });

  it('query delega para o pool.query com texto e parametros', async () => {
    mockQuery.mockResolvedValue({ rows: [{ id: 1 }] });
    const r = await service.query('SELECT 1', [1]);
    expect(mockQuery).toHaveBeenCalledWith('SELECT 1', [1]);
    expect(r.rows[0].id).toBe(1);
  });

  it('getClient empresta uma conexao do pool', async () => {
    const fakeClient = { query: jest.fn(), release: jest.fn() };
    mockConnect.mockResolvedValue(fakeClient);
    const client = await service.getClient();
    expect(mockConnect).toHaveBeenCalled();
    expect(client).toBe(fakeClient);
  });
});
