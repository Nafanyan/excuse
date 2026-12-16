import * as alphaTab from '@coderline/alphatab';

/** Builds a GP7 file from alphaTex, so tests need no binary fixtures. */
export function makeFixtureGp(tex: string): Uint8Array {
  const settings = new alphaTab.Settings();
  const importer = new alphaTab.importer.AlphaTexImporter();
  importer.initFromString(tex, settings);
  return new alphaTab.exporter.Gp7Exporter().export(importer.readScore(), settings);
}

export const BAND_TEX = `\\title "Тест" \\artist "Excuse" \\tempo 140
\\track "Guitar 1" \\staff {tabs} \\tuning (D4 A3 F3 C3 G2 D2) \\instrument 30
:4 3.3 5.3 7.3 5.6 |
\\track "Guitar 2" \\staff {tabs} \\tuning (D4 A3 F3 C3 G2 D2) \\instrument 29
:4 0.6 0.6 0.6 0.6 |
\\track "Bass" \\staff {tabs} \\tuning (F2 C2 G1 D1) \\instrument 34
:4 0.4 2.4 3.4 5.4 |`;
