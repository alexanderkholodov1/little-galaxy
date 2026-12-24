import { expect, it } from 'vitest';
import { isRudeName, publicMaker } from './rude.js';

it.each([
  'puta', 'PUTA', 'Pùtá', 'puuuta', 'p.u.t.a', 'p u t a', 'put4', 'puta99', '99puta', 'el puto amo', 'mierda', 'm1erda',
  'mierdita', 'coño', 'cu1o', 'hijodeputa', 'Hijueputa', 'verga', 'concha tu madre', 'Concha de tu madre', 'pendejito',
  'fuck', 'FUCKYOU', 'fuuuck', 'f_u_c_k', 'sh1t', 'b1tch', '$hit', 'a$$', 'nazi', 'Hitler', 'ｆｕｃｋ', 'fu\u200bck',
])('refuses %j', (name) => expect(isRudeName(name)).toBe(true));

it.each([
  'Penélope', 'Vergara', 'computadora', 'Concha', 'Cassandra', 'Cass', 'Ana1', 'Ana 1', 'Ana55', 'cono', 'Diputado', 'Putumayo',
  'Scunthorpe', 'Hancock', 'Dickson', 'Ashita', 'Nazira', 'Penne', 'Kike', 'Isis', 'Sexto', 'Analía', 'Essex', 'Cullen',
  'rabbit chaser', 'Reputación', 'gmr cgjhkljmblhkg', 'david vega', 'BICHO', 'Rick', 'J R', 'A B C', '1455', 'Stochastic', 'José',
  'Culiacán', 'Titania', 'Moncada', 'Año 2026', 'Cagliari', 'Pedro', 'Pollo', 'Vergel', 'Mamá', 'Anónimo', 'Anonymous',
])('accepts %j', (name) => expect(isRudeName(name)).toBe(false));

it('shows a rude maker as anonymous and leaves every other maker as it was', () => {
  expect(publicMaker({ name: 'puta', anon: false })).toEqual({ name: '', anon: true });
  const maker = { name: 'Penélope', anon: false };
  expect(publicMaker(maker)).toBe(maker);
  expect(publicMaker(undefined)).toBeUndefined();
});
