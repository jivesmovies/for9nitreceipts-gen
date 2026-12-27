import React, { useEffect, useMemo, useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Copy, Download, Plus, Printer, Trash2 } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { QRCodeSVG } from 'qrcode.react';
import html2canvas from 'html2canvas';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';

type DocKind = 'boarding' | 'itinerary';
type Watermark = 'none' | 'demo';

interface Segment {
  id: string;
  from: string;
  fromCode: string;
  to: string;
  toCode: string;
  flight: string;
  aircraft: string;
  departTime: string;
  departDate: string;
  arriveTime: string;
  arriveDate: string;
  cabin: string;
  terminal: string;
  baggage: string;
  duration: string;
}

interface FlightData {
  id: string;
  kind: DocKind;
  themeKey: string;
  carrierName: string;
  brand: string;
  tagline: string;
  icon: AviationIcon;
  accentColors: string[];
  passenger: string;
  bookingRef: string;
  ticketNumber: string;
  issueDate: string;
  segments: Segment[];
  gate: string;
  seat: string;
  zone: string;
  boardingTime: string;
  sequence: string;
  cabinClass: string;
  batchCode: string;
  qrCodeInfo: string;
  watermark: Watermark;
}

type AviationIcon = 'compass' | 'globe' | 'wing' | 'star' | 'jet' | 'orbit' | 'ring' | 'leaf';

interface AviationTheme {
  name: string;
  brand: string;
  tagline: string;
  accents: string[];
  icon: AviationIcon;
}

const THEMES: Record<string, AviationTheme & { carrier: string }> = {
  burgundy: { name: 'Qatar Airways', carrier: 'QATAR AIRWAYS', brand: '#5C0632', tagline: 'Going Places Together', accents: ['#5C0632'], icon: 'compass' },
  crimson: { name: 'Emirates', carrier: 'EMIRATES', brand: '#D71921', tagline: 'Fly Better', accents: ['#D71921'], icon: 'star' },
  atlantic: { name: 'British Airways', carrier: 'BRITISH AIRWAYS', brand: '#075AAA', tagline: 'To Fly. To Serve.', accents: ['#075AAA'], icon: 'wing' },
  cobalt: { name: 'Delta Air Lines', carrier: 'DELTA AIR LINES', brand: '#003366', tagline: 'KEEP CLIMBING', accents: ['#003366'], icon: 'globe' },
  horizon: { name: 'United Airlines', carrier: 'UNITED AIRLINES', brand: '#005DAA', tagline: 'Fly the Friendly Skies', accents: ['#005DAA'], icon: 'jet' },
  ruby: { name: 'Turkish Airlines', carrier: 'TURKISH AIRLINES', brand: '#C70A0C', tagline: 'Widen Your World', accents: ['#C70A0C'], icon: 'orbit' },
  sapphire: { name: 'Lufthansa', carrier: 'LUFTHANSA', brand: '#05164D', tagline: 'Say yes to the world', accents: ['#F9BA00'], icon: 'ring' },
  emerald: { name: 'Ethiopian Airlines', carrier: 'ETHIOPIAN AIRLINES', brand: '#078930', tagline: 'The New Spirit of Africa', accents: ['#078930'], icon: 'leaf' },
};

const newId = () => Math.random().toString(36).slice(2, 10);

const newSegment = (): Segment => ({
  id: newId(),
  from: 'Harbor City',
  fromCode: 'HBC',
  to: 'North Point',
  toCode: 'NPT',
  flight: 'NA702',
  aircraft: 'Boeing 777-300ER',
  departTime: '09:45',
  departDate: '24 Nov 2026',
  arriveTime: '15:15',
  arriveDate: '24 Nov 2026',
  cabin: 'ECONOMY',
  terminal: 'A',
  baggage: '1 x 23 kg',
  duration: '14h 30m',
});

const inputCls = 'mt-1 bg-background text-foreground';

function EditorField({
  label,
  value,
  onChange,
  placeholder,
  maxLength,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  maxLength?: number;
}) {
  return (
    <div className="min-w-0">
      <Label className="text-xs font-medium text-muted-foreground">{label}</Label>
      <Input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        maxLength={maxLength}
        className={inputCls}
      />
    </div>
  );
}

function generatedQrValue(data: FlightData) {
  if (data.qrCodeInfo.trim()) return data.qrCodeInfo.trim();
  const segment = data.segments[0];
  return [
    `PNR:${data.bookingRef}`,
    `ETKT:${data.ticketNumber}`,
    `PASSENGER:${data.passenger}`,
    `FLIGHT:${segment?.flight ?? ''}`,
    `FROM:${segment?.fromCode ?? ''}`,
    `TO:${segment?.toCode ?? ''}`,
    `BATCH:${data.batchCode}`,
  ].join('|');
}

function BarcodePattern({
  seed,
  width = 180,
  height = 44,
  vertical = false,
}: {
  seed: string;
  width?: number;
  height?: number;
  vertical?: boolean;
}) {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  const bars: { x: number; width: number }[] = [];
  let x = 2;
  const barCount = Math.floor((width - 4) / 3);
  for (let i = 0; i < barCount; i++) {
    hash = (hash * 1103515245 + 12345) >>> 0;
    const barWidth = (hash % 2) + 1;
    bars.push({ x, width: barWidth });
    x += barWidth + 1;
  }

  return (
    <div
      className="grid place-items-center overflow-hidden bg-white"
      style={{ width: vertical ? height : width, height: vertical ? width : height }}
      aria-label="Decorative, non-scannable barcode pattern"
    >
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-hidden="true"
        style={{ transform: vertical ? 'rotate(90deg)' : undefined, flexShrink: 0 }}
      >
        <rect width={width} height={height} fill="#fff" />
        {bars.map((bar, index) => (
          <rect key={index} x={bar.x} y="2" width={bar.width} height={height - 4} fill="#14202b" shapeRendering="crispEdges" />
        ))}
      </svg>
    </div>
  );
}

