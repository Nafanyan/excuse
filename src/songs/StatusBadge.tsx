import { STATUS_LABELS, type SongStatus } from '../data/types';

export default function StatusBadge({ status }: { status: SongStatus }) {
  return <span className={`badge status-${status}`}>{STATUS_LABELS[status]}</span>;
}
