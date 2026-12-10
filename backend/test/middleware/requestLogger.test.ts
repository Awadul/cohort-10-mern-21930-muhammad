import { expect } from 'chai';
import { requestLogger, serializeRequest, SerializedRequestInput } from '../../src/middleware/requestLogger';

describe('requestLogger middleware', () => {
  it('exposes logger middleware function with Pino logger', () => {
    expect(requestLogger).to.be.a('function');
    expect(requestLogger.logger).to.respondTo('info');
    expect(requestLogger.logger).to.respondTo('error');
  });

  it('redacts Authorization header in serializeRequest without mutating original headers', () => {
    const input: SerializedRequestInput = {
      id: 42,
      method: 'GET',
      url: '/api/notes',
      headers: { authorization: 'Bearer super-secret-jwt', host: 'localhost:3000' },
      query: {},
      params: {},
      remoteAddress: '127.0.0.1',
      remotePort: 5000,
    } as SerializedRequestInput;

    const serialized = serializeRequest(input);
    expect(serialized.headers.authorization).to.equal('Bearer [REDACTED]');
    expect(serialized.headers.host).to.equal('localhost:3000');
    expect(input.headers.authorization).to.equal('Bearer super-secret-jwt');
  });
});
