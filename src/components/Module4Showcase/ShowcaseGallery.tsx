import React, { useState, useMemo, useEffect, useRef } from 'react';
import { matchesFlexibleSearch } from '../../utils/studentSearchUtils.ts';
import { buildPaginationItems } from '../../utils/leaderboardUtils.ts';
import { ShowcaseProject, ShowcaseRubricEvaluation, ProjectStage } from '../../types/index.ts';
import { PROJECT_STAGES_CONFIG } from '../../data/learningData.ts';
import {
  Heart,
  Plus,
  ExternalLink,
  MessageSquare,
  Award,
  Sparkles,
  Lightbulb,
  PencilRuler,
  CheckCircle2,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Search,
  Info,
  TrendingUp,
  RefreshCw,
  Check,
  Calendar,
  Layers,
  X,
  Target,
  Clock,
  Sparkle,
  Pencil,
  Trash2,
  Tag,
  Filter,
  ClipboardCheck,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { soundEffects } from '../../utils/soundEffects.ts';
import { canManageShowcaseProject } from '../../utils/showcaseProjectSync.ts';
import {
  getDefaultShowcaseThumbnail,
  resolveShowcaseThumbnail,
} from '../../utils/showcaseThumbnails.ts';
import {
  SHOWCASE_RUBRIC_CRITERIA,
  ShowcaseRubricModal,
} from './ShowcaseRubricModal.tsx';

interface ShowcaseGalleryProps {
  projects: ShowcaseProject[];
  onOpenSubmitModal: () => void;
  onSelectProjectForReview: (project: ShowcaseProject) => void;
  onLikeProject: (projectId: string) => void;
  likedProjectIds: string[];
  onUpdateProjectStage?: (projectId: string, newStage: ProjectStage) => void;
  onEditProject?: (project: ShowcaseProject) => void;
  onDeleteProject?: (projectId: string) => void;
  onGradeProjectRubric?: (projectId: string, evaluation: ShowcaseRubricEvaluation) => void;
  teacherDisplayName?: string;
  currentUserId?: string | null;
  currentStudentName?: string;
  isTeacherAdmin?: boolean;
}

export type ShowcaseCategory = 'all' | 'scratch' | 'micro:bit' | 'python' | 'iot';

export function matchesShowcaseCategory(
  project: ShowcaseProject,
  category: ShowcaseCategory
): boolean {
  if (category === 'all') return true;
  const toolLower = (project.tool || '').toLowerCase();
  const categoryLower = (project.category || '').toLowerCase();
  const tagsLower = (project.tags || []).map((t) => t.toLowerCase());
  const textBlob = `${project.title || ''} ${project.description || ''} ${project.codeHighlights || ''}`.toLowerCase();

  if (category === 'scratch') {
    return (
      categoryLower === 'scratch' ||
      toolLower.includes('scratch') ||
      tagsLower.some((t) => t.includes('scratch'))
    );
  }
  if (category === 'micro:bit') {
    return (
      categoryLower === 'micro:bit' ||
      categoryLower === 'microbit' ||
      toolLower.includes('micro:bit') ||
      toolLower.includes('microbit') ||
      tagsLower.some((t) => t.includes('micro:bit') || t.includes('microbit'))
    );
  }
  if (category === 'python') {
    return (
      categoryLower === 'python' ||
      toolLower.includes('python') ||
      tagsLower.some((t) => t.includes('python')) ||
      /\bpython\b/.test(textBlob)
    );
  }
  if (category === 'iot') {
    return (
      categoryLower === 'iot' ||
      toolLower.includes('iot') ||
      tagsLower.some(
        (t) =>
          t.includes('iot') ||
          t.includes('sensor') ||
          t.includes('hardware') ||
          t.includes('physical computing') ||
          t.includes('smart school')
      ) ||
      /\biot\b|sensor|เซ็นเซอร์|smart\s+eco|อัจฉริยะ/.test(textBlob)
    );
  }
  return true;
}

export interface ShowcaseTagOption {
  tag: string;
  key: string;
  count: number;
}

export function normalizeShowcaseTag(rawTag: string): string {
  return String(rawTag || '')
    .trim()
    .replace(/^#+/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function collectShowcaseTags(projects: readonly ShowcaseProject[]): ShowcaseTagOption[] {
  const tagMap = new Map<string, { tag: string; count: number }>();

  for (const project of projects) {
    const seenInProject = new Set<string>();
    for (const raw of project.tags || []) {
      const cleaned = normalizeShowcaseTag(raw);
      if (!cleaned) continue;
      const key = cleaned.toLowerCase();
      if (seenInProject.has(key)) continue;
      seenInProject.add(key);

      const existing = tagMap.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        tagMap.set(key, { tag: cleaned, count: 1 });
      }
    }
  }

  return Array.from(tagMap.entries())
    .map(([key, value]) => ({ key, tag: value.tag, count: value.count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag, 'th'));
}

export function matchesShowcaseTags(
  project: ShowcaseProject,
  selectedTagKeys: readonly string[]
): boolean {
  if (!selectedTagKeys || selectedTagKeys.length === 0) return true;
  const projectTagKeys = new Set(
    (project.tags || [])
      .map((t) => normalizeShowcaseTag(t).toLowerCase())
      .filter(Boolean)
  );
  if (projectTagKeys.size === 0) return false;
  return selectedTagKeys.some((selected) => {
    const normalizedKey = normalizeShowcaseTag(selected).toLowerCase();
    return normalizedKey.length > 0 && projectTagKeys.has(normalizedKey);
  });
}

export interface ShowcaseFilterCriteria {
  category?: ShowcaseCategory;
  stage?: string;
  selectedTags?: readonly string[];
  searchQuery?: string;
}

export function filterShowcaseProjects(
  projects: readonly ShowcaseProject[],
  criteria: ShowcaseFilterCriteria
): ShowcaseProject[] {
  const category = criteria.category || 'all';
  const stage = criteria.stage || 'all';
  const selectedTags = criteria.selectedTags || [];
  const searchQuery = (criteria.searchQuery || '').trim();

  return projects.filter((p) => {
    if (!matchesShowcaseCategory(p, category)) {
      return false;
    }
    const pStage = p.stage || 'final';
    if (stage !== 'all' && pStage !== stage) {
      return false;
    }
    if (!matchesShowcaseTags(p, selectedTags)) {
      return false;
    }
    if (searchQuery) {
      const normalizedSearch = searchQuery.replace(/^#+/, '');
      const normalizedTags = (p.tags || []).map((t) => normalizeShowcaseTag(t));
      const matched = matchesFlexibleSearch(
        normalizedSearch || searchQuery,
        [p.title, p.studentName, p.description, p.tool, p.category || '', ...normalizedTags],
        [p.grade]
      );
      if (!matched) {
        return false;
      }
    }
    return true;
  });
}

export const ShowcaseGallery: React.FC<ShowcaseGalleryProps> = ({
  projects,
  onOpenSubmitModal,
  onSelectProjectForReview,
  onLikeProject,
  likedProjectIds,
  onUpdateProjectStage,
  onEditProject,
  onDeleteProject,
  onGradeProjectRubric,
  teacherDisplayName,
  currentUserId,
  currentStudentName,
  isTeacherAdmin = false,
}) => {
  const [filterCategory, setFilterCategory] = useState<ShowcaseCategory>('all');
  const [filterStage, setFilterStage] = useState<string>('all');
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [showAllTags, setShowAllTags] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [showGrowthGuide, setShowGrowthGuide] = useState<boolean>(false);
  const [selectedDetailProject, setSelectedDetailProject] = useState<ShowcaseProject | null>(null);
  const [rubricProjectId, setRubricProjectId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const gridSectionRef = useRef<HTMLDivElement | null>(null);

  const activeRubricProject = useMemo(() => {
    if (!rubricProjectId) return null;
    return projects.find((p) => p.id === rubricProjectId) || null;
  }, [projects, rubricProjectId]);

  const toggleTagFilter = (rawTag: string) => {
    const cleaned = normalizeShowcaseTag(rawTag);
    if (!cleaned) return;
    const key = cleaned.toLowerCase();
    soundEffects.playClick();
    setSelectedTags((prev) =>
      prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key]
    );
  };

  const clearAllFilters = () => {
    setFilterCategory('all');
    setFilterStage('all');
    setSelectedTags([]);
    setSearchQuery('');
  };

  const hasActiveFilters =
    filterCategory !== 'all' ||
    filterStage !== 'all' ||
    selectedTags.length > 0 ||
    searchQuery.trim().length > 0;

  const activeDetailProject = useMemo(() => {
    if (!selectedDetailProject) return null;
    return projects.find((p) => p.id === selectedDetailProject.id) || null;
  }, [projects, selectedDetailProject]);

  const canManage = (proj: ShowcaseProject) =>
    canManageShowcaseProject(proj, {
      currentUid: currentUserId,
      currentStudentName,
      isTeacherAdmin,
    });

  const handleConfirmDelete = (projectId: string) => {
    soundEffects.playClick();
    onDeleteProject?.(projectId);
    setConfirmDeleteId(null);
    if (selectedDetailProject?.id === projectId) {
      setSelectedDetailProject(null);
    }
  };

  // Fallback / default stage resolver
  const getProjectStage = (proj: ShowcaseProject): ProjectStage => {
    return proj.stage || 'final';
  };

  // Stage order for progression
  const stageOrder: ProjectStage[] = ['idea', 'draft', 'review', 'final'];

  // Calculate project distribution across stages
  const stageCounts = useMemo(() => {
    const counts: Record<ProjectStage, number> = {
      idea: 0,
      draft: 0,
      review: 0,
      final: 0,
    };
    projects.forEach((p) => {
      const s = getProjectStage(p);
      counts[s] = (counts[s] || 0) + 1;
    });
    return counts;
  }, [projects]);

  const categoryCounts = useMemo(() => {
    return {
      all: projects.length,
      scratch: projects.filter((p) => matchesShowcaseCategory(p, 'scratch')).length,
      'micro:bit': projects.filter((p) => matchesShowcaseCategory(p, 'micro:bit')).length,
      python: projects.filter((p) => matchesShowcaseCategory(p, 'python')).length,
      iot: projects.filter((p) => matchesShowcaseCategory(p, 'iot')).length,
    };
  }, [projects]);

  // Available tags scoped to current category & stage so counts stay relevant,
  // while always preserving any currently selected tags so users can uncheck them.
  const availableTags = useMemo(() => {
    const baseScope = projects.filter((p) => {
      if (!matchesShowcaseCategory(p, filterCategory)) return false;
      const pStage = getProjectStage(p);
      if (filterStage !== 'all' && pStage !== filterStage) return false;
      return true;
    });

    const scopedTags = collectShowcaseTags(baseScope);
    const allTagsMap = new Map(collectShowcaseTags(projects).map((t) => [t.key, t]));
    const scopedKeys = new Set(scopedTags.map((t) => t.key));

    const merged = [...scopedTags];
    for (const selKey of selectedTags) {
      if (!scopedKeys.has(selKey)) {
        const fallback = allTagsMap.get(selKey);
        merged.unshift({
          key: selKey,
          tag: fallback?.tag || selKey,
          count: 0,
        });
      }
    }
    return merged;
  }, [projects, filterCategory, filterStage, selectedTags]);

  const tagDisplayLookup = useMemo(() => {
    const map = new Map<string, string>();
    collectShowcaseTags(projects).forEach((t) => map.set(t.key, t.tag));
    return map;
  }, [projects]);

  const DEFAULT_VISIBLE_TAGS = 10;
  const visibleTags = useMemo(() => {
    if (showAllTags || availableTags.length <= DEFAULT_VISIBLE_TAGS) {
      return availableTags;
    }
    const top = availableTags.slice(0, DEFAULT_VISIBLE_TAGS);
    const topKeys = new Set(top.map((t) => t.key));
    const extraSelected = availableTags.filter(
      (t) => selectedTags.includes(t.key) && !topKeys.has(t.key)
    );
    return [...extraSelected, ...top];
  }, [availableTags, showAllTags, selectedTags]);

  // Filtered projects (Category + Stage + Tags + Search)
  const filtered = useMemo(() => {
    return filterShowcaseProjects(projects, {
      category: filterCategory,
      stage: filterStage,
      selectedTags,
      searchQuery,
    });
  }, [projects, filterCategory, filterStage, selectedTags, searchQuery]);

  const SHOWCASE_PAGE_SIZE = 15;
  const totalPages = Math.max(1, Math.ceil(filtered.length / SHOWCASE_PAGE_SIZE));
  const safeCurrentPage = Math.max(1, Math.min(totalPages, currentPage));
  const pageStartIdx = (safeCurrentPage - 1) * SHOWCASE_PAGE_SIZE;
  const paginatedProjects = useMemo(
    () => filtered.slice(pageStartIdx, pageStartIdx + SHOWCASE_PAGE_SIZE),
    [filtered, pageStartIdx]
  );
  const paginationItems = useMemo(
    () => buildPaginationItems(safeCurrentPage, totalPages),
    [safeCurrentPage, totalPages]
  );

  useEffect(() => {
    setCurrentPage(1);
  }, [filterCategory, filterStage, selectedTags, searchQuery]);

  const handleChangePage = (nextPage: number) => {
    const clamped = Math.max(1, Math.min(totalPages, nextPage));
    soundEffects.playClick();
    setCurrentPage(clamped);
    gridSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  // Stage helper info
  const getStageMeta = (stage: ProjectStage) => {
    return (
      PROJECT_STAGES_CONFIG.find((s) => s.stage === stage) ||
      PROJECT_STAGES_CONFIG[PROJECT_STAGES_CONFIG.length - 1]
    );
  };

  // Advance project stage
  const handleAdvanceStage = (proj: ShowcaseProject) => {
    const current = getProjectStage(proj);
    const currentIndex = stageOrder.indexOf(current);
    if (currentIndex < stageOrder.length - 1) {
      const nextStage = stageOrder[currentIndex + 1];
      if (onUpdateProjectStage) {
        onUpdateProjectStage(proj.id, nextStage);
      }
      soundEffects.playSuccess();
      if (nextStage === 'final') {
        confetti({ particleCount: 50, spread: 60, origin: { y: 0.6 } });
      }
    }
  };

  // Change stage from modal
  const handleChangeStageFromModal = (projId: string, targetStage: ProjectStage) => {
    if (onUpdateProjectStage) {
      onUpdateProjectStage(projId, targetStage);
      soundEffects.playSuccess();
      if (targetStage === 'final') {
        confetti({ particleCount: 55, spread: 65, origin: { y: 0.6 } });
      }
      // Update local modal state
      if (selectedDetailProject && selectedDetailProject.id === projId) {
        setSelectedDetailProject({
          ...selectedDetailProject,
          stage: targetStage,
        });
      }
    }
  };

  return (
    <div className="bg-white rounded-3xl border border-slate-200 p-6 md:p-8 shadow-sm space-y-7">
      {/* 1. Header & Primary Action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-6 border-b border-slate-100 gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-purple-600 uppercase tracking-wider">
              นิทรรศการผลงานและการเติบโต
            </span>
            <span className="text-xs text-slate-400">·</span>
            <span className="text-xs text-slate-500 font-medium">สพฐ. / สสวท. ว 4.2</span>
          </div>
          <h3 className="text-xl sm:text-2xl font-black text-slate-900 mt-1">
            คลังผลงานสร้างสรรค์ (Creative Showcase Gallery) 🎨
          </h3>
          <p className="text-xs sm:text-sm text-slate-500 mt-1 max-w-2xl leading-relaxed">
            ติดตามเส้นทางการเติบโตของโครงงานตั้งแต่จุดประกายไอเดีย สู่การร่างแบบ รับฟังคำแนะนำ และสร้างผลงานจริงที่สมบูรณ์
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowGrowthGuide(!showGrowthGuide)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-200 hover:border-purple-300 text-slate-700 hover:text-purple-700 bg-white hover:bg-purple-50/50 text-xs font-bold transition-all cursor-pointer shadow-xs"
          >
            <Info className="w-4 h-4 text-purple-600" />
            <span>{showGrowthGuide ? 'ซ่อนคู่มือการเติบโต' : '📖 คู่มือ 4 ขั้นตอนการเติบโต'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenSubmitModal}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow-md hover:shadow-indigo-200 transition-all active:scale-95 whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>นำเสนอผลงานของฉัน</span>
          </button>
        </div>
      </div>

      {/* 2. Visual Progress Timeline Banner: 4 Stages of Project Development */}
      <div className="p-5 sm:p-6 rounded-3xl bg-gradient-to-br from-indigo-50/80 via-purple-50/40 to-slate-50 border border-indigo-100 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-xl bg-indigo-600 text-white shadow-xs">
              <TrendingUp className="w-4 h-4" />
            </span>
            <div>
              <h4 className="text-sm sm:text-base font-black text-slate-900 flex items-center gap-2">
                <span>เส้นทางการเติบโตของโครงงาน (Project Development Journey)</span>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700">
                  4 ระยะการเรียนรู้
                </span>
              </h4>
              <p className="text-xs text-slate-600 mt-0.5">
                คลิกที่แต่ละขั้นตอนเพื่อดูผลงานที่อยู่ในระยะนั้น และมองเห็นพัฒนาการของเพื่อนๆ ในห้องเรียน
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-500 font-medium">
            <span className="flex items-center gap-1 font-bold text-slate-700">
              <Target className="w-3.5 h-3.5 text-indigo-600" />
              <span>ภาพรวมทั้งห้อง:</span>
            </span>
            <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200 font-bold text-indigo-700">
              {projects.length} โครงงาน
            </span>
          </div>
        </div>

        {/* 4 Interactive Stage Nodes in Timeline Stepper */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2">
          {PROJECT_STAGES_CONFIG.map((stageConfig, idx) => {
            const isSelected = filterStage === stageConfig.stage;
            const count = stageCounts[stageConfig.stage];
            const percent = projects.length > 0 ? Math.round((count / projects.length) * 100) : 0;

            return (
              <div
                key={stageConfig.stage}
                onClick={() => setFilterStage(isSelected ? 'all' : stageConfig.stage)}
                className={`relative p-4 rounded-2xl border transition-all cursor-pointer group flex flex-col justify-between ${
                  isSelected
                    ? `${stageConfig.badgeBgLight} ring-2 ${stageConfig.ringColor} shadow-md scale-[1.02]`
                    : 'bg-white hover:bg-slate-50/90 border-slate-200/90 hover:border-indigo-300 shadow-xs'
                }`}
              >
                {/* Connecting arrow indicator for visual flow (on desktop) */}
                {idx < PROJECT_STAGES_CONFIG.length - 1 && (
                  <div className="hidden lg:block absolute -right-2.5 top-1/2 -translate-y-1/2 z-10 w-5 h-5 rounded-full bg-slate-200 text-slate-500 flex items-center justify-center text-[10px] shadow-xs">
                    <ChevronRight className="w-3.5 h-3.5" />
                  </div>
                )}

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xl">{stageConfig.emoji}</span>
                      <span className="text-[11px] font-black uppercase tracking-wider text-slate-400">
                        ขั้นที่ {stageConfig.stepNumber}
                      </span>
                    </div>

                    <span
                      className={`text-xs font-black px-2 py-0.5 rounded-full ${
                        isSelected
                          ? stageConfig.badgeColor
                          : 'bg-slate-100 text-slate-700 group-hover:bg-indigo-100 group-hover:text-indigo-800'
                      }`}
                    >
                      {count} ชิ้น ({percent}%)
                    </span>
                  </div>

                  <h5 className="font-bold text-sm text-slate-900 group-hover:text-indigo-700 transition-colors">
                    {stageConfig.labelTh}
                  </h5>

                  <p className="text-[11px] text-slate-500 mt-1 leading-relaxed line-clamp-2">
                    {stageConfig.tagline}
                  </p>
                </div>

                {/* Micro Milestones & Progress */}
                <div className="mt-3 pt-2.5 border-t border-slate-100">
                  <div className="flex items-center justify-between text-[10px] text-slate-400 mb-1">
                    <span>ความก้าวหน้าโครงงาน</span>
                    <span className="font-mono font-bold text-slate-600">
                      {stageConfig.progressPercent}%
                    </span>
                  </div>
                  <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                    <div
                      className={`h-full ${stageConfig.dotColor} rounded-full transition-all duration-500`}
                      style={{ width: `${stageConfig.progressPercent}%` }}
                    />
                  </div>

                  <div className="mt-2 text-[10px] font-medium text-indigo-600 flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
                    <span>{isSelected ? '✓ กำลังแสดงระยะนี้ (คลิกเพื่อยกเลิก)' : 'คลิกเพื่อกรองระยะนี้'}</span>
                    <ArrowRight className="w-3 h-3" />
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Active Stage Filter Tag Notice */}
        {filterStage !== 'all' && (
          <div className="flex items-center justify-between p-2.5 px-3.5 rounded-xl bg-white border border-indigo-200 text-xs text-slate-700 shadow-xs">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-indigo-900">
                กำลังแสดงผลงานในระยะ: {getStageMeta(filterStage as ProjectStage).labelTh}
              </span>
              <span className="text-slate-400">·</span>
              <span className="text-slate-500">พบ {filtered.length} โครงงาน</span>
            </div>
            <button
              type="button"
              onClick={() => setFilterStage('all')}
              className="text-xs font-bold text-indigo-600 hover:text-indigo-800 hover:underline flex items-center gap-1 cursor-pointer"
            >
              <span>แสดงทุกระยะ (ล้างตัวกรอง)</span>
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* 3. Educational Growth Guide (Collapsible Drawer) */}
      {showGrowthGuide && (
        <div className="p-5 rounded-2xl bg-slate-900 text-white space-y-4 border border-slate-800 animate-fade-in shadow-xl">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-2">
              <span className="p-1.5 rounded-lg bg-amber-500/20 text-amber-400">
                <Sparkles className="w-4 h-4" />
              </span>
              <div>
                <h4 className="text-sm font-bold text-white">
                  คู่มือกระบวนการเติบโตของนักคิดดิจิทัล (Growth Mindset Framework)
                </h4>
                <p className="text-xs text-slate-300">
                  เข้าใจขั้นตอนการพัฒนาโครงงานจริง เพื่อสร้างความมั่นใจและเห็นคุณค่าในทุกความพยายาม
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowGrowthGuide(false)}
              className="text-slate-400 hover:text-white p-1 text-xs"
            >
              ✕ ปิด
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            {PROJECT_STAGES_CONFIG.map((s) => (
              <div key={s.stage} className="p-3.5 rounded-xl bg-slate-800/80 border border-slate-700/60 space-y-2">
                <div className="flex items-center gap-2 font-bold text-amber-300">
                  <span>{s.emoji}</span>
                  <span>{s.labelTh}</span>
                </div>
                <p className="text-slate-300 text-[11px] leading-relaxed">{s.description}</p>
                <div className="space-y-1 pt-1 border-t border-slate-700/50">
                  <span className="text-[10px] font-semibold text-slate-400 uppercase">
                    เป้าหมายที่ต้องผ่าน (Milestones):
                  </span>
                  {s.milestones.map((m, mIdx) => (
                    <div key={mIdx} className="flex items-start gap-1.5 text-[11px] text-slate-300">
                      <Check className="w-3 h-3 text-emerald-400 shrink-0 mt-0.5" />
                      <span>{m}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 4. Filters & Search Bar */}
      <div className="flex flex-col gap-3 pt-1">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Category Filter Tabs (Scratch, Micro:bit, Python, IoT) */}
          <div
            role="group"
            aria-label="ตัวกรองหมวดหมู่ผลงาน"
            className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 rounded-2xl w-fit max-w-full"
          >
            <span className="text-[11px] font-semibold text-slate-500 px-2">หมวดหมู่:</span>
            {(
              [
                { id: 'all', label: 'ทั้งหมด' },
                { id: 'scratch', label: '🐱 Scratch' },
                { id: 'micro:bit', label: '📟 Micro:bit' },
                { id: 'python', label: '🐍 Python' },
                { id: 'iot', label: '📡 IoT' },
              ] as const
            ).map((cat) => (
              <button
                key={cat.id}
                type="button"
                aria-pressed={filterCategory === cat.id}
                onClick={() => setFilterCategory(cat.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                  filterCategory === cat.id
                    ? 'bg-white text-indigo-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {cat.label} ({categoryCounts[cat.id]})
              </button>
            ))}
          </div>

          {/* Search input */}
          <div className="relative min-w-[200px] sm:min-w-[270px]">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ค้นหาชื่อโครงงาน, ผู้สร้าง, ห้อง, แท็ก..."
              className="w-full pl-9 pr-8 py-2 text-xs rounded-xl border border-slate-200 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 outline-none"
            />
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="ล้างคำค้นหา"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs cursor-pointer"
              >
                ✕
              </button>
            )}
          </div>
        </div>

        {/* Stage Filter Quick Controls */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-semibold text-slate-500">ระยะ:</span>
          <button
            type="button"
            onClick={() => setFilterStage('all')}
            className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              filterStage === 'all'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            ทุกระยะ ({projects.length})
          </button>
          {PROJECT_STAGES_CONFIG.map((s) => (
            <button
              key={s.stage}
              type="button"
              onClick={() => setFilterStage(s.stage)}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center gap-1 ${
                filterStage === s.stage
                  ? `${s.badgeColor} shadow-xs`
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              <span>{s.emoji}</span>
              <span>
                {s.labelShort} ({stageCounts[s.stage]})
              </span>
            </button>
          ))}
        </div>

        {/* Tag Filter Bar */}
        {availableTags.length > 0 && (
          <div
            role="group"
            aria-label="ตัวกรองตามแท็กโครงงาน"
            className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100"
          >
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 mr-0.5">
              <Tag className="w-3.5 h-3.5 text-indigo-500" />
              <span>แท็ก:</span>
            </span>

            <button
              type="button"
              aria-pressed={selectedTags.length === 0}
              onClick={() => setSelectedTags([])}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                selectedTags.length === 0
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              ทุกแท็ก
            </button>

            {visibleTags.map((item) => {
              const isSelected = selectedTags.includes(item.key);
              return (
                <button
                  key={item.key}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => toggleTagFilter(item.tag)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer border ${
                    isSelected
                      ? 'bg-indigo-50 text-indigo-800 border-indigo-300 ring-1 ring-indigo-200 shadow-xs'
                      : 'bg-white text-slate-600 border-slate-200 hover:border-indigo-300 hover:text-indigo-700 hover:bg-indigo-50/40'
                  }`}
                >
                  <span>#{item.tag}</span>
                  <span
                    className={`text-[10px] font-bold px-1.5 py-0.2 rounded-md ${
                      isSelected ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {item.count}
                  </span>
                  {isSelected && <X className="w-3 h-3 text-indigo-600" />}
                </button>
              );
            })}

            {availableTags.length > DEFAULT_VISIBLE_TAGS && (
              <button
                type="button"
                onClick={() => setShowAllTags((prev) => !prev)}
                className="px-2.5 py-1 rounded-lg text-xs font-bold text-indigo-600 hover:text-indigo-800 hover:bg-indigo-50 transition-colors cursor-pointer"
              >
                {showAllTags
                  ? 'ย่อรายการแท็ก'
                  : `+ ดูแท็กทั้งหมด (${availableTags.length - DEFAULT_VISIBLE_TAGS})`}
              </button>
            )}
          </div>
        )}

        {/* Active Filters & Result Summary */}
        {hasActiveFilters && (
          <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 rounded-xl bg-indigo-50/60 border border-indigo-100 text-xs">
            <div className="flex flex-wrap items-center gap-1.5 text-slate-700">
              <Filter className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
              <span className="font-bold text-indigo-900">
                พบ {filtered.length} จาก {projects.length} โครงงาน
              </span>
              {filterCategory !== 'all' && (
                <button
                  type="button"
                  onClick={() => setFilterCategory('all')}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-indigo-200 text-indigo-700 font-semibold hover:bg-indigo-50 cursor-pointer"
                >
                  <span>หมวดหมู่: {filterCategory}</span>
                  <X className="w-3 h-3" />
                </button>
              )}
              {filterStage !== 'all' && (
                <button
                  type="button"
                  onClick={() => setFilterStage('all')}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-indigo-200 text-indigo-700 font-semibold hover:bg-indigo-50 cursor-pointer"
                >
                  <span>ระยะ: {getStageMeta(filterStage as ProjectStage).labelShort}</span>
                  <X className="w-3 h-3" />
                </button>
              )}
              {selectedTags.map((tagKey) => (
                <button
                  key={tagKey}
                  type="button"
                  onClick={() => toggleTagFilter(tagKey)}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-indigo-200 text-indigo-700 font-semibold hover:bg-indigo-50 cursor-pointer"
                >
                  <span>#{tagDisplayLookup.get(tagKey) || tagKey}</span>
                  <X className="w-3 h-3" />
                </button>
              ))}
              {searchQuery.trim() && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-indigo-200 text-indigo-700 font-semibold hover:bg-indigo-50 cursor-pointer"
                >
                  <span>ค้นหา: &quot;{searchQuery.trim()}&quot;</span>
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={clearAllFilters}
              className="text-xs font-bold text-indigo-600 hover:text-indigo-800 hover:underline flex items-center gap-1 cursor-pointer shrink-0"
            >
              <span>ล้างตัวกรองทั้งหมด</span>
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* 5. Project Cards Grid */}
      {filtered.length === 0 ? (
        <div className="text-center py-12 px-4 rounded-3xl bg-slate-50 border border-dashed border-slate-200 space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-white border border-slate-200 text-slate-400 flex items-center justify-center mx-auto text-xl shadow-xs">
            🔍
          </div>
          <h4 className="text-sm font-bold text-slate-800">ไม่พบผลงานที่ตรงกับเงื่อนไขการค้นหา</h4>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            ลองปรับเปลี่ยนคำค้นหา หรือเลือกตัวกรองหมวดหมู่/แท็ก/ระยะการพัฒนาเป็น &quot;ทั้งหมด&quot; เพื่อดูโครงงานทั้งหมด
          </p>
          <button
            type="button"
            onClick={clearAllFilters}
            className="px-4 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold text-indigo-600 hover:bg-slate-100 transition-colors shadow-xs cursor-pointer"
          >
            ล้างตัวกรองทั้งหมด
          </button>
        </div>
      ) : (
        <div ref={gridSectionRef} className="space-y-5 scroll-mt-24">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 tabular-nums">
            <span>
              แสดงผลงานลำดับที่{' '}
              <strong className="text-slate-800">
                {pageStartIdx + 1}–{Math.min(pageStartIdx + paginatedProjects.length, filtered.length)}
              </strong>{' '}
              จากทั้งหมด <strong className="text-slate-800">{filtered.length}</strong> ผลงาน (หน้าละ {SHOWCASE_PAGE_SIZE} ผลงาน)
            </span>
            {totalPages > 1 && (
              <span>
                หน้า <strong className="text-slate-800">{safeCurrentPage}</strong> / {totalPages}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {paginatedProjects.map((proj) => {
            const isLiked = likedProjectIds.includes(proj.id);
            const stage = getProjectStage(proj);
            const stageMeta = getStageMeta(stage);
            const stageIdx = stageOrder.indexOf(stage);

            return (
              <div
                key={proj.id}
                className="group relative rounded-[26px] p-[2px] bg-slate-200/90 dark:bg-slate-800 shadow-xs hover:-translate-y-1.5 hover:scale-[1.02] hover:shadow-2xl hover:shadow-indigo-200/60 dark:hover:shadow-indigo-950/60 transition-all duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] will-change-transform motion-reduce:transition-none motion-reduce:hover:translate-y-0 motion-reduce:hover:scale-100"
              >
                {/* Soft outer rainbow-indigo aura glow on hover */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -inset-1 rounded-[30px] showcase-glow-gradient opacity-0 blur-md group-hover:opacity-60 dark:group-hover:opacity-75 transition-opacity duration-400"
                />

                {/* Crisp animated glowing gradient border ring */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 rounded-[26px] showcase-glow-gradient opacity-0 group-hover:opacity-100 transition-opacity duration-300"
                />

                {/* Cute twinkling sparkle stars around card edges on hover */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-2.5 -right-2 z-30 opacity-0 scale-0 group-hover:opacity-100 group-hover:scale-100 transition-all duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)]"
                >
                  <Sparkles className="w-5 h-5 text-amber-400 fill-amber-300 drop-shadow-[0_0_8px_rgba(251,191,36,0.9)] showcase-star-twinkle showcase-star-delay-1" />
                </div>
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-2 left-7 z-30 opacity-0 scale-0 group-hover:opacity-100 group-hover:scale-100 transition-all duration-300 delay-75 ease-[cubic-bezier(0.34,1.56,0.64,1)]"
                >
                  <Sparkle className="w-3.5 h-3.5 text-fuchsia-400 fill-fuchsia-300 drop-shadow-[0_0_6px_rgba(232,121,249,0.85)] showcase-star-twinkle showcase-star-delay-2" />
                </div>
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/3 -right-2.5 z-30 opacity-0 scale-0 group-hover:opacity-100 group-hover:scale-100 transition-all duration-300 delay-100 ease-[cubic-bezier(0.34,1.56,0.64,1)]"
                >
                  <Sparkle className="w-3.5 h-3.5 text-sky-400 fill-sky-300 drop-shadow-[0_0_6px_rgba(56,189,248,0.85)] showcase-star-twinkle showcase-star-delay-3" />
                </div>
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -bottom-2 -left-2 z-30 opacity-0 scale-0 group-hover:opacity-100 group-hover:scale-100 transition-all duration-300 delay-75 ease-[cubic-bezier(0.34,1.56,0.64,1)]"
                >
                  <Sparkles className="w-4 h-4 text-indigo-400 fill-indigo-300 drop-shadow-[0_0_7px_rgba(129,140,248,0.85)] showcase-star-twinkle showcase-star-delay-4" />
                </div>
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -bottom-1.5 right-10 z-30 opacity-0 scale-0 group-hover:opacity-100 group-hover:scale-100 transition-all duration-300 delay-150 ease-[cubic-bezier(0.34,1.56,0.64,1)]"
                >
                  <Sparkle className="w-3 h-3 text-amber-400 fill-amber-200 drop-shadow-[0_0_6px_rgba(251,191,36,0.85)] showcase-star-twinkle showcase-star-delay-2" />
                </div>

                {/* Inner Card Surface */}
                <div className="relative z-10 h-full bg-white dark:bg-slate-900 rounded-[24px] overflow-hidden flex flex-col justify-between">
                  {/* Diagonal Shine Sweep Beam on Hover */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 z-20 overflow-hidden rounded-[24px]"
                  >
                    <div className="showcase-card-shine-beam absolute inset-y-0 left-0 w-1/2 -translate-x-full bg-gradient-to-r from-transparent via-white/55 dark:via-white/20 to-transparent opacity-0" />
                  </div>

                  <div>
                    {/* Thumbnail & Badges */}
                    <div
                      onClick={() => setSelectedDetailProject(proj)}
                      className="relative aspect-video w-full overflow-hidden bg-slate-100 cursor-pointer"
                    >
                      <img
                        src={resolveShowcaseThumbnail(proj.thumbnailUrl, proj.tool)}
                        alt={proj.title}
                        referrerPolicy="no-referrer"
                        onError={(e) => {
                          const fallback = getDefaultShowcaseThumbnail(proj.tool);
                          if (e.currentTarget.src !== fallback) {
                            e.currentTarget.src = fallback;
                          }
                        }}
                        className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500 ease-out motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                      />

                      {/* Soft luminous hover sheen */}
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-indigo-950/40 via-transparent to-white/10 opacity-0 group-hover:opacity-100 transition-opacity duration-300"
                      />

                      {/* Tool Badge */}
                      <div className="absolute top-2.5 right-2.5 px-2.5 py-1 bg-black/75 group-hover:bg-indigo-600/90 backdrop-blur-sm rounded-lg text-[11px] font-bold text-white shadow-sm group-hover:-translate-y-0.5 transition-all duration-300 ease-out">
                        {proj.tool}
                      </div>

                      {/* Stage Badge on Thumbnail */}
                      <div className="absolute top-2.5 left-2.5 group-hover:-translate-y-0.5 group-hover:scale-105 transition-transform duration-300 ease-out">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-black shadow-sm ${stageMeta.badgeColor}`}
                        >
                          <span className="inline-block group-hover:rotate-12 transition-transform duration-300">
                            {stageMeta.emoji}
                          </span>
                          <span>{stageMeta.labelShort}</span>
                        </span>
                      </div>

                      {/* Cute hover peek prompt */}
                      <div className="pointer-events-none absolute bottom-2.5 left-2.5 px-2.5 py-1 rounded-xl bg-white/90 backdrop-blur-sm text-indigo-700 text-[10px] font-bold shadow-sm opacity-0 translate-y-2 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-300 ease-out flex items-center gap-1">
                        <Sparkles className="w-3 h-3 text-amber-500" />
                        <span>คลิกดูรายละเอียด</span>
                      </div>

                      {/* Multi-image indicator */}
                      {proj.images && proj.images.length > 1 && (
                        <div className="absolute bottom-2.5 right-2.5 px-2 py-0.5 bg-black/70 backdrop-blur-sm rounded-md text-[10px] font-semibold text-white flex items-center gap-1 group-hover:-translate-y-0.5 transition-transform duration-300">
                          <span>📷 {proj.images.length} ภาพ</span>
                        </div>
                      )}
                    </div>

                    {/* Visual Progress Timeline Stepper on Card */}
                    <div className="px-5 pt-3.5 pb-2 bg-slate-50/70 group-hover:bg-indigo-50/45 border-b border-slate-100 group-hover:border-indigo-100/80 transition-colors duration-300">
                      <div className="flex items-center justify-between text-[11px] mb-1.5">
                        <span className="font-bold text-slate-700 flex items-center gap-1">
                          <TrendingUp className="w-3.5 h-3.5 text-indigo-600 group-hover:scale-110 transition-transform duration-300" />
                          <span>ไทม์ไลน์การเติบโต:</span>
                        </span>
                        <span className="font-bold text-slate-900 font-mono text-[10px]">
                          ขั้นที่ {stageMeta.stepNumber}/4 ({stageMeta.progressPercent}%)
                        </span>
                      </div>

                      {/* 4 Connected Dots Indicator */}
                      <div className="flex items-center gap-1 relative my-1">
                        {PROJECT_STAGES_CONFIG.map((s, idx) => {
                          const isPast = idx < stageIdx;
                          const isCurrent = idx === stageIdx;
                          return (
                            <div key={s.stage} className="flex-1 flex items-center">
                              <div
                                title={`${s.labelTh} (${s.progressPercent}%)`}
                                className={`h-2 flex-1 rounded-full transition-all duration-300 ${
                                  isPast
                                    ? 'bg-emerald-500'
                                    : isCurrent
                                    ? `${s.dotColor} ring-2 ring-indigo-200 group-hover:ring-indigo-300`
                                    : 'bg-slate-200'
                                }`}
                              />
                              {idx < PROJECT_STAGES_CONFIG.length - 1 && <div className="w-1" />}
                            </div>
                          );
                        })}
                      </div>

                      <div className="flex items-center justify-between text-[10px] text-slate-500 mt-1">
                        <span className="truncate">{stageMeta.labelTh}</span>
                        {stageIdx < stageOrder.length - 1 && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleAdvanceStage(proj);
                            }}
                            className="group/advance font-bold text-indigo-600 hover:text-indigo-800 transition-colors ml-2 shrink-0 flex items-center gap-0.5 cursor-pointer"
                            title="คลิกเพื่อเลื่อนระดับการเติบโตของโครงงานนี้"
                          >
                            <span>ก้าวสู่ขั้นต่อไป</span>
                            <ArrowRight className="w-3 h-3 group-hover/advance:translate-x-0.5 transition-transform duration-200" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Content */}
                    <div className="p-5">
                      <div className="flex items-center justify-between gap-2 text-xs text-slate-500 mb-1.5">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="font-medium text-slate-700 truncate">{proj.studentName}</span>
                          <span aria-hidden="true">·</span>
                          <span className="shrink-0">{proj.grade}</span>
                        </div>
                        {canManage(proj) && (
                          <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold shrink-0">
                            {isTeacherAdmin ? 'จัดการได้' : 'ผลงานของฉัน'}
                          </span>
                        )}
                      </div>

                      <h4 className="text-base font-bold text-slate-900 group-hover:text-indigo-600 transition-colors duration-200 mb-2 line-clamp-1">
                        {proj.title}
                      </h4>

                      <p className="text-xs text-slate-600 leading-relaxed line-clamp-2 mb-3">
                        {proj.description}
                      </p>

                      {proj.projectUrl && (
                        <div className="mb-3">
                          <a
                            href={proj.projectUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="inline-flex items-center gap-1 text-[11px] text-indigo-600 hover:text-indigo-800 font-semibold bg-indigo-50 hover:bg-indigo-100 px-2.5 py-1 rounded-lg hover:-translate-y-0.5 transition-all duration-200"
                          >
                            <ExternalLink className="w-3 h-3" />
                            <span>เปิดดูโครงงานจริง</span>
                          </a>
                        </div>
                      )}

                      {/* Interactive clickable tags for instant filtering */}
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                        {proj.tags.map((rawTag, idx) => {
                          const cleanTag = normalizeShowcaseTag(rawTag);
                          if (!cleanTag) return null;
                          const isTagActive = selectedTags.includes(cleanTag.toLowerCase());
                          return (
                            <button
                              key={`${cleanTag}_${idx}`}
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleTagFilter(cleanTag);
                              }}
                              title={`คลิกเพื่อกรองโครงงานที่มีแท็ก #${cleanTag}`}
                              className={`px-2 py-0.5 rounded-md font-medium hover:-translate-y-0.5 active:scale-95 transition-all duration-200 cursor-pointer ${
                                isTagActive
                                  ? 'bg-indigo-100 text-indigo-800 font-bold ring-1 ring-indigo-300'
                                  : 'text-slate-500 hover:text-indigo-700 hover:bg-indigo-50'
                              }`}
                            >
                              #{cleanTag}
                            </button>
                          );
                        })}
                      </div>

                      {/* Rubric Score Summary Badge (visible to both teachers and students once graded) */}
                      {proj.rubricEvaluation && (
                        <div className="mt-3 p-2.5 rounded-xl bg-emerald-50/80 group-hover:bg-emerald-50 border border-emerald-200 transition-colors duration-300 space-y-1">
                          <div className="flex items-center justify-between gap-2 text-[11px]">
                            <span className="inline-flex items-center gap-1 font-bold text-emerald-900">
                              <Award className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                              <span>ผลประเมิน Rubric: {proj.rubricEvaluation.totalScore}/16</span>
                            </span>
                            <span className="px-2 py-0.5 rounded-md bg-emerald-600 text-white text-[10px] font-black">
                              {proj.rubricEvaluation.levelLabel}
                            </span>
                          </div>
                          {proj.rubricEvaluation.teacherFeedback && (
                            <p className="text-[11px] text-emerald-800 line-clamp-2 leading-snug">
                              &quot;{proj.rubricEvaluation.teacherFeedback}&quot;
                            </p>
                          )}
                        </div>
                      )}

                      {/* Owner / Teacher Action Bar (Rubric Grading + Edit & Delete) */}
                      {((isTeacherAdmin && onGradeProjectRubric) ||
                        (canManage(proj) && (onEditProject || onDeleteProject))) && (
                        <div className="mt-3 pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-end gap-1.5">
                          {confirmDeleteId === proj.id ? (
                            <div className="flex items-center gap-1.5 bg-rose-50 border border-rose-200 px-2.5 py-1 rounded-xl text-[11px]">
                              <span className="font-bold text-rose-700">ยืนยันลบผลงานนี้?</span>
                              <button
                                type="button"
                                onClick={() => handleConfirmDelete(proj.id)}
                                className="px-2 py-0.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold active:scale-95 transition-all cursor-pointer"
                              >
                                ลบเลย
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2 py-0.5 rounded-lg bg-white border border-slate-200 text-slate-600 hover:bg-slate-100 font-semibold active:scale-95 transition-all cursor-pointer"
                              >
                                ยกเลิก
                              </button>
                            </div>
                          ) : (
                            <>
                              {isTeacherAdmin && onGradeProjectRubric && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    soundEffects.playClick();
                                    setRubricProjectId(proj.id);
                                  }}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 font-bold text-[11px] hover:-translate-y-0.5 active:scale-95 transition-all duration-200 cursor-pointer"
                                >
                                  <ClipboardCheck className="w-3 h-3" />
                                  <span>
                                    {proj.rubricEvaluation
                                      ? `แก้ไข Rubric (${proj.rubricEvaluation.totalScore}/16)`
                                      : 'ให้คะแนน Rubric'}
                                  </span>
                                </button>
                              )}
                              {canManage(proj) && onEditProject && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    soundEffects.playClick();
                                    onEditProject(proj);
                                  }}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 font-bold text-[11px] hover:-translate-y-0.5 active:scale-95 transition-all duration-200 cursor-pointer"
                                >
                                  <Pencil className="w-3 h-3" />
                                  <span>แก้ไขผลงาน</span>
                                </button>
                              )}
                              {canManage(proj) && onDeleteProject && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    soundEffects.playClick();
                                    setConfirmDeleteId(proj.id);
                                  }}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold text-[11px] hover:-translate-y-0.5 active:scale-95 transition-all duration-200 cursor-pointer"
                                >
                                  <Trash2 className="w-3 h-3" />
                                  <span>ลบผลงาน</span>
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Card Footer Actions */}
                  <div className="px-5 py-3.5 bg-slate-50/80 group-hover:bg-indigo-50/40 border-t border-slate-100 group-hover:border-indigo-100/80 transition-colors duration-300 flex items-center justify-between text-xs">
                    <button
                      type="button"
                      onClick={() => onLikeProject(proj.id)}
                      className={`group/like flex items-center gap-1.5 font-bold hover:scale-110 active:scale-90 transition-all duration-200 cursor-pointer ${
                        isLiked ? 'text-rose-600' : 'text-slate-500 hover:text-rose-600'
                      }`}
                    >
                      <Heart
                        className={`w-4 h-4 transition-transform duration-200 group-hover/like:scale-110 ${
                          isLiked ? 'fill-rose-600' : ''
                        }`}
                      />
                      <span className="tabular-nums">{proj.likes}</span>
                    </button>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedDetailProject(proj)}
                        className="text-slate-700 hover:text-indigo-600 font-bold text-xs px-2.5 py-1 rounded-lg hover:bg-white hover:shadow-xs hover:-translate-y-0.5 active:scale-95 transition-all duration-200 cursor-pointer"
                      >
                        ดูแนวคิด &amp; ไทม์ไลน์
                      </button>

                      <button
                        type="button"
                        onClick={() => onSelectProjectForReview(proj)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 bg-indigo-50 text-indigo-700 hover:bg-indigo-600 hover:text-white rounded-lg font-bold text-xs hover:-translate-y-0.5 hover:shadow-sm active:scale-95 transition-all duration-200 cursor-pointer"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>ให้คำชม (2 Stars)</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
          </div>

          {totalPages > 1 && (
            <div className="pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-slate-100 text-xs">
              <div className="text-slate-500 tabular-nums">
                แสดงผลงานลำดับที่{' '}
                <strong className="text-slate-700">
                  {pageStartIdx + 1}–{Math.min(pageStartIdx + paginatedProjects.length, filtered.length)}
                </strong>{' '}
                จาก <strong className="text-slate-700">{filtered.length}</strong> ผลงาน · หน้า {safeCurrentPage} / {totalPages}
              </div>

              <nav aria-label="แบ่งหน้าคลังผลงานสร้างสรรค์" className="flex flex-wrap items-center gap-1">
                <button
                  type="button"
                  onClick={() => handleChangePage(1)}
                  disabled={safeCurrentPage <= 1}
                  aria-label="หน้าแรก"
                  className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
                >
                  <ChevronsLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleChangePage(safeCurrentPage - 1)}
                  disabled={safeCurrentPage <= 1}
                  className="inline-flex items-center gap-1 px-2.5 h-8 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 font-semibold disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap shrink-0 transition-colors"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>ก่อนหน้า</span>
                </button>

                {paginationItems.map((item, idx) =>
                  item === 'ellipsis' ? (
                    <span key={`showcase_ellipsis_${idx}`} className="px-1.5 text-slate-400 select-none">
                      …
                    </span>
                  ) : (
                    <button
                      key={item}
                      type="button"
                      onClick={() => handleChangePage(item)}
                      aria-current={item === safeCurrentPage ? 'page' : undefined}
                      className={`min-w-8 h-8 px-2 rounded-lg font-mono font-bold tabular-nums transition-colors cursor-pointer ${
                        item === safeCurrentPage
                          ? 'bg-indigo-600 text-white border border-indigo-600 shadow-xs'
                          : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {item}
                    </button>
                  )
                )}

                <button
                  type="button"
                  onClick={() => handleChangePage(safeCurrentPage + 1)}
                  disabled={safeCurrentPage >= totalPages}
                  className="inline-flex items-center gap-1 px-2.5 h-8 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 font-semibold disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap shrink-0 transition-colors"
                >
                  <span>ถัดไป</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleChangePage(totalPages)}
                  disabled={safeCurrentPage >= totalPages}
                  aria-label="หน้าสุดท้าย"
                  className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
                >
                  <ChevronsRight className="w-3.5 h-3.5" />
                </button>
              </nav>
            </div>
          )}
        </div>
      )}

      {/* 6. Comprehensive Project Detail & Growth Timeline Modal */}
      {activeDetailProject && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm overflow-y-auto animate-fade-in">
          <div className="bg-white rounded-3xl border border-slate-200 max-w-3xl w-full p-6 sm:p-8 shadow-2xl my-8 space-y-6 max-h-[92vh] overflow-y-auto">
            {/* Modal Header */}
            <div className="flex items-start justify-between pb-4 border-b border-slate-100">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-indigo-600 uppercase">
                    {activeDetailProject.tool}
                  </span>
                  <span className="text-xs text-slate-400">·</span>
                  <span
                    className={`text-[11px] font-black px-2 py-0.5 rounded-full ${
                      getStageMeta(getProjectStage(activeDetailProject)).badgeColor
                    }`}
                  >
                    {getStageMeta(getProjectStage(activeDetailProject)).emoji}{' '}
                    {getStageMeta(getProjectStage(activeDetailProject)).labelTh}
                  </span>
                </div>
                <h3 className="text-lg sm:text-xl font-black text-slate-900 mt-1">
                  {activeDetailProject.title}
                </h3>
                <div className="text-xs text-slate-500 mt-1">
                  สร้างสรรค์โดย <strong className="text-slate-800">{activeDetailProject.studentName}</strong> (
                  {activeDetailProject.grade})
                </div>
                {activeDetailProject.tags && activeDetailProject.tags.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 mt-2">
                    {activeDetailProject.tags.map((rawTag, idx) => {
                      const cleanTag = normalizeShowcaseTag(rawTag);
                      if (!cleanTag) return null;
                      const isTagActive = selectedTags.includes(cleanTag.toLowerCase());
                      return (
                        <button
                          key={`${cleanTag}_${idx}`}
                          type="button"
                          onClick={() => {
                            if (!isTagActive) {
                              toggleTagFilter(cleanTag);
                            }
                            setSelectedDetailProject(null);
                          }}
                          className={`px-2 py-0.5 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                            isTagActive
                              ? 'bg-indigo-600 text-white'
                              : 'bg-slate-100 text-slate-600 hover:bg-indigo-50 hover:text-indigo-700'
                          }`}
                          title={`กรองโครงงานตามแท็ก #${cleanTag}`}
                        >
                          #{cleanTag}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={() => setSelectedDetailProject(null)}
                className="text-slate-400 hover:text-slate-700 p-1.5 rounded-xl hover:bg-slate-100 transition-colors"
              >
                ✕
              </button>
            </div>

            {/* EXPANDED PROJECT GROWTH TIMELINE (Idea -> Draft -> Review -> Final) */}
            <div className="p-5 sm:p-6 rounded-2xl bg-gradient-to-br from-slate-50 via-indigo-50/30 to-purple-50/20 border border-slate-200 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200/80 pb-3">
                <div className="flex items-center gap-2">
                  <span className="p-1.5 rounded-lg bg-indigo-600 text-white">
                    <TrendingUp className="w-4 h-4" />
                  </span>
                  <div>
                    <h4 className="text-sm font-bold text-slate-900">
                      เส้นทางการเติบโตและพัฒนาการของผลงานนี้ (Project Growth Timeline)
                    </h4>
                    <p className="text-[11px] text-slate-500">
                      แสดงขั้นตอนตั้งแต่เริ่มคิด พัฒนาต้นแบบแรก รับฟีดแบ็ก จนถึงผลงานฉบับสมบูรณ์
                    </p>
                  </div>
                </div>

                {/* Stage Switcher Controls inside Modal */}
                <div className="flex items-center gap-1.5 text-xs">
                  <span className="text-slate-500 font-medium text-[11px]">ปรับระดับ:</span>
                  <div className="flex items-center gap-1 bg-white p-1 rounded-xl border border-slate-200 shadow-xs">
                    {stageOrder.map((stg) => {
                      const cur = getProjectStage(activeDetailProject);
                      const isCur = cur === stg;
                      const sInfo = getStageMeta(stg);
                      return (
                        <button
                          key={stg}
                          type="button"
                          onClick={() => handleChangeStageFromModal(activeDetailProject.id, stg)}
                          className={`px-2 py-1 rounded-lg text-[10px] font-bold transition-all cursor-pointer ${
                            isCur
                              ? `${sInfo.badgeColor} shadow-xs`
                              : 'text-slate-600 hover:bg-slate-100'
                          }`}
                          title={`ปรับโครงงานสู่ระยะ ${sInfo.labelTh}`}
                        >
                          <span>{sInfo.emoji}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* 4 Vertical Timeline Stages */}
              <div className="relative pl-6 sm:pl-8 space-y-5 before:absolute before:left-3 sm:before:left-4 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200">
                {PROJECT_STAGES_CONFIG.map((stageConfig, sIdx) => {
                  const currentStage = getProjectStage(activeDetailProject);
                  const currentIdx = stageOrder.indexOf(currentStage);
                  const isDone = sIdx < currentIdx;
                  const isCurrent = sIdx === currentIdx;
                  const isUpcoming = sIdx > currentIdx;

                  // Historical note if available
                  const historyItem = activeDetailProject.stageHistory?.[stageConfig.stage];

                  return (
                    <div key={stageConfig.stage} className="relative">
                      {/* Node Bullet */}
                      <div
                        className={`absolute -left-6 sm:-left-8 top-1 w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold transition-all shadow-xs ${
                          isDone
                            ? 'bg-emerald-500 text-white ring-4 ring-emerald-100'
                            : isCurrent
                            ? `${stageConfig.badgeColor} ring-4 ring-indigo-100 scale-110 animate-pulse`
                            : 'bg-slate-200 text-slate-500'
                        }`}
                      >
                        {isDone ? (
                          <Check className="w-3.5 h-3.5" />
                        ) : (
                          <span>{stageConfig.stepNumber}</span>
                        )}
                      </div>

                      {/* Stage Card */}
                      <div
                        className={`p-3.5 sm:p-4 rounded-xl border transition-all ${
                          isCurrent
                            ? `${stageConfig.badgeBgLight} border-indigo-300 shadow-sm`
                            : isDone
                            ? 'bg-white border-emerald-200/80'
                            : 'bg-white/60 border-slate-200/70 opacity-75'
                        }`}
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 mb-1.5">
                          <div className="flex items-center gap-2">
                            <span className="text-base">{stageConfig.emoji}</span>
                            <span className="font-bold text-xs sm:text-sm text-slate-900">
                              {stageConfig.labelTh}
                            </span>
                            {isCurrent && (
                              <span className="px-2 py-0.5 rounded-full bg-indigo-600 text-white font-bold text-[10px]">
                                อยู่ในระยะนี้
                              </span>
                            )}
                            {isDone && (
                              <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[10px]">
                                สำเร็จแล้ว ✓
                              </span>
                            )}
                          </div>

                          <div className="text-[11px] text-slate-400 font-medium">
                            {historyItem?.date || (isDone ? 'สำเร็จในขั้นก่อนหน้า' : isCurrent ? 'กำลังดำเนินการ' : 'รอเริ่มขั้นตอนถัดไป')}
                          </div>
                        </div>

                        <p className="text-[11px] sm:text-xs text-slate-600 leading-relaxed mb-2">
                          {stageConfig.description}
                        </p>

                        {/* Student Journey Note */}
                        {historyItem?.note && (
                          <div className="p-2.5 rounded-lg bg-white/90 border border-slate-200 text-[11px] text-slate-700 italic space-y-0.5 mb-2">
                            <span className="font-bold not-italic text-indigo-700 block text-[10px] uppercase">
                              บันทึกการเติบโตของผู้เรียน (Student Journal):
                            </span>
                            <span>&quot;{historyItem.note}&quot;</span>
                          </div>
                        )}

                        {/* Milestone checklist */}
                        <div className="space-y-1">
                          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                            หมุดหมายความสำเร็จ (Milestones):
                          </span>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 text-[11px]">
                            {stageConfig.milestones.map((ms, mIndex) => {
                              const isCompletedMs = isDone || (isCurrent && mIndex === 0);
                              return (
                                <div
                                  key={mIndex}
                                  className={`flex items-center gap-1.5 p-1 rounded-md ${
                                    isCompletedMs
                                      ? 'text-emerald-800 font-medium bg-emerald-50/60'
                                      : 'text-slate-500'
                                  }`}
                                >
                                  {isCompletedMs ? (
                                    <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                  ) : (
                                    <div className="w-3.5 h-3.5 rounded-full border border-slate-300 shrink-0" />
                                  )}
                                  <span className="truncate">{ms}</span>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Uploaded Images Preview Gallery */}
            {activeDetailProject.images && activeDetailProject.images.length > 0 && (
              <div className="space-y-2">
                <span className="font-semibold text-slate-800 text-xs sm:text-sm flex items-center justify-between">
                  <span>ภาพตัวอย่างผลงาน ({activeDetailProject.images.length} ภาพ):</span>
                  <span className="text-[11px] text-slate-400 font-normal">คลิกเพื่อดูภาพขยาย</span>
                </span>
                <div
                  className={`grid gap-3 ${
                    activeDetailProject.images.length > 1 ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'
                  }`}
                >
                  {activeDetailProject.images.map((imgSrc, i) => {
                    const resolvedImg = resolveShowcaseThumbnail(imgSrc, activeDetailProject.tool);
                    return (
                      <a
                        key={i}
                        href={resolvedImg}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block relative aspect-video rounded-2xl overflow-hidden border border-slate-200 bg-slate-100 group shadow-xs hover:border-indigo-400 transition-all"
                        title="คลิกเพื่อเปิดภาพเต็ม"
                      >
                        <img
                          src={resolvedImg}
                          alt={`ภาพตัวอย่าง ${i + 1}`}
                          onError={(e) => {
                            const fallback = getDefaultShowcaseThumbnail(activeDetailProject.tool);
                            if (e.currentTarget.src !== fallback) {
                              e.currentTarget.src = fallback;
                            }
                          }}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                        <span className="absolute bottom-2 left-2 px-2 py-0.5 bg-black/70 text-white rounded text-[10px] font-medium">
                          ภาพที่ {i + 1}
                        </span>
                      </a>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Project Link URL Banner */}
            {activeDetailProject.projectUrl && (
              <div className="p-3.5 rounded-2xl bg-indigo-50 border border-indigo-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
                <div className="flex items-center gap-2 text-indigo-950 font-semibold text-xs min-w-0">
                  <ExternalLink className="w-4 h-4 text-indigo-600 shrink-0" />
                  <span className="truncate">
                    ลิงก์โครงงาน:{' '}
                    <strong className="font-mono text-indigo-700">{activeDetailProject.projectUrl}</strong>
                  </span>
                </div>
                <a
                  href={activeDetailProject.projectUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shrink-0 transition-colors shadow-xs"
                >
                  <span>เปิดดูผลงานจริง</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            )}

            {/* Objective & Description */}
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-1 text-xs sm:text-sm">
              <span className="font-bold text-slate-800">วัตถุประสงค์และภาพรวมโครงงาน:</span>
              <p className="text-slate-600 leading-relaxed">{activeDetailProject.description}</p>
            </div>

            {/* Code Highlights */}
            {activeDetailProject.codeHighlights && (
              <div className="p-4 rounded-2xl bg-indigo-50/50 border border-indigo-100 space-y-1 text-xs sm:text-sm">
                <span className="font-bold text-indigo-900">
                  การคิดเป็นลำดับขั้นและไฮไลท์โค้ด (Computational Thinking & Code):
                </span>
                <p className="text-indigo-800 font-mono text-xs leading-relaxed">
                  {activeDetailProject.codeHighlights}
                </p>
              </div>
            )}

            {/* Reflection & Debugging */}
            {activeDetailProject.reflectionNote && (
              <div className="p-4 rounded-2xl bg-amber-50/60 border border-amber-200 space-y-1 text-xs sm:text-sm">
                <span className="font-bold text-amber-900">
                  ปัญหาที่พบและการแก้ปัญหา (Reflection &amp; Debugging):
                </span>
                <p className="text-amber-800 leading-relaxed">{activeDetailProject.reflectionNote}</p>
              </div>
            )}

            {/* Teacher Rubric Evaluation Breakdown */}
            {activeDetailProject.rubricEvaluation && (
              <div className="p-4 sm:p-5 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-emerald-200/70">
                  <div className="flex items-center gap-2">
                    <Award className="w-4 h-4 text-emerald-700" />
                    <span className="font-black text-emerald-950 text-sm">
                      ผลการประเมินเกณฑ์ Rubric โดยคุณครู
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-black text-emerald-900 tabular-nums">
                      {activeDetailProject.rubricEvaluation.totalScore} / 16 คะแนน (
                      {Math.round((activeDetailProject.rubricEvaluation.totalScore / 16) * 100)}%)
                    </span>
                    <span className="px-2.5 py-0.5 rounded-lg bg-emerald-600 text-white font-black text-[11px]">
                      {activeDetailProject.rubricEvaluation.levelLabel}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {SHOWCASE_RUBRIC_CRITERIA.map((criterion) => {
                    const scoreVal = activeDetailProject.rubricEvaluation![criterion.key];
                    return (
                      <div
                        key={criterion.key}
                        className="p-2.5 rounded-xl bg-white border border-emerald-100 flex items-center justify-between gap-2"
                      >
                        <span className="font-semibold text-slate-700 text-[11px] leading-snug">
                          {criterion.title}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 font-black text-xs shrink-0 tabular-nums">
                          {scoreVal}/4
                        </span>
                      </div>
                    );
                  })}
                </div>

                {activeDetailProject.rubricEvaluation.teacherFeedback && (
                  <div className="p-3 rounded-xl bg-white/90 border border-emerald-200/80 text-emerald-950 leading-relaxed">
                    <span className="font-bold block text-[11px] text-emerald-700 mb-0.5">
                      ข้อเสนอแนะจากคุณครู ({activeDetailProject.rubricEvaluation.gradedByName}):
                    </span>
                    <p>{activeDetailProject.rubricEvaluation.teacherFeedback}</p>
                  </div>
                )}
              </div>
            )}

            {/* Modal Actions */}
            <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                {isTeacherAdmin && onGradeProjectRubric && (
                  <button
                    type="button"
                    onClick={() => {
                      const targetId = activeDetailProject.id;
                      setSelectedDetailProject(null);
                      setRubricProjectId(targetId);
                    }}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 bg-emerald-600 text-white rounded-xl text-xs font-bold hover:bg-emerald-700 transition-colors cursor-pointer shadow-xs"
                  >
                    <ClipboardCheck className="w-4 h-4" />
                    <span>
                      {activeDetailProject.rubricEvaluation
                        ? `แก้ไขคะแนน Rubric (${activeDetailProject.rubricEvaluation.totalScore}/16)`
                        : 'ให้คะแนน Rubric'}
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    const p = activeDetailProject;
                    setSelectedDetailProject(null);
                    onSelectProjectForReview(p);
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 bg-indigo-600 text-white rounded-xl text-xs font-bold hover:bg-indigo-700 transition-colors cursor-pointer shadow-xs"
                >
                  <MessageSquare className="w-4 h-4" />
                  <span>ให้ข้อเสนอแนะเพื่อน (Two Stars &amp; A Wish)</span>
                </button>

                {canManage(activeDetailProject) && onEditProject && (
                  <button
                    type="button"
                    onClick={() => {
                      const p = activeDetailProject;
                      setSelectedDetailProject(null);
                      onEditProject(p);
                    }}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded-xl text-xs font-bold transition-colors cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>แก้ไขผลงาน</span>
                  </button>
                )}

                {canManage(activeDetailProject) && onDeleteProject && (
                  confirmDeleteId === activeDetailProject.id ? (
                    <div className="inline-flex items-center gap-1.5 bg-rose-50 border border-rose-200 px-3 py-1.5 rounded-xl text-xs">
                      <span className="font-bold text-rose-700">ยืนยันลบ?</span>
                      <button
                        type="button"
                        onClick={() => handleConfirmDelete(activeDetailProject.id)}
                        className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold cursor-pointer"
                      >
                        ลบเลย
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-slate-600 hover:bg-slate-100 font-semibold cursor-pointer"
                      >
                        ยกเลิก
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        soundEffects.playClick();
                        setConfirmDeleteId(activeDetailProject.id);
                      }}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl text-xs font-bold transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>ลบผลงาน</span>
                    </button>
                  )
                )}
              </div>

              <button
                type="button"
                onClick={() => setSelectedDetailProject(null)}
                className="px-4 py-2.5 text-slate-500 hover:text-slate-800 text-xs font-semibold cursor-pointer text-center"
              >
                ปิดหน้าต่าง
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 7. Teacher Rubric Grading Modal */}
      {isTeacherAdmin && onGradeProjectRubric && (
        <ShowcaseRubricModal
          project={activeRubricProject}
          teacherDisplayName={teacherDisplayName || currentStudentName || 'คุณครูผู้สอน'}
          onClose={() => setRubricProjectId(null)}
          onSave={(projectId, evaluation) => {
            onGradeProjectRubric(projectId, evaluation);
            setRubricProjectId(null);
          }}
        />
      )}
    </div>
  );
};
