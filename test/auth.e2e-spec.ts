import { Test } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { Pool } from 'pg';
import { AppModule } from './../src/app.module';

// conexao direta no banco de TESTE (psievo_test), so pra limpar as tabelas entre os testes
const pool = new Pool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME, // 'psievo_test' (definido em setup-e2e.ts)
});

// zera TODAS as tabelas do schema public (seguro: e o banco de teste)
async function limparBanco() {
  await pool.query(`
    DO $$ DECLARE r RECORD; BEGIN
      FOR r IN (SELECT tablename FROM pg_tables WHERE schemaname = 'public') LOOP
        EXECUTE 'TRUNCATE TABLE public.' || quote_ident(r.tablename) || ' RESTART IDENTITY CASCADE';
      END LOOP;
    END $$;
  `);
}

const paciente = {
  nome: 'Paciente Teste',
  email: 'paciente.e2e@teste.com',
  senha: 'senha1234',
  cpf: '52998224725',
  data_nascimento: '2000-01-01',
  telefone: '81999990000',
};

describe('Auth (e2e) - fluxo ponta a ponta com banco real', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleFixture = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleFixture.createNestApplication();
    // mesma config do main.ts, pro comportamento ser identico ao de producao
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }));
    await app.init();
  });

  beforeEach(async () => {
    await limparBanco();
  });

  afterAll(async () => {
    await app.close();
    await pool.end();
  });

  it('cadastra paciente, faz login e acessa /auth/me com o token', async () => {
    // 1. cadastro -> grava usuario + paciente no banco de verdade (transacao)
    await request(app.getHttpServer())
      .post('/auth/cadastro/paciente')
      .send(paciente)
      .expect(201);

    // 2. login -> devolve o token JWT
    const login = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: paciente.email, senha: paciente.senha })
      .expect(201);
    expect(login.body.token).toBeDefined();

    // 3. /auth/me com o token -> le os dados do banco atraves do guard JWT
    const me = await request(app.getHttpServer())
      .get('/auth/me')
      .set('Authorization', `Bearer ${login.body.token}`)
      .expect(200);
    expect(me.body.papel).toBe('PACIENTE');
    expect(me.body.nome).toBe(paciente.nome);
  });

  it('bloqueia /auth/me sem token (401)', async () => {
    await request(app.getHttpServer()).get('/auth/me').expect(401);
  });

  it('bloqueia rota de ADMIN para um paciente (403 - RolesGuard)', async () => {
    await request(app.getHttpServer()).post('/auth/cadastro/paciente').send(paciente).expect(201);
    const login = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: paciente.email, senha: paciente.senha })
      .expect(201);
    await request(app.getHttpServer())
      .get('/auth/somente-admin')
      .set('Authorization', `Bearer ${login.body.token}`)
      .expect(403);
  });

  it('rejeita cadastro com dados invalidos (400 - ValidationPipe)', async () => {
    await request(app.getHttpServer())
      .post('/auth/cadastro/paciente')
      .send({ nome: '', email: 'nao-email', senha: '123', cpf: '000', data_nascimento: 'ontem', telefone: '' })
      .expect(400);
  });

  it('login com senha errada devolve 401', async () => {
    await request(app.getHttpServer()).post('/auth/cadastro/paciente').send(paciente).expect(201);
    await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: paciente.email, senha: 'senhaerrada' })
      .expect(401);
  });
});
