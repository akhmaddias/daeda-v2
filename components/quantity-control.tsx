'use client';

import { Minus, Plus } from 'lucide-react';
import { Button } from './ui/button';

export function QuantityControl({ label, quantity, onChange }: {
  label: string;
  quantity: number;
  onChange: (change: number) => void;
}) {
  return (
    <div className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-secondary p-0.5" role="group" aria-label={label}>
      <Button size="icon" variant="ghost" className="size-11 rounded-full" disabled={quantity === 0} aria-label={`Убрать · ${label}`} onClick={() => onChange(-1)}>
        <Minus aria-hidden />
      </Button>
      <span className="min-w-5 text-center text-sm font-semibold tabular-nums" aria-live="polite">{quantity}</span>
      <Button size="icon" variant="ghost" className="size-11 rounded-full" aria-label={`Добавить · ${label}`} onClick={() => onChange(1)}>
        <Plus aria-hidden />
      </Button>
    </div>
  );
}
