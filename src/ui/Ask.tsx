import { useEffect, useRef } from 'react';
import { strings } from '../strings';

export interface Question {
  text: string;
  confirm: string;
  yes: () => void;
}

export function Ask({ question, onClose }: { question: Question; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => dialog.current!.showModal(), []);
  return (
    <dialog ref={dialog} onClose={onClose}>
      <p>{question.text}</p>
      <button
        onClick={() => {
          onClose();
          question.yes();
        }}
      >
        {question.confirm}
      </button>
      <button autoFocus onClick={onClose}>
        {strings.cancel}
      </button>
    </dialog>
  );
}
