import { AvisoController } from './aviso.controller';
import { AvisoClinicaController } from './aviso-clinica.controller';

const req = { user: { userId: 'u1', papel: 'PROFISSIONAL' } };

describe('AvisoController', () => {
  let controller: AvisoController;
  let service: any;

  beforeEach(() => {
    service = {
      listarAvisos: jest.fn().mockResolvedValue('lista'),
      criarAviso: jest.fn().mockResolvedValue('criado'),
      editarAviso: jest.fn().mockResolvedValue('editado'),
      removerAviso: jest.fn().mockResolvedValue('removido'),
      avisosDoPaciente: jest.fn().mockResolvedValue('do-paciente'),
    };
    controller = new AvisoController(service);
  });

  it('listar delega', async () => {
    await expect(controller.listar(req)).resolves.toBe('lista');
    expect(service.listarAvisos).toHaveBeenCalledWith('u1');
  });

  it('criar delega userId e dados', async () => {
    await controller.criar(req, { titulo: 't', conteudo: 'c' } as any);
    expect(service.criarAviso).toHaveBeenCalledWith('u1', { titulo: 't', conteudo: 'c' });
  });

  it('editar delega userId, id e dados', async () => {
    await controller.editar(req, 'av1', { titulo: 't', conteudo: 'c' } as any);
    expect(service.editarAviso).toHaveBeenCalledWith('u1', 'av1', { titulo: 't', conteudo: 'c' });
  });

  it('remover delega userId e id', async () => {
    await controller.remover(req, 'av1');
    expect(service.removerAviso).toHaveBeenCalledWith('u1', 'av1');
  });

  it('meus delega com idProfissional opcional', async () => {
    await controller.meus(req, 'prof9');
    expect(service.avisosDoPaciente).toHaveBeenCalledWith('u1', 'prof9');
  });
});

describe('AvisoClinicaController', () => {
  let controller: AvisoClinicaController;
  let service: any;
  const reqAdmin = { user: { userId: 'adm1', papel: 'ADMIN' } };

  beforeEach(() => {
    service = {
      listarAvisosClinica: jest.fn().mockResolvedValue('lista'),
      criarAvisoClinica: jest.fn().mockResolvedValue('criado'),
      editarAvisoClinica: jest.fn().mockResolvedValue('editado'),
      removerAvisoClinica: jest.fn().mockResolvedValue('removido'),
    };
    controller = new AvisoClinicaController(service);
  });

  it('listar delega', async () => {
    await controller.listar(reqAdmin);
    expect(service.listarAvisosClinica).toHaveBeenCalledWith('adm1');
  });

  it('criar delega', async () => {
    await controller.criar(reqAdmin, { titulo: 't', conteudo: 'c' } as any);
    expect(service.criarAvisoClinica).toHaveBeenCalledWith('adm1', { titulo: 't', conteudo: 'c' });
  });

  it('editar delega', async () => {
    await controller.editar(reqAdmin, 'av1', { titulo: 't', conteudo: 'c' } as any);
    expect(service.editarAvisoClinica).toHaveBeenCalledWith('adm1', 'av1', { titulo: 't', conteudo: 'c' });
  });

  it('remover delega', async () => {
    await controller.remover(reqAdmin, 'av1');
    expect(service.removerAvisoClinica).toHaveBeenCalledWith('adm1', 'av1');
  });
});
