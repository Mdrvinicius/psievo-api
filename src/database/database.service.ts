import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Pool, PoolClient } from 'pg';          // <-- MUDOU (entrou "PoolClient")

@Injectable()
export class DatabaseService {
  private pool: Pool;

  constructor(config: ConfigService) {
    this.pool = new Pool({
      host: config.get<string>('DB_HOST'),
      port: config.get<number>('DB_PORT'),
      user: config.get<string>('DB_USER'),
      password: config.get<string>('DB_PASSWORD'),
      database: config.get<string>('DB_NAME'),
    });
  }

  query(text: string, params?: any[]) {
    return this.pool.query(text, params);
  }

  getClient(): Promise<PoolClient> {    // <-- NOVO (empresta uma conexao reservada do pool)
    return this.pool.connect();         // <-- NOVO
  }
}