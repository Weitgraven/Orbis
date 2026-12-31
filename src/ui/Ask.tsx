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
      <div className="buttons end">
        <button autoFocus onClick={onClose}>
          {strings.cancel}
        </button>
        <button
          className="danger"
          onClick={() => {
            onClose();
            question.yes();
          }}
        >
          {question.confirm}
        </button>
      </div>
    </dialog>
  );
}
