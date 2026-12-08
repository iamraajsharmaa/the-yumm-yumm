import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Download, ExternalLink, MapPin, Printer, QrCode } from 'lucide-react';
import { RESTAURANT_INFO } from '../utils/istHours.ts';
import { PWAInstallButton } from './PWAInstallButton.tsx';
import { TactileButton } from './ScrollReveal.tsx';

interface WebsiteQRCardProps {
  mode?: 'public' | 'admin';
  initialTable?: string;
}

const PRESET_TABLES = ['1', '2', '3', '4', '5', '6', '7', '8'];

export function WebsiteQRCard({ mode = 'public', initialTable = '' }: WebsiteQRCardProps) {
  const [tableInput, setTableInput] = useState(initialTable);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [downloading, setDownloading] = useState(false);

  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'https://theyummyumm.in';
  const cleanTable = tableInput.trim();
  const targetUrl = cleanTable
    ? `${origin}/?table=${encodeURIComponent(cleanTable)}`
    : origin;

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(targetUrl, {
      width: 512,
      margin: 2,
      color: {
        dark: '#111111',
        light: '#FFFFFF',
      },
      errorCorrectionLevel: 'M',
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [targetUrl]);

  const handleDownloadPng = async () => {
    setDownloading(true);
    try {
      const qrImageSrc = await QRCode.toDataURL(targetUrl, {
        width: 720,
        margin: 2,
        color: { dark: '#111111', light: '#FFFFFF' },
        errorCorrectionLevel: 'M',
      });

      const canvas = document.createElement('canvas');
      canvas.width = 900;
      canvas.height = 1140;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // Crisp monochrome white card background with solid #111111 border
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 14;
      ctx.strokeRect(24, 24, canvas.width - 48, canvas.height - 48);

      // Top dark header band
      ctx.fillStyle = '#111111';
      ctx.fillRect(24, 24, canvas.width - 48, 180);

      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.font = '800 50px Outfit, sans-serif';
      ctx.fillText('THE YUMM YUMM', canvas.width / 2, 102);

      ctx.font = '600 22px sans-serif';
      ctx.fillText('SCAN TO OPEN & ORDER · 100% PURE VEG', canvas.width / 2, 152);

      // Optional Table Number Badge
      if (cleanTable) {
        ctx.fillStyle = '#111111';
        ctx.fillRect(280, 228, 340, 56);
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '700 28px monospace';
        ctx.fillText(`TABLE NO. #${cleanTable}`, canvas.width / 2, 266);
      }

      // Draw crisp QR image
      const img = new Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('QR load failed'));
        img.src = qrImageSrc;
      });

      const qrSize = 600;
      const qrX = (canvas.width - qrSize) / 2;
      const qrY = cleanTable ? 305 : 265;
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 4;
      ctx.strokeRect(qrX - 12, qrY - 12, qrSize + 24, qrSize + 24);
      ctx.drawImage(img, qrX, qrY, qrSize, qrSize);

      // Bottom restaurant details
      ctx.fillStyle = '#111111';
      ctx.font = '700 24px sans-serif';
      ctx.fillText('Pay on Counter · Instant Kitchen Dispatch', canvas.width / 2, 985);
      ctx.fillStyle = '#555555';
      ctx.font = '500 20px sans-serif';
      ctx.fillText(
        '124/A-1, Katwaria Sarai, New Delhi 110016 · 080760 20481',
        canvas.width / 2,
        1030,
      );
      ctx.font = '500 17px monospace';
      ctx.fillText(targetUrl.slice(0, 68), canvas.width / 2, 1072);

      const pngUrl = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      link.href = pngUrl;
      link.download = cleanTable
        ? `the-yumm-yumm-table-${cleanTable.replace(/[^a-zA-Z0-9_-]/g, '')}-qr.png`
        : 'the-yumm-yumm-website-qr.png';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } finally {
      setDownloading(false);
    }
  };

  const handlePrintStandee = () => {
    try {
      window.print();
    } catch {
      // ignore if print dialog blocked
    }
  };

  return (
    <div className="border border-[#111111] bg-white">
      <div className="bg-[#111111] text-white px-5 py-3.5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <QrCode className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="font-display text-sm sm:text-base font-bold tracking-tight">
            {mode === 'admin'
              ? 'Table QR Code Generator — Scan & Order App'
              : 'Scan on Phone to Open & Install App'}
          </span>
        </div>
        {cleanTable && (
          <span className="font-mono-tabular text-xs font-bold border border-white/40 px-2 py-0.5">
            Table #{cleanTable}
          </span>
        )}
      </div>

      <div className="p-5 sm:p-6 space-y-5">
        {mode === 'admin' && (
          <div className="space-y-3 border-b border-[#111111]/15 pb-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-bold uppercase tracking-wider text-[#111111]">
                QR Destination Mode
              </label>
              <button
                type="button"
                onClick={() => setTableInput('')}
                className={`px-2.5 py-1 text-xs font-semibold border cursor-pointer transition-colors ${
                  !cleanTable
                    ? 'bg-[#111111] text-white border-[#111111]'
                    : 'bg-white text-[#111111] border-[#111111]/30 hover:border-[#111111]'
                }`}
              >
                Main Website QR
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {PRESET_TABLES.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTableInput(t)}
                  className={`px-2.5 py-1 text-xs font-mono-tabular font-semibold border cursor-pointer transition-colors ${
                    cleanTable === t
                      ? 'bg-[#111111] text-white border-[#111111]'
                      : 'bg-white text-[#111111] border-[#111111]/25 hover:border-[#111111]'
                  }`}
                >
                  Table {t}
                </button>
              ))}
              <input
                type="text"
                value={tableInput}
                onChange={(e) => setTableInput(e.target.value.slice(0, 16))}
                placeholder="Custom Table #"
                className="w-32 border border-[#111111] px-2.5 py-1 text-xs font-mono-tabular focus:outline-none focus:ring-2 focus:ring-[#111111]"
              />
            </div>
            <p className="text-[11px] text-[#555555]">
              Scanning a Table QR automatically opens the menu and pre-fills the Dine-In Table
              Number at checkout.
            </p>
          </div>
        )}

        <div className="flex flex-col sm:flex-row items-center gap-6">
          {/* Printable Monochrome Standee Preview */}
          <div
            id="qr-standee-print-area"
            className="shrink-0 border-2 border-[#111111] bg-white p-4 text-center space-y-2.5 w-full max-w-[240px]"
          >
            <div className="bg-[#111111] text-white py-1.5 px-2">
              <p className="font-display text-xs font-extrabold tracking-wide">THE YUMM YUMM</p>
              <p className="text-[10px] text-white/80">SCAN TO OPEN &amp; ORDER</p>
            </div>
            {cleanTable && (
              <p className="font-mono-tabular text-xs font-bold bg-[#111111]/10 py-1 border border-[#111111]/20">
                TABLE NO. #{cleanTable}
              </p>
            )}
            {qrDataUrl ? (
              <img
                src={qrDataUrl}
                alt={
                  cleanTable
                    ? `QR code to order from Table ${cleanTable} at The Yumm Yumm`
                    : 'Website QR code for The Yumm Yumm'
                }
                className="mx-auto h-44 w-44 object-contain"
              />
            ) : (
              <div className="mx-auto flex h-44 w-44 items-center justify-center border border-[#111111]/20 text-xs text-[#555555]">
                Generating QR...
              </div>
            )}
            <p className="text-[10px] font-semibold text-[#111111]">
              100% Pure Veg · Pay on Counter
            </p>
          </div>

          {/* Info & Action Controls */}
          <div className="flex-1 space-y-3 text-center sm:text-left w-full">
            <div>
              <h3 className="font-display text-lg font-bold text-[#111111]">
                {cleanTable
                  ? `Table #${cleanTable} Dine-In QR Code`
                  : 'Scan on Phone to Open & Install App'}
              </h3>
              <p className="mt-1 text-xs sm:text-sm text-[#555555] leading-relaxed">
                Point any phone camera at this QR code to open The Yumm Yumm digital menu
                {cleanTable ? ` with Table #${cleanTable} pre-selected` : ''}, browse full-color
                dishes, and place your Pay on Counter order.
              </p>
            </div>

            <div className="border border-[#111111]/20 bg-[#111111]/[0.02] px-3 py-2 text-[11px] font-mono-tabular text-[#111111] break-all">
              {targetUrl}
            </div>

            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5 pt-1">
              <TactileButton
                type="button"
                disabled={downloading || !qrDataUrl}
                onClick={handleDownloadPng}
                className="inline-flex items-center gap-2 bg-[#111111] text-white border border-[#111111] px-4 py-2.5 text-xs font-bold hover:bg-white hover:text-[#111111]"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{downloading ? 'Preparing PNG...' : 'Download QR Code (PNG)'}</span>
              </TactileButton>

              {mode === 'admin' && (
                <TactileButton
                  type="button"
                  rippleTone="dark"
                  onClick={handlePrintStandee}
                  className="inline-flex items-center gap-2 bg-white text-[#111111] border border-[#111111] px-4 py-2.5 text-xs font-bold hover:bg-[#111111] hover:text-white"
                >
                  <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Print Table QR Standee</span>
                </TactileButton>
              )}

              <PWAInstallButton variant="card" />

              <a
                href={RESTAURANT_INFO.mapsPlaceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-tactile inline-flex items-center gap-2 bg-white text-[#111111] border border-[#111111] px-4 py-2.5 text-xs font-bold hover:bg-[#111111] hover:text-white"
              >
                <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Open in Google Maps</span>
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            </div>

            <p className="text-[11px] text-[#555555]">
              <a
                href={RESTAURANT_INFO.mapsPlaceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-[#111111] hover:underline underline-offset-4"
              >
                {RESTAURANT_INFO.shortAddress}
              </a>{' '}
              · {RESTAURANT_INFO.phoneDisplay}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
