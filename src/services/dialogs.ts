export type DialogMode = 'prompt' | 'alert' | 'confirm';

export interface DialogRequest {
  mode: DialogMode;
  title: string;
  description?: string;
  placeholder?: string;
  defaultValue?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  resolve: (value: string | boolean | null) => void;
}

let activeDialogListener: ((req: DialogRequest | null) => void) | null = null;

/**
 * Electron-safe replacement for window.prompt().
 * Avoids native Windows dialogs that steal Chromium keyboard focus.
 */
export function openTextPrompt(
  title: string,
  defaultValue = '',
  options?: { description?: string; placeholder?: string; confirmLabel?: string }
): Promise<string | null> {
  return new Promise((resolve) => {
    if (!activeDialogListener) {
      resolve(defaultValue || null);
      return;
    }
    activeDialogListener({
      mode: 'prompt',
      title,
      defaultValue,
      description: options?.description,
      placeholder: options?.placeholder,
      confirmLabel: options?.confirmLabel,
      resolve: (val) => resolve(typeof val === 'string' ? val : null),
    });
  });
}

/**
 * Electron-safe replacement for window.alert().
 */
export function openAlertDialog(
  message: string,
  title = 'Aviso'
): Promise<void> {
  return new Promise((resolve) => {
    if (!activeDialogListener) {
      resolve();
      return;
    }
    activeDialogListener({
      mode: 'alert',
      title,
      description: message,
      confirmLabel: 'OK',
      resolve: () => resolve(),
    });
  });
}

/**
 * Electron-safe replacement for window.confirm().
 */
export function openConfirmDialog(
  message: string,
  title = 'Confirmar Ação',
  options?: { confirmLabel?: string; cancelLabel?: string }
): Promise<boolean> {
  return new Promise((resolve) => {
    if (!activeDialogListener) {
      resolve(true);
      return;
    }
    activeDialogListener({
      mode: 'confirm',
      title,
      description: message,
      confirmLabel: options?.confirmLabel || 'Confirmar',
      cancelLabel: options?.cancelLabel || 'Cancelar',
      resolve: (val) => resolve(Boolean(val)),
    });
  });
}

export function subscribeDialogs(listener: (request: DialogRequest | null) => void): () => void {
  activeDialogListener = listener;
  return () => {
    if (activeDialogListener === listener) activeDialogListener = null;
  };
}
