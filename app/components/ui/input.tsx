import { InputHTMLAttributes, SelectHTMLAttributes, ReactNode } from 'react';

interface FieldProps {
  label?: string;
  children: ReactNode;
  className?: string;
}

export function Field({ label, children, className = '' }: FieldProps) {
  return (
    <div className={className}>
      {label && (
        <label className="text-xs font-medium theme-muted uppercase tracking-wider block mb-1.5">
          {label}
        </label>
      )}
      {children}
    </div>
  );
}

const inputStyles =
  'w-full border theme-border rounded-xl px-4 py-2.5 text-sm theme-heading outline-none transition-colors focus:border-indigo-500/70 focus:ring-2 focus:ring-indigo-500/20 placeholder:theme-muted';

export function Input({ className = '', style, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={`${inputStyles} ${className}`} style={{ background: 'var(--input-bg)', ...style }} {...props} />;
}

export function Select({ className = '', style, children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={`${inputStyles} ${className}`} style={{ background: 'var(--input-bg)', ...style }} {...props}>
      {children}
    </select>
  );
}