function AviationMark({ icon, className = 'h-7 w-7' }: { icon: AviationIcon; className?: string }) {
  return (
    <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
      <circle cx="24" cy="24" r="21" stroke="currentColor" strokeWidth="1.5" opacity=".7" />
      {icon === 'compass' && <><path d="m24 8 5 16-5 16-5-16 5-16Z" fill="currentColor" /><path d="m8 24 16-5 16 5-16 5-16-5Z" fill="currentColor" opacity=".48" /></>}
      {icon === 'globe' && <><ellipse cx="24" cy="24" rx="10" ry="21" stroke="currentColor" strokeWidth="2" /><path d="M4 24h40M8 14h32M8 34h32" stroke="currentColor" strokeWidth="1.5" /></>}
      {icon === 'wing' && <><path d="M9 31c11-2 20-8 30-18-4 12-10 21-21 25l-9-7Z" fill="currentColor" /><path d="m15 31 13-10M20 35l12-10" stroke="#fff" strokeWidth="1.5" opacity=".7" /></>}
      {icon === 'star' && <path d="m24 9 4.5 9.2 10.1 1.5-7.3 7.1 1.7 10-9-4.8-9 4.8 1.7-10-7.3-7.1 10.1-1.5L24 9Z" fill="currentColor" />}
      {icon === 'jet' && <path d="m5 26 15-4 8-13 4 1-3 12 12 5v3l-13-1-7 9-3-1 3-9-16 1v-3Z" fill="currentColor" />}
      {icon === 'orbit' && <><ellipse cx="24" cy="24" rx="18" ry="8" stroke="currentColor" strokeWidth="2" transform="rotate(-35 24 24)" /><circle cx="24" cy="24" r="5" fill="currentColor" /><circle cx="38" cy="14" r="2.5" fill="currentColor" /></>}
      {icon === 'ring' && <><circle cx="24" cy="24" r="13" stroke="currentColor" strokeWidth="4" /><path d="M24 11a13 13 0 0 1 13 13" stroke="currentColor" strokeWidth="4" /><path d="m18 27 4 4 9-11" stroke="currentColor" strokeWidth="2" /></>}
      {icon === 'leaf' && <><path d="M36 11C20 10 10 17 11 29c1 7 7 10 13 7 9-4 11-15 12-25Z" fill="currentColor" /><path d="M13 37c5-8 11-13 20-20" stroke="#fff" strokeWidth="2" opacity=".75" /></>}
    </svg>
  );
}

function CarrierLockup({ data, compact = false }: { data: FlightData; compact?: boolean }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <div
        className={`grid shrink-0 place-items-center rounded-xl border border-white/35 bg-white/10 text-white ${compact ? 'h-10 w-10' : 'h-12 w-12'}`}
        aria-hidden="true"
      >
        <AviationMark icon={data.icon} className={compact ? 'h-7 w-7' : 'h-8 w-8'} />
      </div>
      <div className="min-w-0">
        <div className={`truncate font-bold tracking-wide text-white ${compact ? 'text-sm' : 'text-lg'}`}>{data.carrierName}</div>
        {!compact && <div className="truncate text-[10px] tracking-wide text-white/75">{data.tagline}</div>}
      </div>
    </div>
  );
}

function AirlinerIllustration({ brand, accent }: { brand: string; accent: string }) {
  return (
    <svg viewBox="0 0 320 180" className="relative z-10 h-full w-full max-w-[250px]" role="img" aria-label="Original side-profile airplane illustration">
      <path d="M15 122c42-18 82-21 125-12 47 10 92 7 165-9-42 34-97 51-157 48-55-3-98-11-133-27Z" fill="#fff" opacity=".44" />
      <path d="M19 97c32-9 66-12 103-11l142 5c19 1 33 6 42 13-15 8-34 12-57 12l-126-1c-40 0-74-5-104-13v-5Z" fill="#f8fafc" stroke="#64748b" strokeWidth="1.5" />
      <path d="m57 88-18-28 10-2 38 31m126 8 54 25 11-1-32-27m-131-6 29-39 12 1-11 41m-7 1 17 31 11 2-10-35" fill="#dce6ef" stroke="#64748b" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="m47 63 9 25h-18L35 66Z" fill={brand} />
      <path d="M38 67h12l2 6H40Z" fill={accent} />
      <path d="M77 91h129" stroke={accent} strokeWidth="3" />
      <path d="M244 98c7 1 13 3 18 6-6 3-13 5-21 6" fill={brand} />
      {[105, 119, 133, 147, 161, 175, 189, 203].map((cx) => <circle key={cx} cx={cx} cy="91" r="1.7" fill="#334155" />)}
      <ellipse cx="124" cy="116" rx="11" ry="5" fill="#64748b" />
      <ellipse cx="190" cy="117" rx="11" ry="5" fill="#64748b" />
      <path d="M86 110v10m144-10v9" stroke="#475569" strokeWidth="2" />
    </svg>
  );
}

function captureDocument(element: HTMLElement, kind: DocKind) {
  const width = kind === 'boarding' ? 920 : 440;
  const height = Math.ceil(element.getBoundingClientRect().height);
  return html2canvas(element, {
    backgroundColor: '#ffffff',
    scale: 3,
    useCORS: true,
    width,
    height,
    windowWidth: width,
    windowHeight: Math.max(height, window.innerHeight),
    scrollX: 0,
    scrollY: 0,
    onclone: (clonedDocument) => {
      const clonedElement = clonedDocument.getElementById(element.id);
      if (!clonedElement) throw new Error('The export document could not be prepared.');
      clonedElement.style.left = '0px';
      clonedElement.style.top = '0px';
      clonedElement.style.position = 'absolute';
    },
  });
}

