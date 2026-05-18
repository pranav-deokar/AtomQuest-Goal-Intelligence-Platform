import { useEffect, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { clsx } from '../../lib/utils';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  children: ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl' | '2xl';
  footer?: ReactNode;
}

const sizeClasses = {
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-lg',
  xl: 'max-w-xl',
  '2xl': 'max-w-2xl',
};

export default function Modal({ open, onClose, title, subtitle, children, size = 'lg', footer }: ModalProps) {
  useEffect(() => {
    if (open) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => { document.body.style.overflow = ''; };
  }, [open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        onClick={onClose}
      />
      <div className={clsx(
        'relative w-full bg-[#141417] border border-white/[0.08] rounded-2xl shadow-2xl flex flex-col max-h-[90vh] animate-modalIn',
        sizeClasses[size]
      )}>
        {(title || subtitle) && (
          <div className="flex items-start justify-between px-6 py-5 border-b border-white/[0.06] flex-shrink-0">
            <div>
              {title && <h2 className="text-white font-semibold text-base">{title}</h2>}
              {subtitle && <p className="text-[#6B7280] text-sm mt-0.5">{subtitle}</p>}
            </div>
            <button
              onClick={onClose}
              className="text-[#4B5563] hover:text-white transition-colors ml-4 flex-shrink-0 mt-0.5"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        <div className="flex-1 overflow-y-auto px-6 py-5">
          {children}
        </div>

        {footer && (
          <div className="px-6 py-4 border-t border-white/[0.06] flex-shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
