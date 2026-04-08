import { ReactNode, useState, useEffect, useRef, InputHTMLAttributes } from "react";
import { Input } from "@/components/ui/input";

interface ParameterCardProps {
  icon: ReactNode;
  title: string;
  children: ReactNode;
}

const ParameterCard = ({ icon, title, children }: ParameterCardProps) => (
  <div className="glass-card p-5 space-y-3">
    <div className="flex items-center gap-2">
      <span className="text-primary">{icon}</span>
      <h3 className="font-display text-sm font-semibold tracking-wide uppercase text-foreground/80">
        {title}
      </h3>
    </div>
    {children}
  </div>
);

interface NumericInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange"> {
  value: number;
  onChange: (value: number) => void;
}

export const NumericInput = ({ value, onChange, ...props }: NumericInputProps) => {
  const [display, setDisplay] = useState(value === 0 ? "" : String(value));
  const isInternalChange = useRef(false);

  useEffect(() => {
    if (isInternalChange.current) {
      isInternalChange.current = false;
      return;
    }
    setDisplay(value === 0 ? "" : String(value));
  }, [value]);

  return (
    <Input
      type="number"
      {...props}
      value={display}
      onChange={(e) => {
        isInternalChange.current = true;
        setDisplay(e.target.value);
        onChange(e.target.value === "" ? 0 : Number(e.target.value));
      }}
    />
  );
};

export default ParameterCard;