function FittedFlightPreview({ data }: { data: FlightData }) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const documentRef = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState({ scale: 1, height: data.kind === 'boarding' ? 300 : 480 });
  const documentWidth = data.kind === 'boarding' ? 920 : 440;

  useEffect(() => {
    const viewport = viewportRef.current;
    const documentElement = documentRef.current;
    if (!viewport || !documentElement) return;
    const updateFit = () => {
      const scale = Math.min(1, Math.max(0.1, (viewport.clientWidth - 32) / documentWidth));
      setFit({ scale, height: Math.max(documentElement.offsetHeight, 1) });
    };
    const observer = new ResizeObserver(updateFit);
    observer.observe(viewport);
    observer.observe(documentElement);
    updateFit();
    return () => observer.disconnect();
  }, [documentWidth]);

  return (
    <div ref={viewportRef} className="overflow-auto rounded-xl border border-slate-700 bg-slate-950 p-4">
      <div
        className="mx-auto transition-[width,height] duration-150"
        style={{ width: documentWidth * fit.scale, height: fit.height * fit.scale }}
      >
        <div
          ref={documentRef}
          className="origin-top-left"
          style={{ width: documentWidth, transform: `scale(${fit.scale})` }}
        >
          <FlightDocument data={data} />
        </div>
      </div>
    </div>
  );
}

function DataField({ label, children, large = false }: { label: string; children: React.ReactNode; large?: boolean }) {
  return (
    <div className="min-w-0">
      <div className="text-[9px] font-bold uppercase tracking-[0.14em] text-slate-500">{label}</div>
      <div className={`mt-1 break-words font-bold text-slate-900 ${large ? 'text-xl' : 'text-sm'}`}>{children}</div>
    </div>
  );
}

