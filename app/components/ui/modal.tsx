'use client';

import { ReactNode, useEffect } from 'react';
import { IconClose } from './icons';
import { Button } from './button';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
}

export function Modal({ open, onClose, title, description, children }: ModalProps) {
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', handler);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handler);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-md glass-panel rounded-2xl p-6 shadow-2xl animate-fade-in">
        <div className="flex items-start justify-between gap-4 mb-4">
          <div>
            <h3 className="text-lg font-semibold theme-heading">{title}</h3>
            {description && <p className="text-sm theme-muted mt-1">{description}</p>}
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg theme-muted hover:theme-heading theme-surface-hover transition-colors"
            aria-label="Close"
          >
            <IconClose className="w-4 h-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function ModalActions({ onCancel, submitLabel, cancelLabel = 'Cancel' }: { onCancel: () => void; submitLabel: string; cancelLabel?: string }) {
  return (
    <div className="flex gap-3 mt-5">
      <Button type="button" variant="secondary" className="flex-1" onClick={onCancel}>
        {cancelLabel}
      </Button>
      <Button type="submit" className="flex-1">
        {submitLabel}
      </Button>
    </div>
  );
}
