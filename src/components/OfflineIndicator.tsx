import React, { useEffect, useState } from 'react';
import { CheckCircle2, CloudUpload, Database, RefreshCw, WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus.ts';
import {
  OfflineSyncQueueItem,
  flushOfflineSyncQueue,
  listOfflineSyncQueue,
  subscribeOfflineSyncQueue,
} from '../utils/offlineSyncQueue.ts';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  const [pendingItems, setPendingItems] = useState<OfflineSyncQueueItem[]>(() =>
    listOfflineSyncQueue()
  );
  const [isFlushing, setIsFlushing] = useState(false);
  const [justSyncedCount, setJustSyncedCount] = useState(0);

  useEffect(() => {
    const unsub = subscribeOfflineSyncQueue((items) => {
      setPendingItems(items);
    });
    return unsub;
  }, []);

  const handleManualSync = async () => {
    if (!isOnline || isFlushing) return;
    setIsFlushing(true);
    try {
      const res = await flushOfflineSyncQueue();
      if (res.syncedCount > 0) {
        setJustSyncedCount(res.syncedCount);
        window.setTimeout(() => setJustSyncedCount(0), 4000);
      }
      setPendingItems(listOfflineSyncQueue());
    } finally {
      setIsFlushing(false);
    }
  };

  useEffect(() => {
    if (isOnline && pendingItems.length > 0 && !isFlushing) {
      void handleManualSync();
    }
  }, [isOnline]);

  if (!isOnline) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="fixed bottom-5 right-5 z-50 flex items-center gap-3 rounded-2xl bg-amber-700 text-white px-4 py-3 shadow-xl border border-amber-400/40 max-w-sm"
      >
        <div className="p-2 rounded-xl bg-white/15 shrink-0">
          <WifiOff className="w-4 h-4 text-white" />
        </div>
        <div className="text-xs space-y-0.5 min-w-0">
          <p className="font-bold">โหมดออฟไลน์ · เรียนและทำภารกิจต่อได้</p>
          <p className="text-[11px] text-amber-100 flex items-center gap-1.5">
            <Database className="w-3 h-3 shrink-0" />
            <span>
              {pendingItems.length > 0
                ? `คิวรอซิงก์อัตโนมัติ ${pendingItems.length} รายการเมื่อกลับมาออนไลน์`
                : 'บทเรียนถูกเก็บในเครื่องเรียบร้อยแล้ว'}
            </span>
          </p>
        </div>
      </div>
    );
  }

  if (justSyncedCount > 0 && pendingItems.length === 0) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="fixed bottom-5 right-5 z-50 flex items-center gap-2.5 rounded-2xl bg-emerald-700 text-white px-4 py-2.5 shadow-xl border border-emerald-400/40 text-xs font-bold"
      >
        <CheckCircle2 className="w-4 h-4 shrink-0" />
        <span>ซิงก์ข้อมูลค้างส่งขึ้น Cloud สำเร็จ {justSyncedCount} รายการ</span>
      </div>
    );
  }

  if (pendingItems.length > 0) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="fixed bottom-5 right-5 z-50 flex items-center gap-3 rounded-2xl bg-slate-900 text-white px-4 py-2.5 shadow-xl border border-indigo-400/40 text-xs"
      >
        <CloudUpload className="w-4 h-4 text-indigo-400 shrink-0" />
        <span className="font-semibold tabular-nums">
          มีข้อมูลรอซิงก์ {pendingItems.length} รายการ
        </span>
        <button
          type="button"
          onClick={() => void handleManualSync()}
          disabled={isFlushing}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white font-bold text-[11px] cursor-pointer whitespace-nowrap shrink-0"
        >
          <RefreshCw className={`w-3 h-3 shrink-0 ${isFlushing ? 'animate-spin' : ''}`} />
          <span>{isFlushing ? 'กำลังซิงก์...' : 'ซิงก์ทันที'}</span>
        </button>
      </div>
    );
  }

  return null;
};
