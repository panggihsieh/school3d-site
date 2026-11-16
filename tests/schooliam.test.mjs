import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.document = {querySelectorAll: () => []};
const {startSchoolIam, finishSchoolIam} = await import('../dist/schooliam.js');
function browser(t) {
  const originals = Object.fromEntries(['location', 'history', 'sessionStorage', 'fetch'].map(key => [key, globalThis[key]]));
  const values = new Map();
  globalThis.sessionStorage = {getItem: key => values.get(key), setItem: (key, value) => values.set(key, value), removeItem: key => values.delete(key)};
  globalThis.location = {search: '', assign: url => {globalThis.location.destination = url;}};
  globalThis.history = {replaceState: () => {globalThis.location.search = '';}};
  t.after(() => {for (const [key, value] of Object.entries(originals)) {if (value === undefined) delete globalThis[key];else globalThis[key] = value;}});
  return values;
}
test('school3d start stores only a short-lived browser binding and checks the authorization origin', async t => {
  const values = browser(t);
  globalThis.fetch = async () => Response.json({binding: 'b'.repeat(43), url: 'https://school-iam.web.app/authorize.html?client_id=school3d'});
  await startSchoolIam();assert.equal(values.get('school3d-schooliam-binding'), 'b'.repeat(43));assert.match(location.destination, /^https:\/\/school-iam.web.app\//);
  globalThis.fetch = async () => Response.json({binding: 'b'.repeat(43), url: 'https://evil.test/authorize.html'});
  await assert.rejects(startSchoolIam());
});
test('callback removes the authorization URL and requires the same-browser binding', async t => {
  const values = browser(t);let calls = 0;
  globalThis.fetch = async (url, options) => {calls++;assert.equal(options.credentials, 'omit');assert.equal(JSON.parse(options.body).client_id, 'school3d');return Response.json({token: 'test-token'});};
  location.search = '?code=code&state=state';await assert.rejects(finishSchoolIam());assert.equal(calls, 0);assert.equal(location.search, '');
  values.set('school3d-schooliam-binding', 'binding');location.search = '?code=code&state=state&state=other';await assert.rejects(finishSchoolIam());assert.equal(calls, 0);
  values.set('school3d-schooliam-binding', 'binding');location.search = '?code=code&state=state';assert.equal((await finishSchoolIam()).token, 'test-token');assert.equal(calls, 1);assert.equal(values.size, 0);assert.equal(location.search, '');
});
