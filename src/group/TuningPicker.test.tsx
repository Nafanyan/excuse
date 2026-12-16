import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import TuningPicker from './TuningPicker';

test('choosing a preset emits its pitches', async () => {
  const onChange = vi.fn();
  render(<TuningPicker label="Нижний предел" kind="guitar" stringCount={6} value={null} onChange={onChange} />);
  await userEvent.selectOptions(screen.getByLabelText('Нижний предел'), 'D std');
  expect(onChange).toHaveBeenCalledWith([62, 57, 53, 48, 43, 38]);
});

test('only presets with matching string count are offered', () => {
  render(<TuningPicker label="Предел" kind="bass" stringCount={4} value={null} onChange={() => {}} />);
  const options = screen.getAllByRole('option').map((o) => o.textContent);
  expect(options).toContain('D std');
  expect(options).toContain('Вручную…');
  expect(screen.getAllByRole('option')).toHaveLength(1 + 10 + 1); // "не задан", 10 bass presets, manual
});

test('manual mode edits a single string', async () => {
  const onChange = vi.fn();
  render(<TuningPicker label="Предел" kind="bass" stringCount={4} value={[43, 38, 33, 28]} onChange={onChange} />);
  await userEvent.selectOptions(screen.getByLabelText('Предел'), 'manual');
  await userEvent.selectOptions(screen.getByLabelText('Струна 4'), 'D');
  expect(onChange).toHaveBeenLastCalledWith([43, 38, 33, 26]);
});
