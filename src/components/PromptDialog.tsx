import { AlertTriangle, Feather, Info, X } from 'lucide-react';
import React, { useEffect, useId, useRef, useState } from 'react';
import { OrnateFrame } from './OrnateFrame';

import { subscribeDialogs, type DialogRequest } from '../services/dialogs';

export const PromptDialogHost: React.FC = () => {
  const [req, setReq] = useState<DialogRequest | null>(null);
  const [value, setValue] = useState('');
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const confirmBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    return subscribeDialogs((nextReq) => {
      setReq(nextReq);
      setValue(nextReq?.defaultValue ?? '');
    });
  }, []);

  useEffect(() => {
    if (!req) return;
    const previousFocus = document.activeElement;
    const t = window.setTimeout(() => {
      if (req.mode === 'prompt') {
        inputRef.current?.focus();
        inputRef.current?.select();
      } else {
        confirmBtnRef.current?.focus();
      }
    }, 25);
    return () => {
      window.clearTimeout(t);
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus();
    };
  }, [req]);

  useEffect(() => {
    if (!req) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Tab') {
        const controls = dialogRef.current?.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled)');
        if (!controls?.length) return;
        const first = controls[0];
        const last = controls[controls.length - 1];
        if (e.shiftKey && document.activeElement === first || !e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          (e.shiftKey ? last : first).focus();
        }
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        const resolver = req.resolve;
        setReq(null);
        resolver(req.mode === 'confirm' ? false : null);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [req]);

  if (!req) return null;

  const handleClose = (result: string | boolean | null) => {
    const resolver = req.resolve;
    setReq(null);
    resolver(result);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (req.mode === 'prompt') {
      const trimmed = value.trim();
      handleClose(trimmed || null);
    } else {
      handleClose(true);
    }
  };

  return (
    <div
      data-modal-overlay="true"
      data-prompt-dialog="true"
      data-mode={req.mode}
      ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby={titleId}
      className="fixed inset-0 z-[130] bg-[#040508]/80 backdrop-blur-[3px] flex items-center justify-center p-4"
      onClick={() => handleClose(req.mode === 'confirm' ? false : null)}
    >
      <div className="w-full max-w-md animate-modal-unfurl" onClick={(e) => e.stopPropagation()}>
        <OrnateFrame className="decision-panel rpg-glass-panel rounded-lg p-5 space-y-4 shadow-2xl">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              {req.mode === 'confirm' ? (
                <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
              ) : req.mode === 'alert' ? (
                <Info className="w-5 h-5 text-sky-400 shrink-0 mt-0.5" />
              ) : <Feather className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />}
              <div className="min-w-0">
                <h3 id={titleId} className="font-display font-bold text-base text-amber-100">{req.title}</h3>
                {req.description && (
                  <p
                    className="text-xs mt-1 max-h-[55vh] overflow-y-auto break-words whitespace-pre-line leading-relaxed"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    {req.description}
                  </p>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => handleClose(req.mode === 'confirm' ? false : null)}
              className="rpg-card p-1.5 rounded cursor-pointer hover:border-amber-400/60 shrink-0"
              aria-label="Fechar"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {req.mode === 'prompt' && (
              <input
                ref={inputRef}
                aria-labelledby={titleId}
                value={value}
                maxLength={40}
                onChange={(e) => setValue(e.target.value)}
                placeholder={req.placeholder || 'Digite aqui...'}
                className="rpg-input w-full text-sm"
              />
            )}

            <div className="flex items-center justify-end gap-2">
              {req.mode !== 'alert' && (
                <button
                  type="button"
                  onClick={() => handleClose(req.mode === 'confirm' ? false : null)}
                  className="rpg-card px-3.5 py-1.5 rounded-md text-xs font-display font-semibold cursor-pointer"
                >
                  {req.cancelLabel || 'Cancelar'}
                </button>
              )}
              <button
                ref={confirmBtnRef}
                type="submit"
                className="rpg-btn-primary px-4 py-1.5 rounded-md text-xs font-display font-bold cursor-pointer"
              >
                {req.confirmLabel || 'Confirmar'}
              </button>
            </div>
          </form>
        </OrnateFrame>
      </div>
    </div>
  );
};
