import { AppController } from './app.controller';
import { AppService } from './app.service';

describe('AppController', () => {
  it('getHello retorna a saudacao do AppService', () => {
    const service = new AppService();
    const controller = new AppController(service);
    expect(controller.getHello()).toBe('Hello World!');
  });
});
