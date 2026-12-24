// The vocabulary no public nickname may use. One list for every place: the phone that asks for the name, the store that
// saves it, and every screen that shows someone else's (there a rude name reads as anonymous; the keeper still sees it).
// Words are compared whole, so Penélope, Vergara, computadora or Cassandra pass. STEMS are found inside a word: only
// what no real name contains belongs there. Isis and Kike are names, so they are not in the list.
const WORDS = [
  // Spanish
  'culo', 'culos', 'culito', 'culero', 'culera', 'puta', 'putas', 'puto', 'putos', 'putita', 'putito', 'putazo', 'putona',
  'putisima', 'reputa', 'ptm', 'hdp', 'hpta', 'ctm', 'verga', 'vergas', 'vergazo', 'vergon', 'pene', 'penes', 'pito',
  'polla', 'pollas', 'picha', 'pija', 'pijas', 'chota', 'chucha', 'chuchas', 'coño', 'coños', 'cojon', 'cojones', 'cojudo',
  'cojuda', 'joder', 'jodete', 'follar', 'follame', 'zorra', 'zorras', 'ramera', 'maricon', 'marica', 'maricas', 'mamon',
  'mamona', 'mamada', 'mamadas', 'mamahuevo', 'teta', 'tetas', 'vagina', 'semen', 'sexo', 'porno', 'caca', 'cagar', 'cagada',
  'cagon', 'cagona', 'chinga', 'chingue', 'verguita', 'imbecil', 'estupido', 'estupida', 'idiota',
  'retrasado', 'retrasada', 'mongolico', 'mongolica', 'sudaca', 'sudacas', 'violador', 'violar', 'violacion', 'matate',
  'suicidate', 'pajero', 'pajera', 'orgasmo',
  // English
  'ass', 'asses', 'arse', 'dick', 'dicks', 'cock', 'cocks', 'cunt', 'cunts', 'pussy', 'pussies', 'penis', 'boobs', 'tits',
  'titties', 'cum', 'cumshot', 'sex', 'porn', 'pornhub', 'anal', 'anus', 'dildo', 'shit', 'shitty', 'bullshit',
  'whore', 'whores', 'slut', 'sluts', 'fag', 'fags', 'retard', 'retarded', 'tranny', 'rape', 'rapist', 'coon', 'spic',
  'chink', 'wank', 'wanker', 'twat', 'prick', 'bastard', 'kys', 'stfu', 'milf', 'xxx',
  // hate
  'nazi', 'nazis', 'hitler', 'kkk', 'heil',
];
const STEMS = [
  'mierd', 'cabron', 'pendej', 'gilipoll', 'hijueput', 'hijeput', 'hijoput', 'hijodeput', 'jueput', 'putamadre', 'malparid',
  'gonorrea', 'culiad', 'culead', 'conchetumare', 'conchatumadre', 'conchetumadre', 'chuchatumadre', 'chupapija', 'chupaverga',
  'mamaverga', 'caraverga', 'careverga', 'chingad', 'chingat', 'maricon', 'pedofil', 'pederast',
  'fuck', 'asshole', 'bitch', 'nigger', 'nigga', 'faggot', 'motherf', 'cocksuck', 'dickhead', 'jerkoff', 'blowjob', 'pedophil',
  'paedophil', 'siegheil', 'heilhitler', 'killyourself',
];
// Said with innocent words, one after the other.
const PHRASES = [/\bconcha (de )?(tu|su) (madre|hermana)\b/u, /\b(tu|su) madre en tanga\b/u, /\bkill your ?self\b/u];
const LEET: Record<string, string> = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '8': 'b', '9': 'g', '@': 'a', $: 's', '!': 'i', '|': 'i', '€': 'e' };
// ñ is a letter of its own: "coño" is refused and "cono" is a cone.
const flat = (text: string) =>
  text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/\p{Cf}+/gu, '')
    .replace(/n\u0303|ñ/gu, '\u0001')
    .normalize('NFD')
    .replace(/\p{M}+/gu, '')
    .replace(/\u0001/gu, 'ñ');
// A letter held down counts once: vowels however many, consonants from three on ("Penne" is not the shorter word).
const held = (word: string) =>
  word.replace(/(.)\1*/gu, (run, letter: string) =>
    run.length > 1 ? `${letter}{${run.length},}` : /[aeiou]/u.test(letter) ? `${letter}+` : `(?:${letter}|${letter}{3,})`,
  );
const WHOLE = new RegExp(`^(?:${WORDS.map((word) => held(flat(word))).join('|')})$`, 'u');
const INSIDE = new RegExp(STEMS.map((word) => held(flat(word))).join('|'), 'u');
const letters = (token: string) => token.replace(/[^\p{L}]/gu, (sign) => LEET[sign] ?? '');

export function isRudeName(name: string) {
  const text = flat(name);
  if (PHRASES.some((phrase) => phrase.test(text.replace(/[^\p{L}\p{N}]+/gu, ' ')))) return true;
  const tokens = text.split(/[^\p{L}\p{N}@$!|€]+/u).filter(Boolean);
  // "p u t a", "p.u.t.a": letters written one by one are read together
  let spelled = '';
  for (const token of [...tokens, '']) {
    if ([...token].length === 1) spelled += token;
    else {
      if (spelled.length > 2) tokens.push(spelled);
      spelled = '';
    }
  }
  return tokens.some((token) => {
    if (!/\p{L}/u.test(token)) return false;
    // digits read as letters, digits only added at the ends ("puta99") and digits left out
    const readings = [letters(token), token.replace(/^[^\p{L}]+|[^\p{L}]+$/gu, ''), token.replace(/[^\p{L}]+/gu, '')];
    // a 1 between letters may also be an l ("cu1o"), never at the end ("Ana1")
    readings.push(letters(readings[1] ?? ''), letters((readings[1] ?? '').replace(/1/gu, 'l')));
    return readings.some((word) => WHOLE.test(word) || INSIDE.test(word));
  });
}

/** Who made a body, as anyone else reads it. */
export function publicMaker<T extends { name?: string; anon?: boolean } | null | undefined>(maker: T): T {
  return maker?.name && isRudeName(maker.name) ? { ...maker, name: '', anon: true } : maker;
}
