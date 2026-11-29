/**
 * Background music played by the TV between and under the questions: instrumental, CC0 (public domain),
 * from OpenGameArt; files in web/public/music/, credited in the README. The server keeps which one plays
 * so the TV and the remote agree on it.
 */
export type Track = { file: string; title: string; author: string };

export const TRACKS: readonly Track[] = [
  { file: 'apple-cider.ogg', title: 'Apple Cider', author: 'Zane Little Music' },
  { file: 'bossa-nova.ogg', title: 'Bossa Nova', author: 'Joth' },
  { file: 'bossa-shop-theme-in-low-fi-and-hd.ogg', title: 'Bossa Shop Theme, in Low-Fi and HD', author: 'SpringySpringo' },
  { file: 'bossa-town.ogg', title: 'Bossa Town', author: 'KarateStudios' },
  { file: 'chill-main-menu-music.ogg', title: 'Chill Main Menu music', author: 'HaelDB' },
  { file: 'cozy-puzzle-in-game-1.ogg', title: 'Cozy Puzzle In-Game 1', author: 'MintoDog' },
  { file: 'enchanted-tiki-86.ogg', title: 'Enchanted Tiki 86', author: 'cynicmusic' },
  { file: 'feel-good-island.ogg', title: 'Feel good island', author: 'HaelDB' },
  { file: 'freejazz-medley-loop.ogg', title: 'FreeJazz Medley Loop', author: 'sauer2' },
  { file: 'funky-disco-beats-to-boogiewoogie-to.ogg', title: 'Funky Disco Beats to Boogie/Woogie to', author: 'Fupi' },
  { file: 'funky-hip-hop-lofi-jam.ogg', title: 'Funky Hip Hop Lofi Jam', author: 'omfgdude' },
  { file: 'gumdrops-rose-cheeked-countenance.ogg', title: 'Gumdrop\'s Rose-Cheeked Countenance', author: 'Spring Spring' },
  { file: 'happy-clappy-loop.ogg', title: 'Happy Clappy Loop', author: 'OwlishMedia' },
  { file: 'happy-loop.ogg', title: 'Happy Loop', author: 'wipics' },
  { file: 'mad-bossa.ogg', title: 'Mad Bossa', author: 'Spring Spring' },
  { file: 'shop-theme.ogg', title: 'Shop Theme', author: 'CleytonKauffman' },
  { file: 'two-left-socks.ogg', title: 'Two Left Socks', author: 'congusbongus' },
  { file: 'which-brand-of-mustard-shall-i-buy.ogg', title: 'Which Brand Of Mustard Shall I Buy', author: 'congusbongus' },
];

export const trackUrl = (t: Track) => `/music/${t.file}`;
