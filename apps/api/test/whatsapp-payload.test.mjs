import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildVerificationMessage,
  describeWhatsAppFailure,
} from '../dist/verification/whatsapp-payload.js';

test('sin plantilla envía texto libre con el código', () => {
  const message = buildVerificationMessage('56988894588', '123456', null);

  assert.equal(message.messaging_product, 'whatsapp');
  assert.equal(message.to, '56988894588');
  assert.equal(message.type, 'text');
  assert.match(message.text.body, /123456/);
  assert.match(message.text.body, /Controlia/);
});

test('con plantilla envía template con el código en cuerpo y botón', () => {
  const message = buildVerificationMessage('56988894588', '123456', {
    name: 'controlia_verificacion',
    lang: 'es_ES',
  });

  assert.equal(message.type, 'template');
  assert.equal(message.template.name, 'controlia_verificacion');
  assert.equal(message.template.language.code, 'es_ES');

  const [body, button] = message.template.components;
  assert.equal(body.type, 'body');
  assert.deepEqual(body.parameters, [{ type: 'text', text: '123456' }]);
  assert.equal(button.type, 'button');
  assert.equal(button.sub_type, 'otp');
  assert.equal(button.index, '0');
  assert.deepEqual(button.parameters, [{ type: 'text', text: '123456' }]);
  assert.equal(message.text, undefined);
});

test('describeWhatsAppFailure traduce los errores frecuentes de Meta', () => {
  assert.match(
    describeWhatsAppFailure(400, '{"error":{"code":132001}}'),
    /plantilla/i,
  );
  assert.match(
    describeWhatsAppFailure(400, '{"error":{"code":131047}}'),
    /24 h/i,
  );
  assert.match(
    describeWhatsAppFailure(400, '{"error":{"code":131030}}'),
    /testers/i,
  );
  assert.match(describeWhatsAppFailure(500, 'boom'), /HTTP 500/);
});
