import { render, screen } from '@testing-library/react';
import VerdictCard from './VerdictCard';

const D_STD = [62, 57, 53, 48, 43, 38];

test('fits', () => {
  render(<VerdictCard result={{ verdict: { kind: 'fits' }, warnings: [] }} songTuning={D_STD} />);
  expect(screen.getByText('✅ Подходит: песня в D std, это в ваших пределах')).toBeInTheDocument();
});

test.each([
  [1, '⬆️ Поднять на 1 полутон → Eb std'],
  [2, '⬆️ Поднять на 2 полутона → E std'],
  [-5, '⬇️ Опустить на 5 полутонов → A std'],
])('shift %i', (k, text) => {
  render(<VerdictCard result={{ verdict: { kind: 'shift', semitones: k }, warnings: [] }} songTuning={D_STD} />);
  expect(screen.getByText(text)).toBeInTheDocument();
});

test('impossible lists each blocker', () => {
  render(<VerdictCard result={{ verdict: { kind: 'impossible', blockers: [
    { instrumentLabel: 'Гитара 1', min: -2, max: 0 },
    { instrumentLabel: 'Гитара 2', min: null, max: null },
  ] }, warnings: [] }} songTuning={D_STD} />);
  expect(screen.getByText('❌ Не влезает')).toBeInTheDocument();
  expect(screen.getByText('Гитара 1: можно сдвинуть от −2 до 0')).toBeInTheDocument();
  expect(screen.getByText('Гитара 2: этот строй не подходит ни при каком сдвиге')).toBeInTheDocument();
});

test('nothing to check', () => {
  render(<VerdictCard result={{ verdict: { kind: 'nothing-to-check' }, warnings: [] }} songTuning={null} />);
  expect(screen.getByText('Нет гитарных и басовых партий для проверки')).toBeInTheDocument();
});

test('warnings are shown', () => {
  render(<VerdictCard result={{ verdict: { kind: 'fits' }, warnings: [
    { kind: 'no-range', instrumentLabel: 'Бас' },
    { kind: 'shape-differs', instrumentLabel: 'Гитара', trackTuningName: 'Drop C' },
  ] }} songTuning={D_STD} />);
  expect(screen.getByText('Бас: пределы строя не заданы, не проверялся')).toBeInTheDocument();
  expect(screen.getByText('Гитара: в песне Drop C, это другой тип строя')).toBeInTheDocument();
});
