import { useCallback, useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  KeyRound,
  Loader2,
  QrCode,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import { authFetch } from '../lib/firebase';
import { markVerifiedAttendanceRecord } from '../services/firestoreService';
import type { StudentRecord } from '../types/attendance';

interface Props {
  student: StudentRecord;
  uid: string;
  onClose: () => void;
  onMarked: () => Promise<void>;
}

export function StudentQrScannerModal({
  student,
  uid,
  onClose,
  onMarked,
}: Props) {
  const [stage, setStage] = useState<'SCAN' | 'VERIFYING' | 'SUCCESS' | 'FAILED'>('SCAN');
  const [manualCode, setManualCode] = useState('');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [verifiedInfo, setVerifiedInfo] = useState<{
    sessionId: string;
    verifiedAt: string;
  } | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const submittedRef = useRef(false);

  const stopCamera = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  }, []);

  const verifyQrInput = useCallback(
    async (rawInput: string) => {
      const cleaned = rawInput.trim();
      if (!cleaned || submittedRef.current) return;
      submittedRef.current = true;
      stopCamera();
      setStage('VERIFYING');
      setErrorMessage(null);

      try {
        const res = await authFetch('/api/qr/verify', {
          method: 'POST',
          body: JSON.stringify({
            qrInput: cleaned,
            studentId: student.id,
            classId: student.classId,
          }),
        });
        const json = (await res.json()) as {
          verified?: boolean;
          sessionId?: string;
          classId?: string;
          subjectId?: string;
          verifiedAt?: string;
          verificationReceipt?: string;
          error?: string;
        };

        if (!res.ok || !json.verified || !json.sessionId || !json.subjectId || !json.verificationReceipt) {
          throw new Error(
            json.error || 'QR code expired (30-second limit) or is invalid.',
          );
        }

        await markVerifiedAttendanceRecord({
          studentId: student.id,
          uid,
          sessionId: json.sessionId,
          classId: json.classId || student.classId,
          subjectId: json.subjectId,
          verificationReceipt: json.verificationReceipt,
        });

        setVerifiedInfo({
          sessionId: json.sessionId,
          verifiedAt: json.verifiedAt || new Date().toISOString(),
        });

        await onMarked();
        setStage('SUCCESS');
      } catch (err) {
        setErrorMessage(
          err instanceof Error ? err.message : 'QR verification failed.',
        );
        setStage('FAILED');
      }
    },
    [student.id, student.classId, uid, stopCamera, onMarked],
  );

  useEffect(() => {
    if (stage !== 'SCAN') return;
    let active = true;
    submittedRef.current = false;

    const startScanner = async () => {
      setCameraError(null);
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 640 }, height: { ideal: 480 } },
          audio: false,
        });
        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
      } catch {
        if (!active) return;
        setCameraError(
          'Camera unavailable or permission denied. Enter the 6-digit code shown on the faculty screen below.',
        );
        return;
      }

      const scanFrame = () => {
        if (!active || submittedRef.current) return;
        const video = videoRef.current;
        const canvas = canvasRef.current;
        if (video && canvas && video.readyState >= 2 && video.videoWidth > 0) {
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          if (ctx) {
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const code = jsQR(imageData.data, imageData.width, imageData.height, {
              inversionAttempts: 'dontInvert',
            });
            if (code && code.data) {
              void verifyQrInput(code.data);
              return;
            }
          }
        }
        rafRef.current = requestAnimationFrame(scanFrame);
      };

      rafRef.current = requestAnimationFrame(scanFrame);
    };

    void startScanner();

    return () => {
      active = false;
      stopCamera();
    };
  }, [stage, stopCamera, verifyQrInput]);

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-md rounded-2xl bg-[#0F192E] border border-cyan-500/30 p-6 space-y-5 my-auto shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-cyan-400 uppercase tracking-wider">
              <QrCode className="w-3.5 h-3.5" />
              QR Attendance Scanner
            </div>
            <h2 className="text-lg font-bold text-white mt-0.5">
              Mark Attendance (30s Window)
            </h2>
            <p className="text-xs text-slate-400 mt-0.5 font-mono">
              {student.fullName} · {student.usn}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              stopCamera();
              onClose();
            }}
            aria-label="Close QR scanner"
            className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {stage === 'SCAN' && (
          <div className="space-y-4">
            <div className="relative rounded-2xl overflow-hidden bg-black aspect-square max-h-72 mx-auto border border-slate-800 flex items-center justify-center">
              {cameraError ? (
                <div className="p-6 text-center space-y-2 text-xs text-slate-300">
                  <Camera className="w-8 h-8 text-slate-500 mx-auto" />
                  <p>{cameraError}</p>
                </div>
              ) : (
                <>
                  <video
                    ref={videoRef}
                    muted
                    playsInline
                    className="w-full h-full object-cover"
                  />
                  <canvas ref={canvasRef} className="hidden" />
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                    <div className="w-48 h-48 rounded-2xl border-2 border-cyan-400 shadow-[0_0_0_9999px_rgba(7,13,26,0.5)]" />
                  </div>
                  <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-black/75 text-[11px] font-medium text-cyan-300 whitespace-nowrap">
                    Point camera at faculty&apos;s QR code
                  </div>
                </>
              )}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void verifyQrInput(manualCode);
              }}
              className="space-y-2.5 pt-2 border-t border-slate-800"
            >
              <label className="block space-y-1 text-xs">
                <span className="text-slate-300 font-medium flex items-center gap-1.5">
                  <KeyRound className="w-3.5 h-3.5 text-cyan-400" />
                  Or enter the 6-digit code shown with the QR
                </span>
                <div className="flex gap-2">
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={manualCode}
                    onChange={(e) => setManualCode(e.target.value.replace(/\D/g, ''))}
                    placeholder="e.g. 482910"
                    className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-[#070D1A] border border-slate-700 text-sm font-mono tracking-widest text-white focus:outline-none focus:border-cyan-500"
                  />
                  <button
                    type="submit"
                    disabled={manualCode.length !== 6}
                    className="min-h-[44px] px-5 rounded-xl bg-cyan-600 hover:bg-cyan-500 disabled:opacity-40 text-white text-xs font-semibold transition-colors"
                  >
                    Submit
                  </button>
                </div>
              </label>
              <p className="text-[11px] text-amber-300/90 flex items-start gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>
                  Each QR code is valid for <strong>30 seconds only</strong>. Students who do not mark within 30s are automatically marked <strong>ABSENT</strong>.
                </span>
              </p>
            </form>
          </div>
        )}

        {stage === 'VERIFYING' && (
          <div className="py-10 flex flex-col items-center justify-center gap-3 text-center">
            <Loader2 className="w-8 h-8 animate-spin text-cyan-400" />
            <p className="text-sm font-semibold text-white">
              Validating 30-Second QR Token...
            </p>
            <p className="text-xs text-slate-400">
              Checking expiry and recording PRESENT status for {student.usn}.
            </p>
          </div>
        )}

        {stage === 'SUCCESS' && verifiedInfo && (
          <div className="space-y-4">
            <div className="p-5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-center space-y-2">
              <ShieldCheck className="w-10 h-10 text-emerald-400 mx-auto" />
              <h3 className="text-base font-bold text-white">
                MARKED PRESENT!
              </h3>
              <p className="text-xs text-emerald-200">
                Verified inside the 30-second QR attendance window.
              </p>
            </div>
            <div className="rounded-xl bg-[#111C33] border border-slate-800 divide-y divide-slate-800 text-xs">
              <div className="flex justify-between p-3">
                <span className="text-slate-400">Student</span>
                <span className="text-white font-medium">{student.fullName}</span>
              </div>
              <div className="flex justify-between p-3">
                <span className="text-slate-400">USN</span>
                <span className="text-white font-mono">{student.usn}</span>
              </div>
              <div className="flex justify-between p-3">
                <span className="text-slate-400">Status</span>
                <span className="text-emerald-400 font-bold">PRESENT</span>
              </div>
              <div className="flex justify-between p-3">
                <span className="text-slate-400">Marked At (IST)</span>
                <span className="text-slate-200 font-mono tabular-nums">
                  {new Date(verifiedInfo.verifiedAt).toLocaleString('en-IN', {
                    timeZone: 'Asia/Kolkata',
                  })}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold flex items-center justify-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4" />
              Done
            </button>
          </div>
        )}

        {stage === 'FAILED' && (
          <div className="space-y-4">
            <div className="p-5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-center space-y-2">
              <ShieldAlert className="w-10 h-10 text-rose-400 mx-auto" />
              <h3 className="text-base font-bold text-white">
                QR Attendance Failed
              </h3>
              <p className="text-xs text-rose-200 leading-relaxed">
                {errorMessage || 'QR code expired (30-second limit) or invalid.'}
              </p>
            </div>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-700 text-slate-300 hover:bg-slate-800 text-sm font-medium"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  submittedRef.current = false;
                  setManualCode('');
                  setErrorMessage(null);
                  setStage('SCAN');
                }}
                className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-sm font-semibold"
              >
                Scan Again
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
