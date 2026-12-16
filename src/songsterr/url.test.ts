import { parseSongsterrUrl } from './url';

test.each([
  ['https://www.songsterr.com/a/wsa/metallica-enter-sandman-tab-s19', 19],
  ['https://www.songsterr.com/a/wsa/metallica-enter-sandman-tab-s19t2', 19],
  ['https://songsterr.com/a/wsa/nirvana-smells-like-teen-spirit-tab-s269?x=1', 269],
])('parses %s', (url, id) => {
  expect(parseSongsterrUrl(url)?.songId).toBe(id);
});

test('suggests a title from the slug', () => {
  expect(parseSongsterrUrl('https://www.songsterr.com/a/wsa/metallica-enter-sandman-tab-s19')?.slugTitle).toBe('Metallica Enter Sandman');
});

test.each(['https://example.com/a/wsa/x-tab-s19', 'not a url', 'https://www.songsterr.com/'])('rejects %s', (url) => {
  expect(parseSongsterrUrl(url)).toBeNull();
});
