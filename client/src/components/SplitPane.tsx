import { useRef, useState } from 'react';

interface SplitPaneProps {
  left: React.ReactNode;
  right: React.ReactNode;
  initialRatio?: number;
  minRatio?: number;
  maxRatio?: number;
}

export function SplitPane({
  left,
  right,
  initialRatio = 50,
  minRatio = 25,
  maxRatio = 75,
}: SplitPaneProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [ratio, setRatio] = useState(initialRatio);
  const [dragging, setDragging] = useState(false);

  function onPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragging(true);

    const onMove = (ev: PointerEvent) => {
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect || rect.width === 0) return;
      const pct = ((ev.clientX - rect.left) / rect.width) * 100;
      setRatio(Math.min(maxRatio, Math.max(minRatio, pct)));
    };

    const onUp = () => {
      setDragging(false);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  }

  return (
    <div
      ref={containerRef}
      className={`h-full w-full flex overflow-hidden ${dragging ? 'select-none cursor-col-resize' : ''}`}
    >
      <div className="h-full overflow-hidden min-w-0" style={{ width: `${ratio}%` }}>
        {left}
      </div>

      <div
        onPointerDown={onPointerDown}
        className={`no-print w-1 shrink-0 cursor-col-resize relative group transition-colors ${
          dragging ? 'bg-[var(--accent)]' : 'bg-[var(--border-subtle)] hover:bg-[var(--accent)]/60'
        }`}
        title="Drag to resize"
      >
        <div className="absolute inset-y-0 -left-1 -right-1" />
      </div>

      <div className="h-full overflow-hidden flex-1 min-w-0">{right}</div>
    </div>
  );
}
