import { Test, TestingModule } from '@nestjs/testing';
import { VinculoController } from './vinculo.controller';

describe('VinculoController', () => {
  let controller: VinculoController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [VinculoController],
    }).compile();

    controller = module.get<VinculoController>(VinculoController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
