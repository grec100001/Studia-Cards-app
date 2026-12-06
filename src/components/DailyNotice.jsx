import { forwardRef, useId, useImperativeHandle, useRef } from "react";

const confirmedDays = new Map();

function hasConfirmedToday(confirmationKey) {
  const today = new Date().toDateString();
  if (confirmedDays.get(confirmationKey) === today) return true;
  try {
    return localStorage.getItem(confirmationKey) === today;
  } catch {
    return false;
  }
}

const DailyNotice = forwardRef(function DailyNotice({ children, confirmationKey, title, onConfirm }, ref) {
  const dialogRef = useRef(null);
  const titleId = useId();

  useImperativeHandle(ref, () => ({
    showIfNeeded() {
      if (hasConfirmedToday(confirmationKey)) return false;
      dialogRef.current.showModal();
      return true;
    },
  }), [confirmationKey]);

  function confirmNotice() {
    const today = new Date().toDateString();
    confirmedDays.set(confirmationKey, today);
    try {
      localStorage.setItem(confirmationKey, today);
    } catch {
      // Keep the confirmation in memory when storage is unavailable.
    }
    dialogRef.current.close();
    onConfirm?.();
  }

  return (
    <dialog
      ref={dialogRef}
      onCancel={(event) => event.preventDefault()}
      aria-labelledby={titleId}
      className="m-auto max-h-[85vh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-xl border border-gray-700 bg-gray-900 p-5 text-gray-200 backdrop:bg-black/70 sm:p-6"
    >
      <h3 id={titleId} className="text-lg font-semibold text-white">{title}</h3>
      {children}
      <div className="text-right">
        <button type="button" onClick={confirmNotice} autoFocus className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-on-accent hover:bg-indigo-500">
          Entendi
        </button>
      </div>
    </dialog>
  );
});

export default DailyNotice;
