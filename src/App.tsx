import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';

function Placeholder({ title }: { title: string }) {
  return <h1>{title}</h1>;
}

export default function App() {
  return (
    <HashRouter>
      <Routes>
        <Route path="/login" element={<Placeholder title="Вход" />} />
        <Route path="/songs" element={<Placeholder title="Песни" />} />
        <Route path="/songs/:id" element={<Placeholder title="Песня" />} />
        <Route path="/check" element={<Placeholder title="Проверить песню" />} />
        <Route path="/setlists" element={<Placeholder title="Программы" />} />
        <Route path="/setlists/:id" element={<Placeholder title="Программа" />} />
        <Route path="/concert/:setlistId/:position" element={<Placeholder title="Концерт" />} />
        <Route path="/group" element={<Placeholder title="Группа" />} />
        <Route path="*" element={<Navigate to="/songs" replace />} />
      </Routes>
    </HashRouter>
  );
}
