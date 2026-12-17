import { config } from 'dotenv';

// 1. carrega o .env normal (DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, JWT_SECRET, etc.)
config();

// 2. forca SO os testes E2E a usarem o banco de teste.
//    seu .env continua intocado apontando pro banco de dev/producao.
process.env.DB_NAME = 'psievo_test';
