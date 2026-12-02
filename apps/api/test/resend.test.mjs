import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildVerificationEmail,
  describeResendFailure,
} from '../dist/verification/resend.js';

test('arma el correo con el código en el cuerpo HTML', () => {
  const email = buildVerificationEmail(
    'Controlia <onboarding@resend.dev>',
    'persona@correo.cl',
    '482913',
  );

  assert.equal(email.from, 'Controlia <onboarding@resend.dev>');
  assert.deepEqual(email.to, ['persona@correo.cl']);
  assert.match(email.subject, /Controlia/);
  assert.match(email.html, /482913/);
});

test('describeResendFailure usa el mensaje que devuelve Resend', () => {
  assert.match(
    describeResendFailure(422, '{"message":"Invalid from address"}'),
    /Invalid from address/,
  );
  assert.match(describeResendFailure(500, 'boom'), /HTTP 500/);
});
