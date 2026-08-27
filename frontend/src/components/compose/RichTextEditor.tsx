import { useRef } from 'react';

interface Props { value: string; onChange: (html: string) => void; }

/** Lightweight toolbar editor (B/I/U/lists/align/quote) matching the Figma toolbar. */
export function RichTextEditor({ value, onChange }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const exec = (cmd: string, arg?: string) => {
    ref.current?.focus();
    document.execCommand(cmd, false, arg);
    onChange(ref.current?.innerHTML ?? '');
  };

  const TB = ({ onClick, children, title }: any) => (
    <button type="button" title={title} onMouseDown={(e) => e.preventDefault()} onClick={onClick}
      className="rounded px-2 py-1 text-xs text-gray-600 hover:bg-gray-100">{children}</button>
  );

  return (
    <div className="rounded-lg bg-gray-100 p-3">
      <div className="flex flex-wrap items-center gap-1 rounded-lg bg-white px-2 py-1.5 shadow-sm">
        <TB title="Undo" onClick={() => exec('undo')}>↺</TB>
        <TB title="Redo" onClick={() => exec('redo')}>↻</TB>
        <span className="mx-1 h-4 w-px bg-gray-200" />
        <TB title="Bold" onClick={() => exec('bold')}><b>B</b></TB>
        <TB title="Italic" onClick={() => exec('italic')}><i>I</i></TB>
        <TB title="Underline" onClick={() => exec('underline')}><u>U</u></TB>
        <span className="mx-1 h-4 w-px bg-gray-200" />
        <TB title="Align left" onClick={() => exec('justifyLeft')}>⇤</TB>
        <TB title="Align center" onClick={() => exec('justifyCenter')}>⇔</TB>
        <TB title="Ordered list" onClick={() => exec('insertOrderedList')}>1.</TB>
        <TB title="Bullet list" onClick={() => exec('insertUnorderedList')}>•</TB>
        <TB title="Quote" onClick={() => exec('formatBlock', 'blockquote')}>❝</TB>
        <TB title="Clear formatting" onClick={() => exec('removeFormat')}>⌫</TB>
      </div>
      <div
        ref={ref}
        contentEditable
        data-placeholder="Type your reply…"
        className="min-h-[260px] px-2 py-3 text-sm"
        onInput={() => onChange(ref.current?.innerHTML ?? '')}
        dangerouslySetInnerHTML={{ __html: value }}
      />
    </div>
  );
}
