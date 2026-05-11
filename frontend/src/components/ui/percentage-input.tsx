import { useEffect, useState, ChangeEvent } from 'react';

export type PercentageInputProps = {
  value: number; // fraction, e.g. 0.042 for 4.2%
  onChange: (n: number) => void;
  placeholder?: string;
  className?: string;
  disabled?: boolean;
};

export function PercentageInput({ value, onChange, placeholder, className, disabled }: PercentageInputProps) {
  const [input, setInput] = useState<string>('');

  useEffect(() => {
    if (value === 0) setInput('');
    else {
      const pct = Math.round(value * 100 * 1e6) / 1e6;
      setInput(String(pct).replace('.', ','));
    }
  }, [value]);

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    setInput(raw);
    const parsed = raw.replace(',', '.');
    if (parsed === '' || parsed === '-') return;
    const n = parseFloat(parsed);
    if (!isNaN(n)) onChange(Math.round((n / 100) * 1e10) / 1e10);
  };

  const handleBlur = () => {
    const parsed = input.replace(',', '.');
    const n = parseFloat(parsed);
    if (isNaN(n)) {
      setInput('');
      onChange(0);
    } else {
      const pct = Math.round(n * 1e6) / 1e6;
      setInput(String(pct).replace('.', ','));
      onChange(Math.round((n / 100) * 1e10) / 1e10);
    }
  };

  return (
    <input
      className={className ?? 'bc-input w-20'}
      type="text"
      inputMode="decimal"
      value={input}
      onChange={handleChange}
      onBlur={handleBlur}
      placeholder={placeholder}
      disabled={disabled}
    />
  );
}