function AirlineEmblem({ themeKey, color }: { themeKey: string; color: string }) {
  return (
    <svg width="26" height="26" viewBox="0 0 32 32" fill="none">
      <circle cx="16" cy="16" r="15" fill="rgba(255,255,255,0.16)" />
      {themeKey === 'burgundy' && <path d="M9 21c4-7 10-10 15-10-2 5-6 9-12 11l-3-1Z" fill="#fff" />}
      {themeKey === 'crimson' && <path d="M8 11h16M8 16h13M8 21h10" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" />}
      {themeKey === 'atlantic' && <path d="M6 18c8-1 14-4 20-9-3 6-8 10-15 12l-5-3Z" fill="#fff" />}
      {themeKey === 'cobalt' && <path d="M16 7 25 23H7L16 7Z" fill="#fff" />}
      {themeKey === 'horizon' && <g stroke="#fff" strokeWidth="1.5"><circle cx="16" cy="16" r="9" /><ellipse cx="16" cy="16" rx="4.5" ry="9" /><path d="M7 16h18" /></g>}
      {themeKey === 'ruby' && <path d="M18 8a8 8 0 1 0 6 13.2A6.5 6.5 0 1 1 18 8Z" fill="#fff" />}
      {themeKey === 'sapphire' && <g stroke="#F9BA00" strokeWidth="2"><circle cx="16" cy="16" r="9" /><path d="M9 19c5-4 10-6 15-6" /></g>}
      {themeKey === 'emerald' && <path d="M7 19c6-4 12-5 18-3-5 4-11 6-18 3Z" fill="#FEDD00" />}
    </svg>
  );
}

function AirlineEmblem({ themeKey, color }: { themeKey: string; color: string }) {
  return (
    <svg width="26" height="26" viewBox="0 0 32 32" fill="none">
      <circle cx="16" cy="16" r="15" fill="rgba(255,255,255,0.16)" />
      {themeKey === 'burgundy' && <path d="M9 21c4-7 10-10 15-10-2 5-6 9-12 11l-3-1Z" fill="#fff" />}
      {themeKey === 'crimson' && <path d="M8 11h16M8 16h13M8 21h10" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" />}
      {themeKey === 'atlantic' && <path d="M6 18c8-1 14-4 20-9-3 6-8 10-15 12l-5-3Z" fill="#fff" />}
      {themeKey === 'cobalt' && <path d="M16 7 25 23H7L16 7Z" fill="#fff" />}
      {themeKey === 'horizon' && <g stroke="#fff" strokeWidth="1.5"><circle cx="16" cy="16" r="9" /><ellipse cx="16" cy="16" rx="4.5" ry="9" /><path d="M7 16h18" /></g>}
      {themeKey === 'ruby' && <path d="M18 8a8 8 0 1 0 6 13.2A6.5 6.5 0 1 1 18 8Z" fill="#fff" />}
      {themeKey === 'sapphire' && <g stroke="#F9BA00" strokeWidth="2"><circle cx="16" cy="16" r="9" /><path d="M9 19c5-4 10-6 15-6" /></g>}
      {themeKey === 'emerald' && <path d="M7 19c6-4 12-5 18-3-5 4-11 6-18 3Z" fill="#FEDD00" />}
    </svg>
  );
}

function FlightDocument({ data }: { data: FlightData }) {
  const s = data.segments[0] ?? newSegment();
  const loc = (city: string, code: string) => {
    const a = city.trim().toUpperCase(), b = code.trim().toUpperCase();
    return !b || a.includes(`(${b})`) ? a : `${a} (${b})`;
  };
  if (data.kind === 'boarding') {
    const subColor = data.themeKey === 'sapphire' ? '#F9BA00' : data.themeKey === 'emerald' ? '#FEDD00' : data.brand;
    const qrVal = `PNR:${data.bookingRef}|FLT:${s.flight}|${s.fromCode}-${s.toCode}|PAX:${data.passenger}`;
    return (
      <article style={{ width: 920, height: 300, backgroundColor: '#FFFFFF', borderRadius: 14, border: '1px solid #D1D5DB', display: 'flex', overflow: 'hidden', fontFamily: 'Arial, Helvetica, sans-serif', color: '#111827', boxSizing: 'border-box' }}>
        {/* LEFT MAIN TICKET (650px) */}
        <div style={{ width: 650, display: 'flex', flexDirection: 'column' }}>
          <header style={{ height: 54, backgroundColor: data.brand, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 22px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <AirlineEmblem themeKey={data.themeKey} color={data.brand} />
              <span style={{ color: '#FFFFFF', fontSize: 19, fontWeight: 700, letterSpacing: '0.03em' }}>{data.carrierName.toUpperCase()}</span>
            </div>
            <span style={{ color: 'rgba(255,255,255,0.85)', fontSize: 11, fontWeight: 700, letterSpacing: '0.1em' }}>BOARDING PASS</span>
          </header>

          <div style={{ flex: 1, display: 'flex', padding: '18px 22px', gap: 18 }}>
            {/* Left Vertical Barcode */}
            <div style={{ width: 34, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: '2px 0' }}>
              {Array.from({ length: 34 }).map((_, i) => (
                <div key={i} style={{ width: 34, height: i % 3 === 0 ? 3 : 1.5, backgroundColor: '#1F2937' }} />
              ))}
            </div>

            {/* Ticket Details */}
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <div>
                  <div style={{ fontSize: 11, color: '#6B7280', fontWeight: 600 }}>Passenger</div>
                  <div style={{ fontSize: 16, fontWeight: 800, color: '#111827', marginTop: 2 }}>{data.passenger.toUpperCase()}</div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: 11, color: '#6B7280', fontWeight: 600 }}>Flight</div>
                  <div style={{ fontSize: 16, fontWeight: 800, color: '#111827', marginTop: 2 }}>{s.flight.toUpperCase()}</div>
                </div>
              </div>

              {/* Large Airport Codes + Airplane Divider */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', margin: '4px 0' }}>
                <div>
                  <div style={{ fontSize: 40, fontWeight: 800, lineHeight: 1, color: '#111827' }}>{(s.fromCode || 'DOH').toUpperCase()}</div>
                  <div style={{ fontSize: 13, color: '#4B5563', marginTop: 4 }}>{s.from}</div>
                </div>
                <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0 18px' }}>
                  <div style={{ flex: 1, borderTop: '2px dashed #9CA3AF' }} />
                  <span style={{ margin: '0 10px', fontSize: 22, color: '#111827' }}>?</span>
                  <div style={{ flex: 1, borderTop: '2px dashed #9CA3AF' }} />
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: 40, fontWeight: 800, lineHeight: 1, color: '#111827' }}>{(s.toCode || 'LHR').toUpperCase()}</div>
                  <div style={{ fontSize: 13, color: '#4B5563', marginTop: 4 }}>{s.to}</div>
                </div>
              </div>

              {/* Bottom 4 Columns */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12, borderTop: '1px solid #F3F4F6', paddingTop: 10 }}>
                <div><div style={{ fontSize: 11, color: '#6B7280' }}>Date</div><div style={{ fontSize: 15, fontWeight: 800 }}>{s.departDate.toUpperCase()}</div></div>
                <div><div style={{ fontSize: 11, color: '#6B7280' }}>Gate</div><div style={{ fontSize: 15, fontWeight: 800 }}>{data.gate.toUpperCase()}</div></div>
                <div><div style={{ fontSize: 11, color: '#6B7280' }}>Seat</div><div style={{ fontSize: 15, fontWeight: 800 }}>{data.seat.toUpperCase()}</div></div>
                <div><div style={{ fontSize: 11, color: '#6B7280' }}>Boarding Time</div><div style={{ fontSize: 15, fontWeight: 800 }}>{data.boardingTime}</div></div>
              </div>
            </div>
          </div>
        </div>

        {/* PERFORATED TEAR-OFF DIVIDER */}
        <div style={{ width: 0, borderLeft: '2px dashed #D1D5DB', position: 'relative' }} />

        {/* RIGHT STUB (270px) */}
        <div style={{ width: 270, display: 'flex', flexDirection: 'column', backgroundColor: '#FAFAFA' }}>
          {/* Geometric Top Banner */}
          <div style={{ height: 54, backgroundColor: data.brand, position: 'relative', overflow: 'hidden' }}>
            <div style={{ position: 'absolute', right: -20, top: 0, width: 130, height: 54, backgroundColor: subColor, opacity: 0.35, transform: 'skewX(-28deg)' }} />
            <div style={{ position: 'absolute', right: 35, top: 0, width: 55, height: 54, backgroundColor: '#FFFFFF', opacity: 0.16, transform: 'skewX(-28deg)' }} />
          </div>

          <div style={{ flex: 1, padding: '16px 18px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
              <div style={{ space: 6 }}>
                <div>
                  <div style={{ fontSize: 10, color: '#6B7280' }}>Passenger</div>
                  <div style={{ fontSize: 13, fontWeight: 800 }}>{data.passenger.toUpperCase()}</div>
                </div>
                <div style={{ marginTop: 8 }}>
                  <div style={{ fontSize: 10, color: '#6B7280' }}>Flight</div>
                  <div style={{ fontSize: 13, fontWeight: 800 }}>{s.flight.toUpperCase()}</div>
                </div>
                <div style={{ marginTop: 8 }}>
                  <div style={{ fontSize: 10, color: '#6B7280' }}>Date</div>
                  <div style={{ fontSize: 13, fontWeight: 800 }}>{s.departDate.toUpperCase()}</div>
                </div>
              </div>

              <div style={{ padding: 4, backgroundColor: '#FFFFFF', border: '1px solid #E5E7EB', borderRadius: 4 }}>
                <QRCodeSVG value={qrVal} size={64} level="M" />
              </div>
            </div>

            {/* Bottom Horizontal Barcode on Stub */}
            <div style={{ height: 34, display: 'flex', justifyContent: 'space-between', marginTop: 10 }}>
              {Array.from({ length: 42 }).map((_, i) => (
                <div key={i} style={{ width: i % 3 === 0 ? 3 : 1.5, height: 34, backgroundColor: '#1F2937' }} />
              ))}
            </div>
          </div>
        </div>
      </article>
    );
  }
  const isLuf = data.themeKey === 'sapphire', isEth = data.themeKey === 'emerald';
  return (
    <article style={{ width: 440, minHeight: 480, backgroundColor: '#FFFFFF', border: '2px solid #D1D5DB', position: 'relative', boxSizing: 'border-box', fontFamily: 'Arial, Helvetica, sans-serif', color: '#111827', paddingBottom: 75 }}>
      <header style={{ width: '100%', height: 62, backgroundColor: isEth ? '#F8F9FA' : data.brand, borderBottom: isEth ? '3px solid #078930' : 'none', position: 'relative' }}>
        <span style={{ position: 'absolute', left: 20, top: 18, color: isEth ? '#078930' : isLuf ? '#F9BA00' : '#FFFFFF', fontSize: 22, fontWeight: 700, lineHeight: 1 }}>{data.carrierName}</span>
      </header>
      <div style={{ padding: '18px 20px 0 20px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <div style={{ fontSize: 15, fontWeight: 700, lineHeight: 1.2 }}>FLIGHT ITINERARY &amp;<br />E-TICKET CONFIRMATION</div>
          <div style={{ width: 98, height: 26, backgroundColor: '#2E7D32', borderRadius: 4, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#FFFFFF', fontSize: 11, fontWeight: 700 }}>CONFIRMED</div>
        </div>
        <div style={{ height: 1, backgroundColor: '#E5E7EB', margin: '14px 0' }} />
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
          <div><div style={{ fontSize: 11, color: '#6B7280' }}>Booking Reference (PNR)</div><div style={{ fontSize: 13, fontWeight: 700 }}>{data.bookingRef.toUpperCase()}</div></div>
          <div><div style={{ fontSize: 11, color: '#6B7280' }}>E-Ticket</div><div style={{ fontSize: 13, fontWeight: 700 }}>{data.ticketNumber}</div></div>
        </div>
        <div style={{ marginTop: 14 }}><div style={{ fontSize: 11, color: '#6B7280' }}>Passenger</div><div style={{ fontSize: 13, fontWeight: 700 }}>{data.passenger.toUpperCase()}</div></div>
        <div style={{ height: 1, backgroundColor: '#E5E7EB', margin: '14px 0' }} />
        {data.segments.map((seg, i) => (
          <div key={seg.id} style={{ marginBottom: i < data.segments.length - 1 ? 14 : 0 }}>
            <div><div style={{ fontSize: 11, color: '#6B7280' }}>Flight</div><div style={{ fontSize: 13, fontWeight: 700 }}>{seg.flight.toUpperCase()} | {seg.aircraft}</div></div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 24px 1fr', marginTop: 14 }}>
              <div><div style={{ fontSize: 11, color: '#6B7280' }}>Departure</div><div style={{ fontSize: 13, fontWeight: 700 }}>{loc(seg.from, seg.fromCode)}</div><div style={{ fontSize: 11, color: '#374151' }}>{seg.departDate.toUpperCase()}, {seg.departTime}</div></div>
              <div style={{ fontSize: 13, fontWeight: 700, color: '#6B7280', paddingTop: 16, textAlign: 'center' }}>-&gt;</div>
              <div><div style={{ fontSize: 11, color: '#6B7280' }}>Arrival</div><div style={{ fontSize: 13, fontWeight: 700 }}>{loc(seg.to, seg.toCode)}</div><div style={{ fontSize: 11, color: '#374151' }}>{seg.arriveDate.toUpperCase()}, {seg.arriveTime}</div></div>
            </div>
          </div>
        ))}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginTop: 14 }}>
          <div><div style={{ fontSize: 11, color: '#6B7280' }}>Seat</div><div style={{ fontSize: 13, fontWeight: 700 }}>{data.seat.toUpperCase()}</div></div>
          <div><div style={{ fontSize: 11, color: '#6B7280' }}>Baggage</div><div style={{ fontSize: 13, fontWeight: 700 }}>{s.baggage}</div></div>
        </div>
      </div>
      <div style={{ position: 'absolute', left: 20, bottom: 22, width: 190, height: 40, display: 'flex', justifyContent: 'space-between' }}>
        {Array.from({ length: 38 }).map((_, i) => <div key={i} style={{ width: i % 2 === 0 ? 3 : 1, height: 40, backgroundColor: '#111827' }} />)}
      </div>
    </article>
  );
}

function FlightCard({
  data,
  userId,
  onSaved,
  onDelete,
}: {
  data: FlightData;
  userId?: string;
  onSaved?: () => void;
  onDelete: (id: string) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const { toast } = useToast();
  const [generatedImage, setGeneratedImage] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    let previewUrl: string | null = null;
    const timer = window.setTimeout(() => {
      void (async () => {
        try {
          if (!ref.current) return;
          const canvas = await captureDocument(ref.current, data.kind);
          const blob = await new Promise<Blob>((resolve, reject) => {
            canvas.toBlob((image) => image ? resolve(image) : reject(new Error('Could not create the flight document image.')), 'image/png');
          });
          if (cancelled) return;
          previewUrl = URL.createObjectURL(blob);
          setGeneratedImage(previewUrl);
          if (!userId) return;
          const path = `${userId}/flight-${data.id}.png`;
          const { error: uploadError } = await supabase.storage
            .from('receipt-snapshots')
            .upload(path, blob, { contentType: 'image/png' });
          if (uploadError) throw uploadError;
          const { error: insertError } = await supabase.from('receipt_history').insert({
            user_id: userId,
            image_url: path,
            platform: data.kind === 'boarding' ? 'boarding_pass' : null,
            method: data.kind === 'boarding' ? 'Boarding Pass' : 'Flight Itinerary & E-Ticket Confirmation',
          });
          if (insertError) {
            const { error: cleanupError } = await supabase.storage.from('receipt-snapshots').remove([path]);
            if (cleanupError) console.error('Failed to remove an unsaved flight document', cleanupError);
            throw insertError;
          }
          onSaved?.();
        } catch (error) {
          if (!cancelled) {
            toast({
              title: 'Flight document history could not be saved',
              description: error instanceof Error ? error.message : 'Please try again.',
              variant: 'destructive',
            });
          }
        }
      })();
    }, 450);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
    // Save each generated document once; callback identities may change on dashboard refresh.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data.id, userId]);

  const capture = async () => {
    if (!ref.current) throw new Error('The flight document preview is not ready.');
    return captureDocument(ref.current, data.kind);
  };

  const copy = async () => {
    try {
      const canvas = await capture();
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((image) => image ? resolve(image) : reject(new Error('Could not create the image.')), 'image/png');
      });
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      toast({ title: 'Flight document copied', description: 'The high-resolution image is on your clipboard.' });
    } catch (error) {
      toast({
        title: 'Copy failed',
        description: error instanceof Error ? error.message : 'Unable to copy the document image.',
        variant: 'destructive',
      });
    }
  };

  const download = async () => {
    try {
      const canvas = await capture();
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((image) => image ? resolve(image) : reject(new Error('Could not create the image.')), 'image/png');
      });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `${data.kind === 'boarding' ? 'boarding-pass' : 'flight-itinerary'}-${data.bookingRef.replace(/\W+/g, '') || data.id}.png`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast({ title: 'PNG downloaded', description: 'Exported at high resolution.' });
    } catch (error) {
      toast({
        title: 'Download failed',
        description: error instanceof Error ? error.message : 'Unable to download the document image.',
        variant: 'destructive',
      });
    }
  };

  const print = async () => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      toast({ title: 'Print window blocked', description: 'Allow pop-ups to print or save as PDF.', variant: 'destructive' });
      return;
    }
    try {
      const canvas = await capture();
      const image = printWindow.document.createElement('img');
      image.src = canvas.toDataURL('image/png');
      image.alt = data.kind === 'boarding' ? 'Boarding pass' : 'Flight itinerary';
      image.style.cssText = 'display:block;width:100%;height:auto;max-width:100%;margin:auto;';
      printWindow.document.title = data.kind === 'boarding' ? 'Boarding Pass' : 'Flight Itinerary';
      printWindow.document.body.style.cssText = 'margin:0;padding:12px;background:#fff;';
      printWindow.document.body.appendChild(image);
      image.onload = () => {
        printWindow.focus();
        printWindow.print();
      };
    } catch (error) {
      printWindow.close();
      toast({
        title: 'Print failed',
        description: error instanceof Error ? error.message : 'Unable to prepare the print view.',
        variant: 'destructive',
      });
    }
  };

  return (
    <div className="space-y-3 rounded-2xl border border-border bg-background p-3">
      <div className="overflow-hidden rounded-xl border border-border bg-slate-100 p-2">
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Generated output</p>
        {generatedImage ? (
          <img
            src={generatedImage}
            alt={`${data.kind === 'boarding' ? 'Boarding pass' : 'Flight itinerary'} generated preview`}
            className="mx-auto block h-auto max-w-full rounded-lg"
          />
        ) : (
          <div className="overflow-x-auto">
            <div className="inline-block min-w-max">
              <FlightDocument data={data} />
            </div>
          </div>
        )}
      </div>
      <div
        ref={ref}
        id={`flight-export-${data.id}`}
        aria-hidden="true"
        className="pointer-events-none fixed top-0"
        style={{ left: '-12000px', width: data.kind === 'boarding' ? 920 : 440 }}
      >
        <FlightDocument data={data} />
      </div>
      <div className="flex flex-wrap items-center justify-center gap-2">
        <Button type="button" size="sm" variant="outline" onClick={copy} className="border-border text-foreground hover:bg-muted">
          <Copy className="mr-1 h-4 w-4" /> Copy PNG
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={download} className="border-border text-foreground hover:bg-muted">
          <Download className="mr-1 h-4 w-4" /> Download PNG
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={print} className="border-border text-foreground hover:bg-muted">
          <Printer className="mr-1 h-4 w-4" /> Print / Save PDF
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={() => onDelete(data.id)} className="border-red-500/40 text-red-600 hover:bg-red-500/10">
          <Trash2 className="mr-1 h-4 w-4" /> Remove
        </Button>
      </div>
    </div>
  );
}

