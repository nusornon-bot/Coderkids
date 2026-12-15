import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Search, UserCheck, X } from 'lucide-react';
import type { PorPor5StudentRecord } from '../utils/porPor5SyncStore.ts';
import { matchesFlexibleSearch, sanitizeStudentNickname } from '../utils/studentSearchUtils.ts';

interface StudentRosterComboboxProps {
  value: string;
  onChange: (value: string) => void;
  onSelectStudent?: (student: PorPor5StudentRecord) => void;
  roster: PorPor5StudentRecord[];
  placeholder?: string;
  required?: boolean;
  readOnly?: boolean;
  inputClassName?: string;
  ariaLabel?: string;
}

export const StudentRosterCombobox: React.FC<StudentRosterComboboxProps> = ({
  value,
  onChange,
  onSelectStudent,
  roster,
  placeholder = 'พิมพ์ค้นหาชื่อ, ชื่อเล่น หรือห้อง (เช่น 5/1)...',
  required = false,
  readOnly = false,
  inputClassName = '',
  ariaLabel,
}) => {
  const [open, setOpen] = useState(false);
  const [highlightIdx, setHighlightIdx] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);

  const filteredStudents = useMemo(() => {
    if (readOnly) return [];
    const q = value.trim();
    if (!q) return roster;
    return roster.filter((stu) =>
      matchesFlexibleSearch(
        q,
        [stu.name, stu.nickname, stu.studentId],
        [stu.fullGradeText, stu.room, stu.gradeLevelTag]
      )
    );
  }, [roster, value, readOnly]);

  useEffect(() => {
    setHighlightIdx(0);
  }, [value, open]);

  useEffect(() => {
    if (!open) return;
    const handleOutsideClick = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [open]);

  const handleChoose = (stu: PorPor5StudentRecord) => {
    onChange(stu.name);
    if (onSelectStudent) {
      onSelectStudent(stu);
    }
    setOpen(false);
  };

  if (readOnly) {
    return (
      <input
        type="text"
        required={required}
        readOnly
        value={value}
        aria-label={ariaLabel}
        placeholder={placeholder}
        className={`w-full p-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 cursor-not-allowed ${inputClassName}`}
      />
    );
  }

  const displayedList = filteredStudents.slice(0, 80);

  return (
    <div ref={containerRef} className="relative">
      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
      <input
        type="text"
        required={required}
        autoComplete="off"
        value={value}
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-autocomplete="list"
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          const next = e.target.value;
          onChange(next);
          setOpen(true);
          const exact = roster.find((stu) => stu.name === next);
          if (exact && onSelectStudent) {
            onSelectStudent(exact);
          }
        }}
        onKeyDown={(e) => {
          if (!open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
            setOpen(true);
            return;
          }
          if (!open) return;
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            setHighlightIdx((idx) =>
              displayedList.length > 0 ? (idx + 1) % displayedList.length : 0
            );
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setHighlightIdx((idx) =>
              displayedList.length > 0
                ? (idx - 1 + displayedList.length) % displayedList.length
                : 0
            );
          } else if (e.key === 'Enter' && displayedList[highlightIdx] && value.trim() !== displayedList[highlightIdx].name) {
            e.preventDefault();
            handleChoose(displayedList[highlightIdx]);
          } else if (e.key === 'Escape') {
            setOpen(false);
          }
        }}
        placeholder={placeholder}
        className={`w-full pl-8 pr-12 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-400 ${inputClassName}`}
      />

      <div className="absolute right-1.5 top-1/2 -translate-y-1/2 flex items-center gap-0.5">
        {value && (
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              onChange('');
              setOpen(true);
            }}
            aria-label="ล้างชื่อนักเรียน"
            className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
        <button
          type="button"
          tabIndex={-1}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => setOpen((prev) => !prev)}
          aria-label="เปิดรายชื่อนักเรียน"
          className="p-1 text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 cursor-pointer"
        >
          <ChevronDown className={`w-3.5 h-3.5 transition-transform ${open ? 'rotate-180' : ''}`} />
        </button>
      </div>

      {open && (
        <div className="absolute left-0 right-0 top-full mt-1 z-40 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl overflow-hidden">
          <div className="px-3 py-1.5 bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
            <span>
              {roster.length === 0
                ? 'ยังไม่มีรายชื่อใน ปพ.5 (พิมพ์ชื่อเองได้)'
                : `พบ ${filteredStudents.length} / ${roster.length} คน จากทะเบียน ปพ.5`}
            </span>
            {value.trim() && filteredStudents.length > 0 && (
              <span className="text-indigo-600 dark:text-indigo-400 font-semibold">
                คลิกเลือกเพื่อเติมห้องอัตโนมัติ
              </span>
            )}
          </div>

          {displayedList.length === 0 ? (
            <div className="px-3 py-3 text-xs text-slate-500 dark:text-slate-400">
              {roster.length === 0
                ? 'สามารถพิมพ์ชื่อ-สกุลนักเรียนเพื่อบันทึกได้ทันที'
                : `ไม่พบ “${value}” ในทะเบียน ปพ.5 — สามารถพิมพ์ชื่อเองเพื่อบันทึกได้`}
            </div>
          ) : (
            <ul role="listbox" className="max-h-56 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
              {displayedList.map((stu, idx) => {
                const isActive = idx === highlightIdx;
                const isSelected = stu.name === value;
                return (
                  <li key={stu.id} role="option" aria-selected={isSelected}>
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onMouseEnter={() => setHighlightIdx(idx)}
                      onClick={() => handleChoose(stu)}
                      className={`w-full px-3 py-2 text-left flex items-center justify-between gap-2 text-xs transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-900 dark:text-indigo-100'
                          : 'text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                      }`}
                    >
                      <div className="min-w-0 flex items-center gap-1.5">
                        {isSelected && (
                          <UserCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        )}
                        <span className="font-semibold truncate">{stu.name}</span>
                        {(() => {
                          const safeNick = sanitizeStudentNickname(stu.name, stu.nickname);
                          return safeNick ? (
                            <span className="text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
                              ({safeNick})
                            </span>
                          ) : null;
                        })()}
                      </div>
                      <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[11px] font-bold text-indigo-700 dark:text-indigo-300 shrink-0 tabular-nums">
                        {stu.fullGradeText || stu.room || stu.gradeLevelTag}
                      </span>
                    </button>
                  </li>
                );
              })}
              {filteredStudents.length > displayedList.length && (
                <li className="px-3 py-1.5 text-[11px] text-center text-slate-400 bg-slate-50/70 dark:bg-slate-800/40">
                  พิมพ์คำค้นหาเพิ่มเติมเพื่อกรองจากอีก {filteredStudents.length - displayedList.length} คน
                </li>
              )}
            </ul>
          )}
        </div>
      )}
    </div>
  );
};
