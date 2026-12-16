import type { CacheReport } from './cache';

export default function OfflineStatus({ report }: { report: CacheReport | null }) {
  if (!report) return <p className="muted small">Проверяю, что скачано…</p>;
  if (report.failed) return <p className="warn small">Не удалось проверить, что скачано. Откройте программу с интернетом.</p>;
  if (report.missing.length === 0) return <p className="ok small">✓ Всё скачано, программа откроется без интернета</p>;
  return (
    <p className="warn small">
      Скачано для офлайна: {report.cached} из {report.total}. Не скачано: {report.missing.length} — откройте программу с интернетом.
    </p>
  );
}
