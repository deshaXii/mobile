import React from 'react';

type Props = React.InputHTMLAttributes<HTMLInputElement> & {
  label?: string;
  hint?: string;
  enableVoice?: boolean;
};

/**
 * react-hook-form passes `ref` which is special on custom components,
 * so we must forwardRef to attach it to the actual <input>.
 *
 * enableVoice: shows a small mic button that fills the field using Web Speech API (if available).
 */
export const Input = React.forwardRef<HTMLInputElement, Props>(function Input(
  { label, hint, className = '', enableVoice = true, ...props },
  ref
) {
  const innerRef = React.useRef<HTMLInputElement | null>(null);

  React.useImperativeHandle(ref, () => innerRef.current as HTMLInputElement);

  const startVoice = () => {
    const w: any = window as any;
    const SR = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SR) {
      alert('ميزة الصوت غير مدعومة في المتصفح الحالي');
      return;
    }
    const rec = new SR();
    rec.lang = 'ar-EG';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (e: any) => {
      const text = e.results?.[0]?.[0]?.transcript ?? '';
      if (innerRef.current) {
        innerRef.current.value = text;
        innerRef.current.dispatchEvent(new Event('input', { bubbles: true }));
        innerRef.current.dispatchEvent(new Event('change', { bubbles: true }));
      }
    };
    rec.start();
  };

  return (
    <label className="block">
      {label && <div className="mb-1 text-sm text-slate-700">{label}</div>}
      <div className="relative">
        <input
          ref={innerRef}
          className={`w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-slate-300 ${enableVoice ? 'pl-10' : ''} ${className}`}
          {...props}
        />
        {enableVoice && (
          <button
            type="button"
            onClick={startVoice}
            title="إملاء بالصوت"
            className="absolute left-2 top-1/2 -translate-y-1/2 h-7 w-7 rounded-full border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
          >
            🎤
          </button>
        )}
      </div>
      {hint && <div className="mt-1 text-xs text-slate-500">{hint}</div>}
    </label>
  );
});
