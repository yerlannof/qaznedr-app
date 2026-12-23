import { safeReturnPath } from '@/lib/auth/return-path';

it.each([
  ['/ru/gold', '/ru/gold'],
  ['/zh/gold/AU-0102?a=1', '/zh/gold/AU-0102?a=1'],
  ['/ru/gold#x', '/ru/gold'],
  ['/ru/../en/leads', '/en/leads'],
])('own page %s', (raw, path) => expect(safeReturnPath(raw)).toBe(path));

it.each([
  'https://evil.example/',
  'https://qaznedr.kz.evil.example/',
  'javascript:alert(1)',
  '//evil.example',
  '/\\evil.example',
  '/\t/evil.example',
  '/\n/evil.example',
  '/.//evil.example',
  '/ru/..//evil.example',
  '/%2e//evil.example',
  'ru/gold',
  '',
  '/' + 'a'.repeat(600),
  null,
  undefined,
  ['/ru/gold'],
])('refused: %j', (raw) => expect(safeReturnPath(raw)).toBeNull());
