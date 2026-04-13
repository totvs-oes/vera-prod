import { useEffect, useState, ChangeEvent } from 'react';

export type DecimalInputProps = {
  value: number;
  onChange: (n: number) => void;
  placeholder?: string;
  className?: string;
  maxFractionDigits?: number;
};

export function DecimalInput({ value, onChange, placeholder, className, maxFractionDigits = 3 }: DecimalInputProps) {
  const [input, setInput] = useState<string>('');
  const [focused, setFocused] = useState(false);
  const formatter = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: maxFractionDigits });

  useEffect(() => {
    if (focused) return;
    if (value === 0) setInput('');
    else setInput(formatter.format(value));
  }, [value, focused]);

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    setInput(raw);
    const parsed = raw.replace(',', '.');
    if (parsed === '' || parsed === '-' || parsed === '.') return;
    const n = parseFloat(parsed);
    if (!isNaN(n)) onChange(n);
  };

  const handleBlur = () => {
    setFocused(false);
    const parsed = input.replace(',', '.');
    const n = parseFloat(parsed);
    if (isNaN(n)) { setInput(''); onChange(0); }
    else { setInput(formatter.format(n)); onChange(n); }
  };

  return (
    <input
      className={className ?? 'bc-input'}
      type="text"
      inputMode="decimal"
      value={input}
      onChange={handleChange}
      onFocus={() => setFocused(true)}
      onBlur={handleBlur}
      placeholder={placeholder}
    />
  );
}
