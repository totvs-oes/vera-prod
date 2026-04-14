import { useEffect, useState, ChangeEvent } from 'react';

export type CurrencyInputProps = {
  value: number;
  onChange: (n: number) => void;
  onBlur?: () => void;
  placeholder?: string;
  className?: string;
};

const formatter = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function parseInput(raw: string): number {
  const normalized = raw.trim().replace(/\./g, '').replace(',', '.');
  const n = parseFloat(normalized);
  return isNaN(n) ? 0 : n;
}

export function CurrencyInput({ value, onChange, onBlur: onBlurProp, placeholder, className }: CurrencyInputProps) {
  const [input, setInput] = useState<string>('');
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (focused) return;
    if (value === 0) setInput('');
    else setInput(formatter.format(value));
  }, [value, focused]);

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    const clean = raw.replace(/\./g, '').replace(/[^0-9,]/g, '');
    const parts = clean.split(',');
    const intFormatted = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    const formatted = parts.length > 1 ? intFormatted + ',' + parts[1].slice(0, 2) : intFormatted;
    setInput(formatted);
    onChange(parseInput(formatted));
  };

  const handleBlur = () => {
    setFocused(false);
    if (input === '' || input === '-') {
      onChange(0);
      setInput('');
    } else {
      const n = parseInput(input);
      onChange(n);
      setInput(n === 0 ? '' : formatter.format(n));
    }
    onBlurProp?.();
  };

  return (
    <input
      className={className ?? 'bc-input'}
      type="text"
      inputMode="decimal"
      value={input}
      onFocus={() => setFocused(true)}
      onChange={handleChange}
      onBlur={handleBlur}
      placeholder={placeholder}
    />
  );
}
