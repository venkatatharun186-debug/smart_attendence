import { useCallback, useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Loader2,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { authFetch } from '../lib/firebase';
import { finalizeSessionAbsentStudents } from '../services/firestoreService';
import type {
  AttendanceSession,
  Classroom,
  StudentRecord,
  SubjectRecord,
} from '../types/attendance';

interface Props {
  session: AttendanceSession;
  subject: SubjectRecord | undefined;
  classroom: Classroom | undefined;
  classStudents: StudentRecord[];
  onClose: () => void;
  onFinalized: () => Promise<void>;
}

interface GeneratedQrState {
  qrId: string;
  shortCode: string;
  qrPayload: string;
  issuedAt: number;
  expiresAt: number;
  durationSeconds: number;
}

export function FacultyQrModal({
  session,
  subject,
  classroom,
  classStudents,
  onClose,
  onFinalized,
}: Props) {
  const [generating, setGenerating] = useState(false);
  const [qrState, setQrState] = useState<GeneratedQrState | null>(null);
  const [qrImageUrl, setQrImageUrl] = useState<string | null>(null);
  const [remainingMs, setRemainingMs] = useState<number>(30_000);
  const [expired, setExpired] = useState(false);
  const [presentIds, setPresentIds] = useState<string[]>([]);
  const [finalizing, setFinalizing] = useState(false);
  const [summary, setSummary] = useState<{
    presentCount: number;
    markedAbsent: number;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const finalizedForQrRef = useRef<string | null>(null);
  const onFinalizedRef = useRef(onFinalized);
  onFinalizedRef.current = onFinalized;

  const generateNewQr = useCallback(async () => {
    setGenerating(true);
    setError(null);
    setExpired(false);
    setSummary(null);
    setPresentIds([]);
    setQrImageUrl(null);
    try {
      const res = await authFetch('/api/qr/generate', {
        method: 'POST',
        body: JSON.stringify({
          sessionId: session.id,
          classId: session.classId,
          subjectId: session.subjectId,
          classroomId: session.classroomId,
          sessionDate: session.sessionDate,
          startTime: session.startTime,
          endTime: session.endTime,
          status: session.status,
        }),
      });
      const json = (await res.json()) as GeneratedQrState & { error?: string };
      if (!res.ok || !json.qrId || !json.qrPayload) {
        throw new Error(json.error || 'Could not generate attendance QR code.');
      }

      const dataUrl = await QRCode.toDataURL(json.qrPayload, {
        width: 320,
        margin: 2,
        color: {
          dark: '#070D1A',
          light: '#FFFFFF',
        },
        errorCorrectionLevel: 'M',
      });

      finalizedForQrRef.current = null;
      setQrState(json);
      setQrImageUrl(dataUrl);
      setRemainingMs(Math.max(0, json.expiresAt - Date.now()));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate QR code.');
    } finally {
      setGenerating(false);
    }
  }, [session.id, session.classId, session.subjectId, session.classroomId]);

  useEffect(() => {
    void generateNewQr();
  }, [generateNewQr]);

  // High-frequency countdown timer + auto-mark-absent when 30s window expires
  useEffect(() => {
    if (!qrState || expired) return;

    const tick = window.setInterval(() => {
      const rem = Math.max(0, qrState.expiresAt - Date.now());
      setRemainingMs(rem);

      if (rem <= 0) {
        window.clearInterval(tick);
        setExpired(true);

        if (finalizedForQrRef.current !== qrState.qrId) {
          finalizedForQrRef.current = qrState.qrId;
          setFinalizing(true);
          void finalizeSessionAbsentStudents({
            session,
            classStudents,
          })
            .then(async (res) => {
              setSummary(res);
              await onFinalizedRef.current();
            })
            .catch((err) => {
              setError(
                err instanceof Error
                  ? `QR expired, but failed to auto-mark absent students: ${err.message}`
                  : 'QR expired, but failed to auto-mark absent students.',
              );
            })
            .finally(() => {
              setFinalizing(false);
            });
        }
      }
    }, 100);

    return () => window.clearInterval(tick);
  }, [qrState, expired, session, classStudents]);

  // Poll live scan status every 1s while QR is active
  useEffect(() => {
    if (!qrState || expired) return;

    const poll = window.setInterval(() => {
      void authFetch(`/api/qr/status/${encodeURIComponent(qrState.qrId)}`)
        .then(async (res) => {
          if (!res.ok) return;
          const data = (await res.json()) as {
            presentStudentIds?: string[];
          };
          if (Array.isArray(data.presentStudentIds)) {
            setPresentIds(data.presentStudentIds);
          }
        })
        .catch(() => {
          // ignore transient poll failures
        });
    }, 1000);

    return () => window.clearInterval(poll);
  }, [qrState, expired]);

  const secondsLeft = Math.ceil(remainingMs / 1000);
  const progressPct = Math.min(100, Math.max(0, (remainingMs / 30_000) * 100));
  const totalStudents = classStudents.length;

  const barColor = expired
    ? 'bg-rose-500'
    : secondsLeft <= 5
      ? 'bg-rose-500'
      : secondsLeft <= 9
        ? 'bg-amber-400'
        : 'bg-emerald-400';

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-lg rounded-2xl bg-[#0F192E] border border-emerald-500/30 p-6 space-y-5 my-auto shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-400 uppercase tracking-wider">
              <QrCode className="w-3.5 h-3.5" />
              30-Second Live QR Attendance
            </div>
            <h2 className="text-xl font-bold text-white mt-0.5">
              {subject?.subjectName || session.subjectId}
            </h2>
            <p className="text-xs text-slate-400 mt-0.5 font-mono">
              Room {classroom?.roomName || session.classroomId} · {session.sessionDate} ·{' '}
              {session.startTime}–{session.endTime} IST
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close QR modal"
            className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-200 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {/* Countdown Strip */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5 text-slate-300 font-medium">
              <Clock className="w-3.5 h-3.5 text-emerald-400" />
              {expired ? 'Window Expired' : 'Students must scan within:'}
            </span>
            <span
              className={`font-mono text-lg font-bold tabular-nums ${
                expired
                  ? 'text-rose-400'
                  : secondsLeft <= 5
                    ? 'text-rose-400 animate-pulse'
                    : secondsLeft <= 9
                      ? 'text-amber-300'
                      : 'text-emerald-400'
              }`}
            >
              {expired ? '0s' : `${secondsLeft}s`}
            </span>
          </div>
          <div className="w-full h-2.5 rounded-full bg-slate-800 overflow-hidden">
            <div
              className={`h-full transition-all duration-100 rounded-full ${barColor}`}
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        {/* QR Code Display */}
        <div className="flex flex-col items-center justify-center rounded-2xl bg-[#070D1A] border border-slate-800 p-5 gap-4">
          {generating ? (
            <div className="h-[260px] flex flex-col items-center justify-center gap-3 text-xs text-slate-300">
              <Loader2 className="w-8 h-8 animate-spin text-emerald-400" />
              <span>Generating secure 30-second QR code...</span>
            </div>
          ) : qrImageUrl ? (
            <div className="relative">
              <div
                className={`p-3 rounded-2xl bg-white transition-all ${
                  expired ? 'blur-md opacity-30 select-none' : ''
                }`}
              >
                <img
                  src={qrImageUrl}
                  alt="Attendance QR Code valid for 30 seconds"
                  className="w-60 h-60 block"
                />
              </div>
              {expired && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-center p-4">
                  <div className="px-4 py-2 rounded-xl bg-rose-600/90 text-white text-sm font-bold shadow-lg">
                    QR EXPIRED
                  </div>
                  <p className="text-xs text-rose-100 font-medium">
                    30-second attendance window closed
                  </p>
                </div>
              )}
            </div>
          ) : null}

          {qrState && !expired && (
            <div className="text-center space-y-1">
              <p className="text-[11px] text-slate-400 uppercase tracking-wider">
                Backup 6-Digit Code (valid 30s)
              </p>
              <p className="text-2xl font-mono font-bold tracking-[0.25em] text-emerald-300 tabular-nums">
                {qrState.shortCode}
              </p>
            </div>
          )}
        </div>

        {/* Live Attendance Counter / Finalized Auto-Absent Summary */}
        {finalizing ? (
          <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center gap-3 text-xs text-amber-200">
            <Loader2 className="w-4 h-4 animate-spin shrink-0" />
            <span>
              30 seconds elapsed — automatically marking non-scanned students as ABSENT...
            </span>
          </div>
        ) : summary ? (
          <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 space-y-2">
            <div className="flex items-center gap-2 text-emerald-300 text-xs font-semibold">
              <ShieldCheck className="w-4 h-4" />
              Attendance Finalized Automatically
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs pt-1">
              <div className="p-2.5 rounded-lg bg-[#070D1A] border border-emerald-500/20">
                <span className="text-slate-400 block">Marked Present</span>
                <span className="text-lg font-mono font-bold text-emerald-400">
                  {summary.presentCount}
                </span>
              </div>
              <div className="p-2.5 rounded-lg bg-[#070D1A] border border-rose-500/20">
                <span className="text-slate-400 block">Auto-Marked Absent</span>
                <span className="text-lg font-mono font-bold text-rose-400">
                  {summary.markedAbsent}
                </span>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-between px-4 py-3 rounded-xl bg-[#111C33] border border-slate-800 text-xs">
            <span className="flex items-center gap-2 text-slate-300">
              <Users className="w-4 h-4 text-emerald-400" />
              Students scanned in this 30s window
            </span>
            <span className="font-mono font-bold text-white tabular-nums">
              {presentIds.length} / {totalStudents}
            </span>
          </div>
        )}

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            disabled={generating || finalizing}
            onClick={() => void generateNewQr()}
            className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
          >
            <RefreshCw className={`w-4 h-4 ${generating ? 'animate-spin' : ''}`} />
            {expired ? 'Generate New 30s QR' : 'Regenerate 30s QR'}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-5 py-2.5 rounded-xl border border-slate-700 text-slate-200 hover:bg-slate-800 text-sm font-medium flex items-center justify-center gap-2"
          >
            {summary && <CheckCircle2 className="w-4 h-4 text-emerald-400" />}
            {summary ? 'View Roster' : 'Close'}
          </button>
        </div>
      </div>
    </div>
  );
}
