import { useState } from 'react';

const KEY = 'excuse.installHintDismissed';
const standalone = () =>
  window.matchMedia?.('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;

/** Safari may wipe offline data of sites not added to the home screen. */
export default function InstallHint() {
  const [hidden, setHidden] = useState(() => standalone() || localStorage.getItem(KEY) === '1');
  if (hidden) return null;
  return (
    <div className="hint row between">
      <span>Добавьте на экран «Домой», чтобы программа точно открылась без интернета.</span>
      <button className="link" onClick={() => { localStorage.setItem(KEY, '1'); setHidden(true); }}>Понятно</button>
    </div>
  );
}
