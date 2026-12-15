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
const dialogs: DialogRequest[] = [];

let clearingDialogs = false;
function enqueueDialog(request: DialogRequest) {
  const queued: DialogRequest = {
    ...request,
    resolve(value) {
      if (dialogs[0] !== queued) return;
      dialogs.shift();
      request.resolve(value);
      if (!clearingDialogs) activeDialogListener?.(dialogs[0] ?? null);
    },
  };
  dialogs.push(queued);
  if (dialogs.length === 1) activeDialogListener?.(queued);
}

export function cancelPendingDialogs() {
  if (!dialogs.length) return;
  clearingDialogs = true;
  try {
    while (dialogs.length) dialogs[0].resolve(null);
  } finally {
    clearingDialogs = false;
    activeDialogListener?.(null);
  }
}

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
    enqueueDialog({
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
    enqueueDialog({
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
      resolve(false);
      return;
    }
    enqueueDialog({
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
  if (dialogs.length) listener(dialogs[0]);
  return () => {
    if (activeDialogListener !== listener) return;
    activeDialogListener = null;
    cancelPendingDialogs();
  };
}