export const FlightGenerator: React.FC<{
  beforeGenerate?: (platform?: string) => Promise<boolean>;
  userId?: string;
  onSaved?: () => void;
}> = ({ beforeGenerate, userId, onSaved }) => {
  const { toast } = useToast();
  const [kind, setKind] = useState<DocKind>('boarding');
  const [themeKey, setThemeKey] = useState('burgundy');
  const [carrierName, setCarrierName] = useState('QATAR AIRWAYS');
  const [brand, setBrand] = useState(THEMES.burgundy.brand);
  const [tagline, setTagline] = useState(THEMES.burgundy.tagline);
  const [passenger, setPassenger] = useState('AL NAS BEST');
  const [bookingRef, setBookingRef] = useState('AB8X9L');
  const [ticketNumber, setTicketNumber] = useState('001-2490184721');
  const [segments, setSegments] = useState<Segment[]>([newSegment()]);
  const [gate, setGate] = useState('A7');
  const [seat, setSeat] = useState('14A');
  const [zone, setZone] = useState('2');
  const [boardingTime, setBoardingTime] = useState('01:00 AM');
  const [sequence, setSequence] = useState('082');
  const [cabinClass, setCabinClass] = useState('ECONOMY');
  const [batchCode, setBatchCode] = useState('DEMO-NA702-14A');
  const [qrCodeInfo, setQrCodeInfo] = useState('');
  const [watermark, setWatermark] = useState<Watermark>('demo');
  const [items, setItems] = useState<FlightData[]>([]);
  const [generating, setGenerating] = useState(false);
  const generatedOutputRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (items.length > 0) generatedOutputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [items.length]);

  const pickTheme = (key: string) => {
    const theme = THEMES[key];
    if (!theme) return;
    setThemeKey(key);
    setCarrierName(theme.carrier);
    setBrand(theme.brand);
    setTagline(theme.tagline);
  };

  const updateSegment = (id: string, patch: Partial<Segment>) => {
    setSegments((current) => current.map((segment) => segment.id === id ? { ...segment, ...patch } : segment));
  };

  const draft = useMemo<FlightData>(() => {
    const theme = THEMES[themeKey];
    return {
      id: 'live-preview',
      kind,
      themeKey,
      carrierName,
      brand,
      tagline,
      icon: theme.icon,
      accentColors: theme.accents,
      passenger,
      bookingRef,
      ticketNumber,
      issueDate: segments[0]?.departDate ?? '',
      segments: segments.map((segment) => ({ ...segment })),
      gate,
      seat,
      zone,
      boardingTime,
      sequence,
      cabinClass,
      batchCode,
      qrCodeInfo,
      watermark,
    };
  }, [themeKey, carrierName, brand, tagline, kind, passenger, bookingRef, ticketNumber, segments, gate, seat, zone, boardingTime, sequence, cabinClass, batchCode, qrCodeInfo, watermark]);

  const generate = async () => {
    if (generating) return;
    setGenerating(true);
    try {
      if (beforeGenerate) {
        const allowed = await beforeGenerate(kind === 'boarding' ? 'boarding_pass' : undefined);
        if (!allowed) return;
      }
      setItems((current) => [{ ...draft, id: crypto.randomUUID() }, ...current]);
      toast({ title: 'Flight document generated', description: 'Your document is ready to export. History is saving in the background.' });
    } catch (error) {
      toast({
        title: 'Generation failed',
        description: error instanceof Error ? error.message : 'Please try again.',
        variant: 'destructive',
      });
    } finally {
      setGenerating(false);
    }
  };

  return (
    <Card className="border-0 bg-card">
      <CardHeader className="border-b border-border bg-card/80">
        <CardTitle>Travel document studio</CardTitle>
        <p className="text-sm text-muted-foreground">Build clearly labeled aviation-themed mockups. Preview updates as you edit.</p>
      </CardHeader>
      <CardContent className="space-y-5 p-4 sm:p-6">
        <div className="grid gap-6 xl:grid-cols-[minmax(340px,0.82fr)_minmax(0,1.55fr)]">
          <div className="space-y-5 xl:max-h-[calc(100vh-12rem)] xl:overflow-y-auto xl:pr-2">
            <section className="space-y-2">
              <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Document mode</Label>
              <div className="grid grid-cols-2 gap-2 rounded-xl bg-muted/50 p-1">
                <button
                  type="button"
                  onClick={() => setKind('boarding')}
                  className={`rounded-lg px-3 py-3 text-left text-sm font-semibold transition ${kind === 'boarding' ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}
                >
                  Boarding Pass
                  <span className="mt-1 block text-[10px] font-normal">Horizontal gate-ready pass</span>
                </button>
                <button
                  type="button"
                  onClick={() => setKind('itinerary')}
                  className={`rounded-lg px-3 py-3 text-left text-sm font-semibold transition ${kind === 'itinerary' ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}
                >
                  Flight Itinerary &amp; E-Ticket
                  <span className="mt-1 block text-[10px] font-normal">Confirmed booking document</span>
                </button>
              </div>
            </section>

            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Color theme</Label>
                <span className="text-xs font-mono text-muted-foreground">{brand.toUpperCase()}</span>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {Object.entries(THEMES).map(([key, theme]) => {
                  const selected = themeKey === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => pickTheme(key)}
                      className={`relative overflow-hidden rounded-xl border p-2 text-left transition ${selected ? 'ring-2 ring-offset-1 ring-offset-background' : 'border-border hover:border-foreground/30'}`}
                      style={{ borderColor: selected ? theme.brand : undefined, outlineColor: selected ? theme.brand : undefined }}
                      aria-pressed={selected}
                    >
                      <span className="mb-2 block h-1.5 w-full rounded-full" style={{ background: `linear-gradient(90deg, ${theme.brand}, ${theme.accents.join(', ')})` }} />
                      <span className="flex items-center gap-1.5">
                        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-white" style={{ background: theme.brand }}>
                          <AviationMark icon={theme.icon} className="h-5 w-5" />
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate text-[10px] font-semibold text-foreground">{theme.name}</span>
                          <span className="block truncate text-[9px] text-muted-foreground">{theme.tagline}</span>
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            <section className="space-y-3 rounded-2xl border border-border bg-background/70 p-4">
              <h3 className="text-sm font-bold text-foreground">Carrier, passenger &amp; booking codes</h3>
              <div className="grid gap-3 sm:grid-cols-2">
                <EditorField label="Carrier title" value={carrierName} onChange={setCarrierName} maxLength={48} />
                <div className="sm:col-span-2">
                  <EditorField label="Passenger name" value={passenger} onChange={setPassenger} />
                </div>
                <EditorField label="Booking reference (PNR)" value={bookingRef} onChange={setBookingRef} maxLength={20} />
                <EditorField label="E-ticket number" value={ticketNumber} onChange={setTicketNumber} maxLength={32} />
                <EditorField label="Batch / barcode data" value={batchCode} onChange={setBatchCode} maxLength={40} />
                <div className="flex items-end gap-2">
                  <div className="min-w-0 flex-1">
                    <Label className="text-xs font-medium text-muted-foreground">Brand color</Label>
                    <Input type="color" value={brand} onChange={(event) => setBrand(event.target.value)} className="mt-1 h-10 w-full cursor-pointer p-1" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <EditorField label="Tagline" value={tagline} onChange={setTagline} maxLength={48} />
                  </div>
                </div>
                <div className="sm:col-span-2">
                  <Label className="text-xs font-medium text-muted-foreground">QR code information</Label>
                  <Textarea
                    value={qrCodeInfo}
                    onChange={(event) => setQrCodeInfo(event.target.value)}
                    placeholder="Leave blank to encode PNR, ticket, passenger, flight, route, and batch code automatically."
                    maxLength={600}
                    rows={2}
                    className="mt-1 bg-background text-foreground"
                  />
                </div>
              </div>
            </section>

            <section className="space-y-3 rounded-2xl border border-border bg-background/70 p-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-foreground">Flight segments</h3>
                  <p className="text-xs text-muted-foreground">{kind === 'boarding' ? 'Boarding passes use the first segment.' : 'Add a segment for each connecting flight.'}</p>
                </div>
                {kind === 'itinerary' && (
                  <Button type="button" size="sm" variant="outline" onClick={() => setSegments((current) => [...current, newSegment()])}>
                    <Plus className="mr-1 h-4 w-4" /> Add segment
                  </Button>
                )}
              </div>
              {(kind === 'boarding' ? segments.slice(0, 1) : segments).map((segment, index) => (
                <div key={segment.id} className="space-y-3 rounded-xl border border-border bg-card p-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-muted-foreground">Segment {index + 1}</span>
                    {kind === 'itinerary' && segments.length > 1 && (
                      <button type="button" onClick={() => setSegments((current) => current.filter((item) => item.id !== segment.id))} className="text-xs text-rose-600 hover:underline">
                        Remove
                      </button>
                    )}
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <EditorField label="From city / airport" value={segment.from} onChange={(value) => updateSegment(segment.id, { from: value })} />
                    <EditorField label="From IATA code" value={segment.fromCode} onChange={(value) => updateSegment(segment.id, { fromCode: value.toUpperCase() })} maxLength={3} />
                    <EditorField label="To city / airport" value={segment.to} onChange={(value) => updateSegment(segment.id, { to: value })} />
                    <EditorField label="To IATA code" value={segment.toCode} onChange={(value) => updateSegment(segment.id, { toCode: value.toUpperCase() })} maxLength={3} />
                    <EditorField label="Flight number" value={segment.flight} onChange={(value) => updateSegment(segment.id, { flight: value.toUpperCase() })} />
                    <EditorField label="Aircraft type" value={segment.aircraft} onChange={(value) => updateSegment(segment.id, { aircraft: value })} />
                    <EditorField label="Departure date" value={segment.departDate} onChange={(value) => updateSegment(segment.id, { departDate: value })} />
                    <EditorField label="Departure time" value={segment.departTime} onChange={(value) => updateSegment(segment.id, { departTime: value })} />
                    <EditorField label="Arrival date" value={segment.arriveDate} onChange={(value) => updateSegment(segment.id, { arriveDate: value })} />
                    <EditorField label="Arrival time" value={segment.arriveTime} onChange={(value) => updateSegment(segment.id, { arriveTime: value })} />
                    <EditorField label="Terminal" value={segment.terminal} onChange={(value) => updateSegment(segment.id, { terminal: value })} />
                    <EditorField label="Cabin" value={segment.cabin} onChange={(value) => updateSegment(segment.id, { cabin: value })} />
                    <EditorField label="Duration" value={segment.duration} onChange={(value) => updateSegment(segment.id, { duration: value })} />
                    <EditorField label="Baggage allowance" value={segment.baggage} onChange={(value) => updateSegment(segment.id, { baggage: value })} />
                  </div>
                </div>
              ))}
            </section>

            {kind === 'boarding' ? (
              <section className="space-y-3 rounded-2xl border border-border bg-background/70 p-4">
                <h3 className="text-sm font-bold text-foreground">Boarding details</h3>
                <div className="grid gap-3 sm:grid-cols-3">
                  <EditorField label="Departure gate" value={gate} onChange={setGate} />
                  <EditorField label="Seat" value={seat} onChange={setSeat} />
                  <EditorField label="Zone" value={zone} onChange={setZone} />
                  <EditorField label="Boarding time" value={boardingTime} onChange={setBoardingTime} />
                  <EditorField label="Sequence" value={sequence} onChange={setSequence} />
                  <EditorField label="Class" value={cabinClass} onChange={setCabinClass} />
                </div>
              </section>
            ) : (
              <section className="space-y-2 rounded-2xl border border-border bg-background/70 p-4">
                <h3 className="text-sm font-bold text-foreground">Itinerary options</h3>
                <div className="grid gap-3 sm:grid-cols-2">
                  <EditorField label="Seat" value={seat} onChange={setSeat} />
                  <div>
                    <Label className="text-xs font-medium text-muted-foreground">Watermark</Label>
                    <Select value={watermark} onValueChange={(value: Watermark) => setWatermark(value)}>
                      <SelectTrigger className={inputCls}><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="demo">Demo itinerary</SelectItem>
                        <SelectItem value="none">No diagonal mark</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </section>
            )}

            <Button type="button" onClick={generate} disabled={generating} className="h-12 w-full bg-cyan-600 text-base font-bold text-white hover:bg-cyan-500">
              {generating ? 'Generating…' : `Generate ${kind === 'boarding' ? 'Boarding Pass' : 'Flight Itinerary & E-Ticket'}`}
            </Button>
          </div>

          <section className="min-w-0 space-y-3 xl:sticky xl:top-20 xl:self-start">
            <div className="flex items-center justify-between rounded-t-xl border border-slate-700 bg-slate-800 px-4 py-3 text-white">
              <div>
                <h3 className="text-sm font-bold">Live preview</h3>
                <p className="text-xs text-slate-300">Ready to export · Updates while editing</p>
              </div>
              <span className="rounded-md border border-slate-600 bg-slate-700 px-2.5 py-1 text-xs font-semibold">100%</span>
            </div>
            <FittedFlightPreview data={draft} />
            <p className="text-center text-xs text-muted-foreground">Demo mockup · Not valid for travel</p>
          </section>
        </div>

        {items.length > 0 && (
          <section ref={generatedOutputRef} className="scroll-mt-24 space-y-4 border-t border-border pt-5">
            <div>
              <h3 className="text-base font-bold text-foreground">Generated documents</h3>
              <p className="text-xs text-muted-foreground">Generated documents are saved to History automatically.</p>
            </div>
            {items.map((item) => (
              <FlightCard key={item.id} data={item} userId={userId} onSaved={onSaved} onDelete={(id) => setItems((current) => current.filter((doc) => doc.id !== id))} />
            ))}
          </section>
        )}
      </CardContent>
    </Card>
  );
};

export default FlightGenerator;
