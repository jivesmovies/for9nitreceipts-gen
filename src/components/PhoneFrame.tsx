import React from 'react';
import { Signal, Wifi, BatteryFull } from 'lucide-react';

type OS = 'iphone' | 'android';

interface PhoneFrameProps {
  os: OS;
  time: string;
  battery: number; // 0-100
  carrier?: string;
  children: React.ReactNode;
  innerBg?: string; // background of the inner screen area
}

/**
 * Realistic phone chrome wrapping a receipt.
 * - iPhone: dynamic island, rounded 48px corners, time top-left, signal/wifi/battery top-right
 * - Android: punch-hole camera, rounded 36px corners, time top-left, icons top-right
 * - Battery icon dynamically reflects percentage (cap fills proportionally + color)
 */
export const PhoneFrame: React.FC<PhoneFrameProps> = ({
  os,
  time,
  battery,
  carrier,
  children,
  innerBg = '#ffffff',
}) => {
  const pct = Math.max(0, Math.min(100, Math.round(battery)));
  const batColor = pct <= 15 ? '#ef4444' : pct <= 30 ? '#f59e0b' : '#111111';
  const isIphone = os === 'iphone';

  return (
    <div
      className="relative mx-auto shadow-2xl"
      style={{
        width: 360,
        background: '#0a0a0a',
        borderRadius: isIphone ? 48 : 36,
        padding: isIphone ? '12px 10px 14px' : '10px 8px 12px',
      }}
    >
      {/* Side buttons hint */}
      <div className="absolute -left-[3px] top-24 h-12 w-[3px] rounded-l bg-neutral-700" />
      <div className="absolute -left-[3px] top-40 h-16 w-[3px] rounded-l bg-neutral-700" />
      <div className="absolute -right-[3px] top-28 h-20 w-[3px] rounded-r bg-neutral-700" />

      {/* Screen */}
      <div
        className="relative overflow-hidden"
        style={{
          background: innerBg,
          borderRadius: isIphone ? 38 : 28,
        }}
      >
        {/* Status bar */}
        <div
          className="relative flex items-center justify-between px-6 text-black"
          style={{
            height: isIphone ? 44 : 32,
            fontFamily: isIphone
              ? '-apple-system, "SF Pro Display", system-ui, sans-serif'
              : 'Roboto, system-ui, sans-serif',
          }}
        >
          {/* Time */}
          <div
            className="font-semibold"
            style={{ fontSize: isIphone ? 15 : 13, letterSpacing: isIphone ? -0.2 : 0 }}
          >
            {time}
          </div>

          {/* Notch / punch-hole */}
          {isIphone ? (
            <div
              className="absolute left-1/2 -translate-x-1/2 bg-black"
              style={{ top: 8, width: 110, height: 30, borderRadius: 18 }}
            />
          ) : (
            <div
              className="absolute left-1/2 -translate-x-1/2 bg-black rounded-full"
              style={{ top: 8, width: 14, height: 14 }}
            />
          )}

          {/* Right icons */}
          <div className="flex items-center gap-1.5">
            {carrier && os === 'android' && (
              <span className="text-[10px] font-medium opacity-70 mr-1">{carrier}</span>
            )}
            <Signal className="h-3.5 w-3.5" strokeWidth={2.5} />
            <Wifi className="h-3.5 w-3.5" strokeWidth={2.5} />
            {/* Battery */}
            <div className="flex items-center gap-0.5">
              {isIphone ? (
                <div
                  className="relative"
                  style={{
                    width: 24,
                    height: 11,
                    border: `1.2px solid ${batColor}`,
                    borderRadius: 3,
                  }}
                >
                  <div
                    className="absolute top-1/2 -right-[3px] -translate-y-1/2 rounded-r"
                    style={{ width: 2, height: 5, background: batColor }}
                  />
                  <div
                    className="h-full rounded-[1.5px]"
                    style={{ width: `${pct}%`, background: batColor }}
                  />
                </div>
              ) : (
                <>
                  <span className="text-[10px] font-semibold" style={{ color: batColor }}>
                    {pct}%
                  </span>
                  <BatteryFull className="h-3.5 w-3.5" style={{ color: batColor }} strokeWidth={2.5} />
                </>
              )}
              {isIphone && (
                <span className="text-[10px] font-semibold ml-0.5" style={{ color: batColor }}>
                  {pct}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Receipt content */}
        <div className="bg-white">{children}</div>

        {/* Home indicator (iPhone) / nav hint (Android) */}
        {isIphone ? (
          <div className="flex justify-center py-2 bg-white">
            <div className="h-1 w-28 rounded-full bg-black/80" />
          </div>
        ) : (
          <div className="flex justify-center py-2 bg-white">
            <div className="h-1 w-20 rounded-full bg-black/40" />
          </div>
        )}
      </div>
    </div>
  );
};

export default PhoneFrame;
