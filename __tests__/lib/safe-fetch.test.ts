/**
 * @jest-environment node
 */
import { createServer, type Server } from 'http';
import type { AddressInfo } from 'net';

// What a name resolves to when we check it, and when the connection is opened.
let checked: string;
let opened: string;

jest.mock('dns/promises', () => ({ lookup: async () => [{ address: checked, family: 4 }] }));
jest.mock('dns', () => ({
  ...jest.requireActual('dns'),
  lookup: (_host: string, _options: unknown, cb: (e: null, a: { address: string; family: number }[]) => void) =>
    cb(null, [{ address: opened, family: 4 }]),
}));

import { PRIVATE_ADDRESS, safeFetch, validateRecipeUrl } from '@/lib/safe-fetch';

const PUBLIC = '93.184.215.14';
let server: Server;
let port: number;
let hits = 0;

beforeAll(done => {
  server = createServer((_req, res) => { hits++; res.end('secret'); }).listen(0, '127.0.0.1', () => {
    port = (server.address() as AddressInfo).port;
    done();
  });
});
afterAll(done => { server.close(done); });
beforeEach(() => { hits = 0; });

test('refuses a name that turns private between the check and the connection', async () => {
  checked = PUBLIC;
  opened = '127.0.0.1';
  await expect(safeFetch(`http://recipes.example:${port}/`, {})).rejects.toThrow(PRIVATE_ADDRESS);
  expect(hits).toBe(0);
});

test('refuses a name that is private from the start', async () => {
  checked = '10.0.0.5';
  opened = '10.0.0.5';
  await expect(safeFetch('http://recipes.example/', {})).rejects.toThrow(PRIVATE_ADDRESS);
});

test.each([
  'http://127.0.0.1/', 'http://2130706433/', 'http://0x7f.1/', 'http://169.254.169.254/latest/meta-data',
  'http://192.168.1.1/', 'http://[::1]/', 'http://[::ffff:127.0.0.1]/', 'http://[fd00::1]/',
])('refuses %s', async url => {
  await expect(validateRecipeUrl(url)).rejects.toThrow(PRIVATE_ADDRESS);
});

test('only opens web addresses', async () => {
  await expect(validateRecipeUrl('file:///etc/passwd')).rejects.toThrow('Only HTTP and HTTPS');
});
