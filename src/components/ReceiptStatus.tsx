type ReceiptStatusProps = {
  status: 'completed' | 'pending' | 'failed';
  badge?: boolean;
};

export function alignExportedReceiptStatuses(document: Document) {
  document.querySelectorAll<SVGElement>('.receipt-status-label').forEach(label => {
    // SVGs are serialized as images by html2canvas. Resolve inherited theme
    // colors and fonts first so the exported artwork matches the live SVG.
    const view = document.defaultView;
    if (!view) return;
    [label, ...Array.from(label.querySelectorAll<SVGElement>('*'))].forEach(element => {
      const style = view.getComputedStyle(element);
      element.style.fill = style.fill;
      element.style.stroke = style.stroke;
      element.style.fontFamily = style.fontFamily;
      element.style.fontSize = style.fontSize;
      element.style.fontWeight = style.fontWeight;
    });
  });
}

/** Symbol and title share one SVG so canvas cannot shift their baselines. */
export function ReceiptStatus({ status, badge = false }: ReceiptStatusProps) {
  const title = status === 'completed' ? 'Completed' : status === 'pending' ? 'Pending' : 'Cancel';
  const width = status === 'completed' ? 98 : status === 'pending' ? 80 : 70;
  return <svg className="receipt-status-label" xmlns="http://www.w3.org/2000/svg" width={width} height="20" viewBox={`0 0 ${width} 20`} role="img" aria-label={title}>
    <svg className="receipt-status-symbol" x="0" y="3" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {badge && <circle cx="12" cy="12" r="11" fill="currentColor" stroke="none" />}
      <g className={badge ? 'binance-receipt-knockout' : undefined} strokeWidth={status === 'completed' ? 3 : 2}>
        {status === 'pending'
          ? <><circle cx="12" cy="12" r={badge ? 7.5 : 10} /><path d="M12 6v6l4 2" /></>
          : status === 'failed'
            ? <path d="M18 6 6 18M6 6l12 12" />
            : <path d="M20 6 9 17l-5-5" />}
      </g>
    </svg>
    <text x="20" y="15" fill="currentColor" stroke="none">{title}</text>
  </svg>;
}