import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Brain,
  Camera,
  CheckCircle2,
  Cpu,
  Database,
  Download,
  Eraser,
  Eye,
  FlipHorizontal,
  ImagePlus,
  Layers,
  Link2,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Sliders,
  Sparkles,
  Square,
  Timer,
  Trash2,
  Upload,
  Video,
  VideoOff,
  X,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { AudioNarratorButton } from './AudioNarratorButton.tsx';
import { soundEffects } from '../utils/soundEffects.ts';
import {
  buildFreshProjectClasses,
  evaluateDatasetHealth,
  type MlClassDef,
  type MlEpochMetric,
  type MlMissionId,
  type MlSampleItem,
  type MlTestGalleryItem,
} from '../utils/kidsMlEngine.ts';
import {
  deserializeTfjsModelFromJson,
  disposeTfjsModel,
  downloadTfjsModelJson,
  predictWithTfjsModel,
  serializeTfjsModelToJson,
  trainTfjsKidsClassifier,
  type TfjsArchitectureMode,
  type TfjsExtendedPrediction,
  type TfjsTrainedModel,
} from '../utils/tfjsKidsClassifier.ts';
import {
  buildMissionAssets,
  extractSampleFromCanvas,
  extractSampleFromImageFile,
  ML_MISSIONS,
} from '../data/kidsMlDatasets.ts';
import { buildKidsAILabDraft, type LabShowcaseDraft } from '../utils/labExportBridge.ts';
import {
  buildWebcamSampleName,
  captureVideoFrameToCanvas,
  type CameraFacingMode,
} from '../utils/webcamCapture.ts';
import {
  CAMERA_PHOTO_FILTERS,
  drawCameraFilterOverlay,
  type CameraFilterId,
} from '../utils/cameraPhotoFilters.ts';
import {
  clearKidsAiWorkspace,
  loadKidsAiWorkspace,
  saveKidsAiWorkspace,
} from '../utils/kidsAiIndexedDb.ts';
import {
  clearAiBridgeModel,
  computeConfusionMatrix,
  publishAiModelToBridge,
  type ConfusionMatrixResult,
} from '../utils/aiModelBridge.ts';

export interface KidsAIStudioProps {
  onAwardPoints?: (
    pts: number,
    options?: { uniqueKey?: string; reason?: string }
  ) => boolean | void;
  claimedActivities?: string[];
  onExportToShowcase?: (draft: LabShowcaseDraft) => void;
}

const BRUSH_COLORS = [
  { hex: '#dc2626', label: 'แดง' },
  { hex: '#ea580c', label: 'ส้ม' },
  { hex: '#facc15', label: 'เหลือง' },
  { hex: '#16a34a', label: 'เขียว' },
  { hex: '#0284c7', label: 'ฟ้า' },
  { hex: '#7c3aed', label: 'ม่วง' },
  { hex: '#78350f', label: 'น้ำตาล' },
  { hex: '#1e293b', label: 'เทาเข้ม' },
];

const EXTRA_CLASS_COLORS = ['#0284c7', '#7c3aed', '#0d9488', '#db2777', '#d97706'];

type StageTab = 'collect' | 'test';
type TestInputMode = 'gallery' | 'draw' | 'upload' | 'webcam';
type VisionInspectorMode = 'original' | 'tensor32' | 'conv';

interface ActiveInputDrawer {
  mode: 'draw' | 'webcam';
  classId: string;
}

export const KidsAIStudio: React.FC<KidsAIStudioProps> = ({
  onAwardPoints,
  claimedActivities = [],
  onExportToShowcase,
}) => {
  const [missionId, setMissionId] = useState<MlMissionId>('waste_sorting');
  const [stageTab, setStageTab] = useState<StageTab>('collect');
  const [testInputMode, setTestInputMode] = useState<TestInputMode>('gallery');

  // Mission dataset state
  const initialAssets = useMemo(() => buildMissionAssets('waste_sorting'), []);
  const [classes, setClasses] = useState<MlClassDef[]>(initialAssets.classes);
  const [samples, setSamples] = useState<MlSampleItem[]>(initialAssets.trainingSamples);
  const [testGallery, setTestGallery] = useState<MlTestGalleryItem[]>(initialAssets.testGallery);

  // TensorFlow.js Hyperparameters
  const [epochs, setEpochs] = useState<number>(20);
  const [learningRate, setLearningRate] = useState<number>(0.01);
  const [architecture, setArchitecture] = useState<TfjsArchitectureMode>('cnn');

  // Training & Model state
  const [isTraining, setIsTraining] = useState<boolean>(false);
  const [liveEpochMetrics, setLiveEpochMetrics] = useState<MlEpochMetric[]>([]);
  const [trainedModel, setTrainedModel] = useState<TfjsTrainedModel | null>(null);
  const [isModelStale, setIsModelStale] = useState<boolean>(false);
  const [showLayerInspector, setShowLayerInspector] = useState<boolean>(false);
  const [isImportingModel, setIsImportingModel] = useState<boolean>(false);
  const [confusionMatrix, setConfusionMatrix] = useState<ConfusionMatrixResult | null>(null);
  const [isPublishingBridge, setIsPublishingBridge] = useState<boolean>(false);
  const [workspaceRestoredNotice, setWorkspaceRestoredNotice] = useState<string | null>(null);

  const trainedModelRef = useRef<TfjsTrainedModel | null>(null);
  const activeTrainingModelRef = useRef<{ stopTraining: boolean } | null>(null);
  const modelUploadInputRef = useRef<HTMLInputElement | null>(null);
  const hasRestoredWorkspaceRef = useRef<boolean>(false);
  const autoSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Testing & Prediction state
  const [selectedTestItemId, setSelectedTestItemId] = useState<string>(
    initialAssets.testGallery[0]?.id || ''
  );
  const [customTestPreview, setCustomTestPreview] = useState<{
    name: string;
    dataUrl: string;
    features: number[];
    sourceLabel: string;
  } | null>(null);
  const [prediction, setPrediction] = useState<TfjsExtendedPrediction | null>(null);
  const [visionInspector, setVisionInspector] = useState<VisionInspectorMode>('original');
  const [verifiedTestIds, setVerifiedTestIds] = useState<Record<string, boolean>>({});
  const [liveWebcamAutoPredict, setLiveWebcamAutoPredict] = useState<boolean>(false);

  // XP feedback & claimed tracking
  const [localClaimedKeys, setLocalClaimedKeys] = useState<string[]>(claimedActivities);
  const [xpToast, setXpToast] = useState<{ title: string; points: number } | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [exportSuccessMsg, setExportSuccessMsg] = useState<string | null>(null);
  const [showClearAllModal, setShowClearAllModal] = useState<boolean>(false);
  const [resetClassesOnClear, setResetClassesOnClear] = useState<boolean>(false);

  // Draw & Webcam interactive drawer
  const [inputDrawer, setInputDrawer] = useState<ActiveInputDrawer | null>(null);
  const [brushColor, setBrushColor] = useState<string>(BRUSH_COLORS[3].hex);
  const [brushSize, setBrushSize] = useState<number>(12);
  const [isEraser, setIsEraser] = useState<boolean>(false);
  const [customSampleLabel, setCustomSampleLabel] = useState<string>('');
  const [isDrawingStroke, setIsDrawingStroke] = useState<boolean>(false);

  const drawCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const testDrawCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const lastPointerPosRef = useRef<{ x: number; y: number } | null>(null);
  const uploadInputRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const testUploadInputRef = useRef<HTMLInputElement | null>(null);

  // Webcam refs & real-time capture state
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const activeFacingRef = useRef<CameraFacingMode | null>(null);
  const burstIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const countdownIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const shutterTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inputDrawerRef = useRef<ActiveInputDrawer | null>(null);
  const webcamSampleCounterRef = useRef<Record<string, number>>({});
  const filterOverlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const filterTickRef = useRef<number>(0);

  const [webcamStatus, setWebcamStatus] = useState<'idle' | 'starting' | 'ready' | 'error'>('idle');
  const [webcamError, setWebcamError] = useState<string>('');
  const [isCameraEnabled, setIsCameraEnabled] = useState<boolean>(true);
  const [cameraFacingMode, setCameraFacingMode] = useState<CameraFacingMode>('user');
  const [mirrorWebcam, setMirrorWebcam] = useState<boolean>(true);
  const [activeCameraFilter, setActiveCameraFilter] = useState<CameraFilterId>('none');
  const [isBurstRecording, setIsBurstRecording] = useState<boolean>(false);
  const [burstCapturedCount, setBurstCapturedCount] = useState<number>(0);
  const [webcamCountdown, setWebcamCountdown] = useState<number | null>(null);
  const [shutterFlash, setShutterFlash] = useState<boolean>(false);

  const missionConfig = ML_MISSIONS[missionId];
  const datasetHealth = useMemo(
    () => evaluateDatasetHealth(samples, classes),
    [samples, classes]
  );

  const combinedClaimedSet = useMemo(
    () => new Set([...claimedActivities, ...localClaimedKeys]),
    [claimedActivities, localClaimedKeys]
  );

  useEffect(() => {
    inputDrawerRef.current = inputDrawer;
  }, [inputDrawer]);

  const clearWebcamTimers = useCallback(() => {
    if (burstIntervalRef.current) {
      clearInterval(burstIntervalRef.current);
      burstIntervalRef.current = null;
    }
    if (countdownIntervalRef.current) {
      clearInterval(countdownIntervalRef.current);
      countdownIntervalRef.current = null;
    }
    if (shutterTimeoutRef.current) {
      clearTimeout(shutterTimeoutRef.current);
      shutterTimeoutRef.current = null;
    }
    setIsBurstRecording(false);
    setBurstCapturedCount(0);
    setWebcamCountdown(null);
    setShutterFlash(false);
  }, []);

  const replaceTrainedModel = useCallback((nextModel: TfjsTrainedModel | null) => {
    if (trainedModelRef.current && trainedModelRef.current !== nextModel) {
      disposeTfjsModel(trainedModelRef.current);
    }
    trainedModelRef.current = nextModel;
    setTrainedModel(nextModel);
  }, []);

  useEffect(() => {
    return () => {
      if (autoSaveTimerRef.current) {
        clearTimeout(autoSaveTimerRef.current);
      }
      disposeTfjsModel(trainedModelRef.current);
      trainedModelRef.current = null;
    };
  }, []);

  // Auto-restore Kids AI Studio workspace & trained TF.js model from IndexedDB on mount
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const snapshot = await loadKidsAiWorkspace();
        if (cancelled) return;
        if (snapshot && snapshot.classes.length >= 2) {
          const validMission: MlMissionId =
            snapshot.missionId === 'waste_sorting' ||
            snapshot.missionId === 'fruits_veggies' ||
            snapshot.missionId === 'custom_lab'
              ? snapshot.missionId
              : 'waste_sorting';
          const missionAssets = buildMissionAssets(validMission);
          setMissionId(validMission);
          setClasses(snapshot.classes);
          setSamples(snapshot.samples);
          setTestGallery(missionAssets.testGallery);
          setSelectedTestItemId(missionAssets.testGallery[0]?.id || '');
          setArchitecture(snapshot.architecture === 'mlp' ? 'mlp' : 'cnn');
          setEpochs(Math.max(5, Math.min(45, snapshot.epochs || 20)));
          setLearningRate(snapshot.learningRate || 0.01);

          if (snapshot.modelBundleJson) {
            try {
              const { trainedModel: restored } = await deserializeTfjsModelFromJson(
                snapshot.modelBundleJson
              );
              if (!cancelled) {
                replaceTrainedModel(restored);
                setLiveEpochMetrics(restored.epochMetrics);
                setIsModelStale(false);
                const cm = await computeConfusionMatrix(restored);
                if (!cancelled) setConfusionMatrix(cm);
              } else {
                disposeTfjsModel(restored);
              }
            } catch {
              // Ignore corrupt cached model; samples & classes are still restored
            }
          }

          if (!cancelled) {
            setWorkspaceRestoredNotice(
              snapshot.modelBundleJson
                ? 'กู้คืนชุดข้อมูลและโมเดล AI ล่าสุดจากเครื่องอัตโนมัติแล้ว'
                : 'กู้คืนชุดภาพฝึกสอนล่าสุดจากเครื่องอัตโนมัติแล้ว'
            );
            setTimeout(() => setWorkspaceRestoredNotice(null), 5000);
          }
        }
      } finally {
        hasRestoredWorkspaceRef.current = true;
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [replaceTrainedModel]);

  // Debounced auto-save to IndexedDB whenever dataset or trained model updates
  useEffect(() => {
    if (!hasRestoredWorkspaceRef.current || isTraining) return;
    if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);

    autoSaveTimerRef.current = setTimeout(() => {
      void (async () => {
        try {
          let modelBundleJson: string | null = null;
          const activeModel = trainedModelRef.current;
          if (activeModel && !isModelStale) {
            modelBundleJson = await serializeTfjsModelToJson(activeModel, missionId);
          }
          await saveKidsAiWorkspace({
            missionId,
            classes,
            samples,
            architecture,
            epochs,
            learningRate,
            modelBundleJson,
            updatedAt: Date.now(),
          });
        } catch {
          // Ignore silent persistence failures
        }
      })();
    }, 650);

    return () => {
      if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
    };
  }, [
    missionId,
    classes,
    samples,
    trainedModel,
    isModelStale,
    architecture,
    epochs,
    learningRate,
    isTraining,
  ]);

  const stopWebcamStream = useCallback(() => {
    setLiveWebcamAutoPredict(false);
    clearWebcamTimers();
    activeFacingRef.current = null;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setWebcamStatus('idle');
  }, [clearWebcamTimers]);

  useEffect(() => {
    return () => {
      stopWebcamStream();
    };
  }, [stopWebcamStream]);

  // Helper to award XP safely via parent handler
  const triggerXpReward = useCallback(
    (pts: number, uniqueKey: string, reason: string) => {
      if (combinedClaimedSet.has(uniqueKey)) return;
      const result = onAwardPoints?.(pts, { uniqueKey, reason });
      if (result !== false) {
        setLocalClaimedKeys((prev) => (prev.includes(uniqueKey) ? prev : [...prev, uniqueKey]));
        setXpToast({ title: reason, points: pts });
        setTimeout(() => setXpToast(null), 4500);
      }
    },
    [combinedClaimedSet, onAwardPoints]
  );

  const handleSelectMission = (nextId: MlMissionId) => {
    if (isTraining) return;
    soundEffects.play('click');
    stopWebcamStream();
    webcamSampleCounterRef.current = {};
    setInputDrawer(null);
    setErrorBanner(null);
    setExportSuccessMsg(null);

    const nextAssets = buildMissionAssets(nextId);
    setMissionId(nextId);
    setClasses(nextAssets.classes);
    setSamples(nextAssets.trainingSamples);
    setTestGallery(nextAssets.testGallery);
    setSelectedTestItemId(nextAssets.testGallery[0]?.id || '');
    setCustomTestPreview(null);
    replaceTrainedModel(null);
    setLiveEpochMetrics([]);
    setIsModelStale(false);
    setPrediction(null);
    setConfusionMatrix(null);
    setVerifiedTestIds({});
    setStageTab('collect');
  };

  const handleResetMission = () => {
    if (isTraining) return;
    soundEffects.play('click');
    webcamSampleCounterRef.current = {};
    const resetAssets = buildMissionAssets(missionId);
    setClasses(resetAssets.classes);
    setSamples(resetAssets.trainingSamples);
    setTestGallery(resetAssets.testGallery);
    setSelectedTestItemId(resetAssets.testGallery[0]?.id || '');
    replaceTrainedModel(null);
    setLiveEpochMetrics([]);
    setIsModelStale(false);
    setPrediction(null);
    setConfusionMatrix(null);
    setVerifiedTestIds({});
    setErrorBanner(null);
    setExportSuccessMsg(null);
    void clearKidsAiWorkspace();
    void clearAiBridgeModel();
  };

  useEffect(() => {
    if (!showClearAllModal) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowClearAllModal(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showClearAllModal]);

  const handleConfirmClearAllTrainingData = () => {
    if (isTraining) return;
    soundEffects.play('click');
    stopWebcamStream();
    webcamSampleCounterRef.current = {};
    setInputDrawer(null);
    setCustomSampleLabel('');
    setSamples([]);

    if (resetClassesOnClear) {
      setClasses(buildFreshProjectClasses());
      setMissionId('custom_lab');
      setTestGallery([]);
      setSelectedTestItemId('');
    }

    replaceTrainedModel(null);
    setLiveEpochMetrics([]);
    setIsModelStale(false);
    setShowLayerInspector(false);
    setPrediction(null);
    setConfusionMatrix(null);
    setCustomTestPreview(null);
    setVerifiedTestIds({});
    setErrorBanner(null);
    setStageTab('collect');
    setShowClearAllModal(false);
    setResetClassesOnClear(false);

    void clearKidsAiWorkspace();
    void clearAiBridgeModel();

    setExportSuccessMsg(
      'ล้างข้อมูลฝึกสอน โมเดล กราฟ และหน่วยความจำ IndexedDB ทั้งหมดเรียบร้อยแล้ว พร้อมเริ่มต้นโปรเจกต์ใหม่ทันที'
    );
    setTimeout(() => setExportSuccessMsg(null), 5000);
  };

  const clearCanvasElement = useCallback((canvasEl: HTMLCanvasElement | null) => {
    if (!canvasEl) return;
    const ctx = canvasEl.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, canvasEl.width, canvasEl.height);
  }, []);

  useEffect(() => {
    if (inputDrawer?.mode === 'draw') {
      requestAnimationFrame(() => clearCanvasElement(drawCanvasRef.current));
    }
  }, [inputDrawer, clearCanvasElement]);

  useEffect(() => {
    if (stageTab === 'test' && testInputMode === 'draw') {
      requestAnimationFrame(() => clearCanvasElement(testDrawCanvasRef.current));
    }
  }, [stageTab, testInputMode, clearCanvasElement]);

  const getCanvasCoordinates = (
    canvasEl: HTMLCanvasElement,
    e: React.PointerEvent<HTMLCanvasElement>
  ) => {
    const rect = canvasEl.getBoundingClientRect();
    const scaleX = canvasEl.width / Math.max(1, rect.width);
    const scaleY = canvasEl.height / Math.max(1, rect.height);
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handlePointerDown = (
    canvasEl: HTMLCanvasElement | null,
    e: React.PointerEvent<HTMLCanvasElement>
  ) => {
    if (!canvasEl) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const pos = getCanvasCoordinates(canvasEl, e);
    lastPointerPosRef.current = pos;
    setIsDrawingStroke(true);

    const ctx = canvasEl.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = isEraser ? '#f8fafc' : brushColor;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, (isEraser ? brushSize * 1.4 : brushSize) / 2, 0, Math.PI * 2);
    ctx.fill();
  };

  const handlePointerMove = (
    canvasEl: HTMLCanvasElement | null,
    e: React.PointerEvent<HTMLCanvasElement>
  ) => {
    if (!isDrawingStroke || !canvasEl) return;
    const ctx = canvasEl.getContext('2d');
    if (!ctx) return;

    const pos = getCanvasCoordinates(canvasEl, e);
    const prev = lastPointerPosRef.current || pos;
    ctx.strokeStyle = isEraser ? '#f8fafc' : brushColor;
    ctx.lineWidth = isEraser ? brushSize * 1.4 : brushSize;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(prev.x, prev.y);
    ctx.lineTo(pos.x, pos.y);
    ctx.stroke();

    lastPointerPosRef.current = pos;
  };

  const handlePointerUp = () => {
    setIsDrawingStroke(false);
    lastPointerPosRef.current = null;
  };

  const startWebcam = useCallback(
    async (facing: CameraFacingMode) => {
      setWebcamError('');
      if (
        typeof navigator === 'undefined' ||
        !navigator.mediaDevices ||
        !navigator.mediaDevices.getUserMedia
      ) {
        setWebcamStatus('error');
        setWebcamError(
          'บราวเซอร์นี้ไม่รองรับการเปิดกล้องเว็บแคม กรุณาใช้วิธีวาดภาพหรืออัปโหลดรูปแทน'
        );
        return;
      }

      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }

      setWebcamStatus('starting');
      activeFacingRef.current = facing;
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: facing, width: { ideal: 480 }, height: { ideal: 480 } },
          audio: false,
        });
        if (activeFacingRef.current !== facing) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        setWebcamStatus('ready');
      } catch {
        setWebcamStatus('error');
        setWebcamError(
          'ไม่สามารถเข้าถึงกล้องได้ (ยังไม่ได้อนุญาตหรือไม่มีกล้อง) สามารถวาดภาพหรืออัปโหลดรูปภาพแทนได้ทันที'
        );
      }
    },
    []
  );

  const needsWebcam =
    isCameraEnabled &&
    (inputDrawer?.mode === 'webcam' || (stageTab === 'test' && testInputMode === 'webcam'));

  useEffect(() => {
    if (needsWebcam) {
      void startWebcam(cameraFacingMode);
    } else {
      stopWebcamStream();
    }
  }, [needsWebcam, cameraFacingMode, startWebcam, stopWebcamStream]);

  // Live overlay canvas renderer for educational camera photo filters
  useEffect(() => {
    const canvas = filterOverlayCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (!needsWebcam || activeCameraFilter === 'none') {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }

    const renderFrame = () => {
      filterTickRef.current = (filterTickRef.current + 1) % 10000;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      drawCameraFilterOverlay(
        ctx,
        canvas.width,
        canvas.height,
        activeCameraFilter,
        filterTickRef.current
      );
    };

    renderFrame();
    const timer = setInterval(renderFrame, 120);
    return () => clearInterval(timer);
  }, [needsWebcam, activeCameraFilter, webcamStatus, inputDrawer?.mode, stageTab, testInputMode]);

  const handleToggleCameraFeed = () => {
    soundEffects.play('click');
    setIsCameraEnabled((prev) => {
      const next = !prev;
      if (!next) {
        stopWebcamStream();
      }
      return next;
    });
  };

  const handleToggleCameraFacing = () => {
    soundEffects.play('click');
    clearWebcamTimers();
    setCameraFacingMode((prev) => {
      const next = prev === 'user' ? 'environment' : 'user';
      setMirrorWebcam(next === 'user');
      return next;
    });
  };

  // Add / Remove Classes dynamically (Teachable Studio control)
  const handleAddClass = () => {
    if (classes.length >= 5 || isTraining) return;
    soundEffects.play('click');
    const idx = classes.length;
    const letter = String.fromCharCode(65 + idx);
    const newId = `custom_cls_${Date.now()}`;
    setClasses((prev) => [
      ...prev,
      {
        id: newId,
        name: `หมวด ${letter}: กำหนดเอง`,
        shortName: `หมวด ${letter}`,
        accentHex: EXTRA_CLASS_COLORS[idx % EXTRA_CLASS_COLORS.length],
        badgeText: `คลาสที่ ${idx + 1}`,
        description: 'วาดภาพ อัปโหลด หรือถ่ายผ่านเว็บแคมเพื่อเพิ่มตัวอย่างให้หมวดนี้',
      },
    ]);
    if (trainedModelRef.current) setIsModelStale(true);
  };

  const handleRemoveClass = (classId: string) => {
    if (classes.length <= 2 || isTraining) return;
    soundEffects.play('click');
    setClasses((prev) => prev.filter((c) => c.id !== classId));
    setSamples((prev) => prev.filter((s) => s.classId !== classId));
    if (inputDrawer?.classId === classId) {
      setInputDrawer(null);
    }
    if (trainedModelRef.current) setIsModelStale(true);
  };

  const handleRenameClass = (classId: string, nextName: string) => {
    setClasses((prev) =>
      prev.map((c) =>
        c.id === classId
          ? { ...c, name: nextName, shortName: nextName.trim().slice(0, 14) || c.shortName }
          : c
      )
    );
    if (trainedModelRef.current) setIsModelStale(true);
  };

  const handleSaveDrawnTrainingSample = () => {
    if (!inputDrawer?.classId || !drawCanvasRef.current) return;
    const extracted = extractSampleFromCanvas(drawCanvasRef.current);
    const cls = classes.find((c) => c.id === inputDrawer.classId);
    const label = customSampleLabel.trim() || `ภาพวาด (${cls?.shortName || 'ตัวอย่าง'})`;

    const newItem: MlSampleItem = {
      id: `draw_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      classId: inputDrawer.classId,
      name: label,
      dataUrl: extracted.dataUrl,
      features: extracted.features,
      source: 'draw',
    };

    soundEffects.play('click');
    setSamples((prev) => [...prev, newItem]);
    if (trainedModelRef.current) setIsModelStale(true);
    setCustomSampleLabel('');
    setInputDrawer(null);
  };

  const captureWebcamTrainingSample = useCallback(
    (quietSound = false): boolean => {
      const drawer = inputDrawerRef.current;
      if (!drawer || drawer.mode !== 'webcam' || !videoRef.current) return false;
      const captureCanvas = captureVideoFrameToCanvas(videoRef.current, {
        size: 240,
        mirror: mirrorWebcam,
        filterId: activeCameraFilter,
        filterTick: filterTickRef.current,
      });
      if (!captureCanvas) return false;

      const extracted = extractSampleFromCanvas(captureCanvas);
      const cls = classes.find((c) => c.id === drawer.classId);
      const nextSeq = (webcamSampleCounterRef.current[drawer.classId] || 0) + 1;
      webcamSampleCounterRef.current[drawer.classId] = nextSeq;

      const newItem: MlSampleItem = {
        id: `cam_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        classId: drawer.classId,
        name: buildWebcamSampleName(customSampleLabel, cls?.shortName || '', nextSeq),
        dataUrl: extracted.dataUrl,
        features: extracted.features,
        source: 'webcam',
      };

      if (!quietSound) {
        soundEffects.play('click');
      }
      setSamples((prev) => [...prev, newItem]);
      if (trainedModelRef.current) setIsModelStale(true);

      setShutterFlash(true);
      if (shutterTimeoutRef.current) clearTimeout(shutterTimeoutRef.current);
      shutterTimeoutRef.current = setTimeout(() => setShutterFlash(false), 140);
      return true;
    },
    [activeCameraFilter, classes, customSampleLabel, mirrorWebcam]
  );

  const stopBurstCapture = useCallback(() => {
    if (burstIntervalRef.current) {
      clearInterval(burstIntervalRef.current);
      burstIntervalRef.current = null;
    }
    setIsBurstRecording(false);
  }, []);

  const startBurstCapture = useCallback(
    (maxFrames = 20) => {
      if (webcamStatus !== 'ready' || !inputDrawerRef.current) return;
      if (burstIntervalRef.current) {
        clearInterval(burstIntervalRef.current);
      }
      setIsBurstRecording(true);
      setBurstCapturedCount(0);

      let captured = 0;
      if (captureWebcamTrainingSample(false)) {
        captured = 1;
        setBurstCapturedCount(1);
      }

      burstIntervalRef.current = setInterval(() => {
        if (captured >= maxFrames || !inputDrawerRef.current) {
          stopBurstCapture();
          return;
        }
        const ok = captureWebcamTrainingSample(true);
        if (ok) {
          captured += 1;
          setBurstCapturedCount(captured);
        }
      }, 240);
    },
    [captureWebcamTrainingSample, stopBurstCapture, webcamStatus]
  );

  const handleStartCountdownSnap = () => {
    if (webcamStatus !== 'ready' || webcamCountdown !== null || isBurstRecording) return;
    soundEffects.play('click');
    let remaining = 3;
    setWebcamCountdown(remaining);
    if (countdownIntervalRef.current) {
      clearInterval(countdownIntervalRef.current);
    }
    countdownIntervalRef.current = setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        if (countdownIntervalRef.current) {
          clearInterval(countdownIntervalRef.current);
          countdownIntervalRef.current = null;
        }
        setWebcamCountdown(null);
        captureWebcamTrainingSample(false);
      } else {
        setWebcamCountdown(remaining);
      }
    }, 800);
  };

  const handleClearClassWebcamSamples = (classId: string) => {
    soundEffects.play('click');
    setSamples((prev) => prev.filter((s) => !(s.classId === classId && s.source === 'webcam')));
    webcamSampleCounterRef.current[classId] = 0;
    if (trainedModelRef.current) setIsModelStale(true);
  };

  const handleClearPresetSamples = () => {
    soundEffects.play('click');
    setSamples((prev) => prev.filter((s) => s.source !== 'preset'));
    if (trainedModelRef.current) setIsModelStale(true);
  };

  const handleUploadTrainingFile = async (classId: string, file: File | undefined) => {
    if (!file) return;
    setErrorBanner(null);
    try {
      const extracted = await extractSampleFromImageFile(file);
      const shortFileName = file.name.replace(/\.[^/.]+$/, '').slice(0, 24) || 'ภาพอัปโหลด';
      const newItem: MlSampleItem = {
        id: `up_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        classId,
        name: shortFileName,
        dataUrl: extracted.dataUrl,
        features: extracted.features,
        source: 'upload',
      };
      soundEffects.play('click');
      setSamples((prev) => [...prev, newItem]);
      if (trainedModelRef.current) setIsModelStale(true);
    } catch {
      setErrorBanner('ไม่สามารถอ่านไฟล์รูปภาพนี้ได้ กรุณาลองเลือกไฟล์ PNG หรือ JPG');
    }
  };

  const handleRemoveSample = (sampleId: string) => {
    soundEffects.play('click');
    setSamples((prev) => prev.filter((s) => s.id !== sampleId));
    if (trainedModelRef.current) setIsModelStale(true);
  };

  // Real TensorFlow.js Browser Training Loop (`model.fit` with live epoch metrics)
  const handleTrainModel = async () => {
    if (!datasetHealth.isReady || isTraining) return;
    soundEffects.play('click');
    setErrorBanner(null);
    setExportSuccessMsg(null);
    setPrediction(null);
    setLiveEpochMetrics([]);
    setIsTraining(true);
    setIsModelStale(false);

    try {
      const trained = await trainTfjsKidsClassifier({
        classes,
        samples,
        epochs,
        learningRate,
        architecture,
        onEpochMetric: (metric) => {
          setLiveEpochMetrics((prev) => [...prev, metric]);
        },
        onModelCreated: (rawModel) => {
          activeTrainingModelRef.current = rawModel;
        },
      });

      activeTrainingModelRef.current = null;
      replaceTrainedModel(trained);
      setIsTraining(false);

      // Compute Confusion Matrix & auto-publish to AI -> Coding Bridge
      try {
        const cm = await computeConfusionMatrix(trained);
        setConfusionMatrix(cm);
        const bundleJson = await serializeTfjsModelToJson(trained, missionId);
        await publishAiModelToBridge({
          missionId,
          missionTitle: missionConfig.title,
          modelBundleJson: bundleJson,
          classes: trained.classes,
          trainingAccuracy: trained.trainingAccuracy,
          architecture: trained.architecture,
        });
      } catch {
        // Non-blocking evaluation/bridge publish
      }

      confetti({
        particleCount: 65,
        spread: 60,
        origin: { y: 0.65 },
      });

      triggerXpReward(
        missionConfig.xpReward,
        missionConfig.xpUniqueKey,
        missionConfig.xpReason
      );

      const webcamSamplesCount = samples.filter((s) => s.source === 'webcam').length;
      const hasStudentCustomSample = samples.some((s) => s.source !== 'preset');
      if (hasStudentCustomSample) {
        setTimeout(() => {
          triggerXpReward(
            25,
            'kids_ai_lab_custom_data_trainer',
            'ฝึกสอนโมเดล TensorFlow.js ด้วยภาพที่วาด อัปโหลด หรือถ่ายจากกล้องสำเร็จ'
          );
        }, 1400);
      }
      if (webcamSamplesCount >= 2) {
        setTimeout(() => {
          triggerXpReward(
            25,
            'kids_ai_lab_webcam_trainer',
            'ถ่ายภาพจากกล้องเว็บแคมแบบเรียลไทม์สอน AI สำเร็จ'
          );
        }, 2600);
      }
    } catch (err) {
      activeTrainingModelRef.current = null;
      setIsTraining(false);
      setErrorBanner(
        err instanceof Error
          ? `ไม่สามารถฝึกสอนโมเดล TensorFlow.js ได้: ${err.message}`
          : 'เกิดข้อผิดพลาดระหว่างฝึกสอนโมเดล กรุณาลองใหม่อีกครั้ง'
      );
    }
  };

  const handleStopTrainingEarly = () => {
    if (activeTrainingModelRef.current) {
      soundEffects.play('click');
      activeTrainingModelRef.current.stopTraining = true;
    }
  };

  // Run real TensorFlow.js prediction
  const runPrediction = useCallback(
    async (
      query: {
        features: number[];
        dataUrl?: string;
        canvasOrVideo?: HTMLCanvasElement | HTMLVideoElement;
      },
      galleryItem?: MlTestGalleryItem,
      customMeta?: { name: string; dataUrl: string; sourceLabel: string },
      silentSound = false
    ) => {
      const model = trainedModelRef.current;
      if (!model) return;

      const result = await predictWithTfjsModel(model, {
        features: query.features,
        dataUrl: query.dataUrl,
        canvasOrVideo: query.canvasOrVideo,
        includeActivations: model.architecture === 'cnn',
      });
      setPrediction(result);

      if (customMeta) {
        setCustomTestPreview({
          ...customMeta,
          features: query.features,
        });
      }

      if (galleryItem) {
        const isRight = result.predictedClassId === galleryItem.expectedClassId;
        if (!silentSound) {
          soundEffects.play(isRight ? 'correct' : 'click');
        }
        setVerifiedTestIds((prev) => {
          const next = { ...prev, [galleryItem.id]: isRight };
          const correctCount = Object.values(next).filter(Boolean).length;
          if (correctCount >= 3) {
            triggerXpReward(
              25,
              'kids_ai_lab_test_master',
              'ทดสอบโมเดล TensorFlow.js จำแนกภาพใหม่ถูกต้องอย่างน้อย 3 ภาพ'
            );
          }
          return next;
        });
      } else if (!silentSound) {
        soundEffects.play('correct');
      }
    },
    [triggerXpReward]
  );

  const handlePredictDrawnTest = () => {
    if (!testDrawCanvasRef.current || !trainedModel) return;
    const extracted = extractSampleFromCanvas(testDrawCanvasRef.current);
    runPrediction(
      {
        features: extracted.features,
        dataUrl: extracted.dataUrl,
        canvasOrVideo: testDrawCanvasRef.current,
      },
      undefined,
      {
        name: 'ภาพที่วาดทดสอบเอง',
        dataUrl: extracted.dataUrl,
        sourceLabel: 'ภาพวาดจากกระดาน Canvas',
      }
    );
  };

  const handlePredictUploadedTest = async (file: File | undefined) => {
    if (!file || !trainedModel) return;
    setErrorBanner(null);
    try {
      const extracted = await extractSampleFromImageFile(file);
      await runPrediction(
        {
          features: extracted.features,
          dataUrl: extracted.dataUrl,
        },
        undefined,
        {
          name: file.name.slice(0, 32),
          dataUrl: extracted.dataUrl,
          sourceLabel: 'ไฟล์ภาพจากอุปกรณ์',
        }
      );
    } catch {
      setErrorBanner('ไม่สามารถเปิดไฟล์ภาพทดสอบได้ กรุณาลองไฟล์ภาพ PNG หรือ JPG');
    }
  };

  const handlePredictWebcamTest = useCallback(
    async (silent = false) => {
      if (!videoRef.current || webcamStatus !== 'ready' || !trainedModelRef.current) return;
      const captureCanvas = captureVideoFrameToCanvas(videoRef.current, {
        size: 240,
        mirror: mirrorWebcam,
        filterId: activeCameraFilter,
        filterTick: filterTickRef.current,
      });
      if (!captureCanvas) return;

      const extracted = extractSampleFromCanvas(captureCanvas);
      await runPrediction(
        {
          features: extracted.features,
          dataUrl: extracted.dataUrl,
          canvasOrVideo: captureCanvas,
        },
        undefined,
        {
          name: 'ภาพถ่ายจากกล้องเว็บแคม',
          dataUrl: extracted.dataUrl,
          sourceLabel: liveWebcamAutoPredict ? 'สแกนสดต่อเนื่องผ่าน TensorFlow.js' : 'กล้องเว็บแคมสด',
        },
        silent
      );
    },
    [webcamStatus, liveWebcamAutoPredict, mirrorWebcam, activeCameraFilter, runPrediction]
  );

  // Continuous live webcam prediction loop
  useEffect(() => {
    if (
      !liveWebcamAutoPredict ||
      stageTab !== 'test' ||
      testInputMode !== 'webcam' ||
      webcamStatus !== 'ready' ||
      !trainedModel
    ) {
      return;
    }
    let cancelled = false;
    const timer = setInterval(() => {
      if (!cancelled) {
        void handlePredictWebcamTest(true);
      }
    }, 400);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [liveWebcamAutoPredict, stageTab, testInputMode, webcamStatus, trainedModel, handlePredictWebcamTest]);

  const handleDownloadModel = async () => {
    if (!trainedModel) return;
    soundEffects.play('click');
    const ok = await downloadTfjsModelJson(trainedModel, missionId);
    if (ok) {
      setExportSuccessMsg(
        'ดาวน์โหลดไฟล์โมเดล TensorFlow.js (.json) สำเร็จแล้ว สามารถนำไปอัปโหลดใช้งานใหม่ได้ทุกเมื่อ'
      );
      setTimeout(() => setExportSuccessMsg(null), 4500);
    } else {
      setErrorBanner('ไม่สามารถดาวน์โหลดไฟล์โมเดล (.json) ได้ในหน้าต่างนี้');
    }
  };

  const handleUploadModelJson = async (file: File | undefined) => {
    if (!file || isTraining || isImportingModel) return;
    setErrorBanner(null);
    setExportSuccessMsg(null);
    setIsImportingModel(true);

    try {
      const rawText = await file.text();
      const { trainedModel: loadedModel, missionId: loadedMissionId } =
        await deserializeTfjsModelFromJson(rawText);

      stopWebcamStream();
      setInputDrawer(null);

      if (loadedMissionId && ML_MISSIONS[loadedMissionId]) {
        setMissionId(loadedMissionId);
        const missionAssets = buildMissionAssets(loadedMissionId);
        setTestGallery(missionAssets.testGallery);
        setSelectedTestItemId(missionAssets.testGallery[0]?.id || '');
      }

      setClasses(loadedModel.classes);
      if (loadedModel.samples.length > 0) {
        setSamples(loadedModel.samples);
      }
      setArchitecture(loadedModel.architecture);
      setEpochs(loadedModel.epochs);
      setLearningRate(loadedModel.learningRate);
      setLiveEpochMetrics(loadedModel.epochMetrics);
      replaceTrainedModel(loadedModel);
      setIsModelStale(false);
      setPrediction(null);
      setVerifiedTestIds({});
      setCustomTestPreview(null);
      setStageTab('test');

      try {
        const cm = await computeConfusionMatrix(loadedModel);
        setConfusionMatrix(cm);
      } catch {
        setConfusionMatrix(null);
      }

      soundEffects.play('correct');
      setExportSuccessMsg(
        `นำเข้าโมเดล "${file.name.slice(0, 32)}" สำเร็จ (${
          loadedModel.architecture === 'cnn' ? 'Conv2D CNN' : 'Dense Net'
        } · ${loadedModel.classes.length} หมวดหมู่)`
      );
      setTimeout(() => setExportSuccessMsg(null), 5000);
    } catch (err) {
      setErrorBanner(
        err instanceof Error
          ? err.message
          : 'ไม่สามารถอ่านไฟล์โมเดล .json ได้ กรุณาตรวจสอบไฟล์ที่เลือก'
      );
    } finally {
      setIsImportingModel(false);
    }
  };

  const handlePublishToCodingBridge = async () => {
    if (!trainedModel || isPublishingBridge) return;
    soundEffects.play('click');
    setIsPublishingBridge(true);
    try {
      const bundleJson = await serializeTfjsModelToJson(trainedModel, missionId);
      await publishAiModelToBridge({
        missionId,
        missionTitle: missionConfig.title,
        modelBundleJson: bundleJson,
        classes: trainedModel.classes,
        trainingAccuracy: trainedModel.trainingAccuracy,
        architecture: trainedModel.architecture,
      });
      setExportSuccessMsg(
        'ส่งโมเดล AI เชื่อมเข้า Coding Bridge เรียบร้อยแล้ว! เปิดใช้ใน Scratch Studio และ Micro:bit Simulator ได้ทันที'
      );
      setTimeout(() => setExportSuccessMsg(null), 5000);
    } catch {
      setErrorBanner('ไม่สามารถส่งโมเดลเข้า Coding Bridge ได้ในขณะนี้');
    } finally {
      setIsPublishingBridge(false);
    }
  };

  const displayedMetrics: MlEpochMetric[] = useMemo(() => {
    if (isTraining) return liveEpochMetrics;
    if (trainedModel) return trainedModel.epochMetrics;
    return liveEpochMetrics;
  }, [isTraining, liveEpochMetrics, trainedModel]);

  const activeTestGalleryItem = useMemo(
    () => testGallery.find((item) => item.id === selectedTestItemId) || testGallery[0],
    [testGallery, selectedTestItemId]
  );

  const activeInspectedSample = useMemo(() => {
    if (testInputMode === 'gallery' && activeTestGalleryItem) {
      return {
        name: activeTestGalleryItem.name,
        dataUrl: activeTestGalleryItem.dataUrl,
        features: activeTestGalleryItem.features,
        hint: activeTestGalleryItem.hint,
        expectedClassId: activeTestGalleryItem.expectedClassId,
      };
    }
    if (customTestPreview) {
      return {
        name: customTestPreview.name,
        dataUrl: customTestPreview.dataUrl,
        features: customTestPreview.features,
        hint: customTestPreview.sourceLabel,
        expectedClassId: undefined,
      };
    }
    return null;
  }, [testInputMode, activeTestGalleryItem, customTestPreview]);

  const xpMissionsList = useMemo(
    () => [
      {
        key: 'kids_ai_lab_train_waste',
        title: 'ฝึกโมเดล TensorFlow.js คัดแยกขยะสำเร็จ',
        xp: 20,
      },
      {
        key: 'kids_ai_lab_train_produce',
        title: 'ฝึกโมเดล TensorFlow.js จำแนกผักและผลไม้สำเร็จ',
        xp: 20,
      },
      {
        key: 'kids_ai_lab_custom_data_trainer',
        title: 'สอน AI ด้วยภาพวาด อัปโหลด หรือเว็บแคม',
        xp: 25,
      },
      {
        key: 'kids_ai_lab_webcam_trainer',
        title: 'ถ่ายภาพจากกล้องแบบเรียลไทม์สอน AI (≥ 2 ภาพ)',
        xp: 25,
      },
      {
        key: 'kids_ai_lab_test_master',
        title: 'ทดสอบโมเดลจำแนกภาพใหม่ถูกต้อง ≥ 3 ภาพ',
        xp: 25,
      },
    ],
    []
  );

  const earnedXpInLab = xpMissionsList.reduce(
    (sum, m) => (combinedClaimedSet.has(m.key) ? sum + m.xp : sum),
    0
  );
  const totalLabXp = xpMissionsList.reduce((sum, m) => sum + m.xp, 0);

  return (
    <div className="space-y-6">
      {/* Auto-Saved IndexedDB Restore Banner */}
      {workspaceRestoredNotice && (
        <div
          role="status"
          className="p-3.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-800 flex items-center justify-between gap-3 text-xs text-indigo-900 dark:text-indigo-100"
        >
          <div className="flex items-center gap-2">
            <Database className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
            <span className="font-semibold">{workspaceRestoredNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => setWorkspaceRestoredNotice(null)}
            className="text-indigo-600 dark:text-indigo-300 hover:underline font-semibold shrink-0 cursor-pointer"
          >
            รับทราบ
          </button>
        </div>
      )}

      {/* XP Award Toast Banner */}
      {xpToast && (
        <div
          role="status"
          className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-700 flex items-center justify-between gap-3 shadow-sm"
        >
          <div className="flex items-center gap-3">
            <Award className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <div>
              <div className="text-sm font-semibold text-emerald-900 dark:text-emerald-100">
                ได้รับ +{xpToast.points} XP สำเร็จ
              </div>
              <div className="text-xs text-emerald-700 dark:text-emerald-300">{xpToast.title}</div>
            </div>
          </div>
          <span className="font-mono text-sm font-bold text-emerald-700 dark:text-emerald-300 tabular-nums shrink-0">
            +{xpToast.points} XP
          </span>
        </div>
      )}

      {/* Lab Header & Mission Selector */}
      <section className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div className="space-y-2 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span className="font-semibold text-indigo-600 dark:text-indigo-400">
                Kids AI Studio
              </span>
              <span aria-hidden="true">·</span>
              <span>ฝึกสอนโครงข่ายประสาทเทียมด้วย TensorFlow.js ในบราวเซอร์</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                XP ห้องแล็บ {earnedXpInLab}/{totalLabXp}
              </span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100 text-balance">
              {missionConfig.title}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {missionConfig.subtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              role="switch"
              aria-checked={isCameraEnabled}
              onClick={handleToggleCameraFeed}
              title={
                isCameraEnabled
                  ? 'คลิกเพื่อปิดการเชื่อมต่อกล้องเพื่อความเป็นส่วนตัว'
                  : 'คลิกเพื่อเปิดกล้องสำหรับการถ่ายภาพฝึกสอนและทดสอบ'
              }
              className={`inline-flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                isCameraEnabled
                  ? 'border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-100 hover:bg-emerald-100 dark:hover:bg-emerald-900/50'
                  : 'border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {isCameraEnabled ? (
                <Video className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              ) : (
                <VideoOff className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
              )}
              <span>{isCameraEnabled ? 'กล้อง: เปิด' : 'กล้อง: ปิด (ส่วนตัว)'}</span>
              <span
                aria-hidden="true"
                className={`relative inline-flex h-4 w-7 shrink-0 items-center rounded-full transition-colors ${
                  isCameraEnabled ? 'bg-emerald-600' : 'bg-slate-400 dark:bg-slate-600'
                }`}
              >
                <span
                  className={`inline-block h-3 w-3 transform rounded-full bg-white transition-transform ${
                    isCameraEnabled ? 'translate-x-3.5' : 'translate-x-0.5'
                  }`}
                />
              </span>
            </button>
            <AudioNarratorButton
              textToRead="ยินดีต้อนรับสู่ Kids AI Studio ห้องฝึกสอนโมเดล Machine Learning จริงด้วย TensorFlow.js ในบราวเซอร์ เตรียมภาพตัวอย่าง ปรับจำนวนรอบ Epochs แล้วกดฝึกสอนเพื่อดูกราฟเรียนรู้และทดสอบจำแนกภาพ"
              label="ฟังคำแนะนำ AI Studio"
            />
            <button
              type="button"
              disabled={isTraining}
              onClick={handleResetMission}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>รีเซ็ตชุดข้อมูล</span>
            </button>
            <button
              type="button"
              disabled={
                isTraining ||
                (samples.length === 0 && !trainedModel && liveEpochMetrics.length === 0)
              }
              onClick={() => {
                soundEffects.play('click');
                setShowClearAllModal(true);
              }}
              title="Clear All Training Data — ล้างภาพฝึกสอน โมเดล และผลทดสอบทั้งหมดเพื่อเริ่มโปรเจกต์ใหม่"
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold border border-rose-200 dark:border-rose-800/80 bg-rose-50/70 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-900/50 disabled:opacity-45 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>ล้างข้อมูลทั้งหมด (Clear All)</span>
            </button>
          </div>
        </div>

        {/* Mission Selector Segmented Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 p-1.5 bg-slate-100 dark:bg-slate-800/80 rounded-xl border border-slate-200 dark:border-slate-700">
          {(Object.keys(ML_MISSIONS) as MlMissionId[]).map((id, idx) => {
            const m = ML_MISSIONS[id];
            const isActive = missionId === id;
            const isCompleted = combinedClaimedSet.has(m.xpUniqueKey);
            return (
              <button
                key={id}
                type="button"
                disabled={isTraining}
                onClick={() => handleSelectMission(id)}
                className={`flex-1 min-w-[190px] px-4 py-2.5 rounded-lg text-xs sm:text-sm font-semibold transition-all cursor-pointer disabled:opacity-60 flex items-center justify-center gap-2 whitespace-nowrap ${
                  isActive
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs border border-slate-200 dark:border-slate-700'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <span className="font-mono text-xs tabular-nums">0{idx + 1}.</span>
                <span>{m.shortTitle}</span>
                {isCompleted && (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                )}
              </button>
            );
          })}
        </div>
      </section>

      {errorBanner && (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-xs sm:text-sm text-rose-800 dark:text-rose-200 flex items-center justify-between gap-2"
        >
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{errorBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorBanner(null)}
            className="p-1 rounded-lg hover:bg-rose-100 dark:hover:bg-rose-900 cursor-pointer"
            aria-label="ปิดข้อความแจ้งเตือน"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {exportSuccessMsg && (
        <div
          role="status"
          className="p-3.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-800 text-xs sm:text-sm text-indigo-800 dark:text-indigo-200 flex items-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
          <span>{exportSuccessMsg}</span>
        </div>
      )}

      {/* Main Two-Zone Interactive Sandbox */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* LEFT ZONE (Interactive Stage: Collect Samples & Test Predictions) */}
        <div className="xl:col-span-7 space-y-5">
          {/* Stage Mode Switcher */}
          <div className="flex items-center justify-between gap-3 p-1.5 bg-slate-100 dark:bg-slate-800/80 rounded-xl border border-slate-200 dark:border-slate-700">
            <button
              type="button"
              onClick={() => {
                soundEffects.play('click');
                setStageTab('collect');
              }}
              className={`flex-1 py-2.5 px-4 rounded-lg text-xs sm:text-sm font-semibold transition-all cursor-pointer flex items-center justify-center gap-2 whitespace-nowrap ${
                stageTab === 'collect'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Layers className="w-4 h-4 shrink-0" />
              <span>1. ชุดภาพฝึกสอน ({samples.length} ภาพ)</span>
            </button>
            <button
              type="button"
              onClick={() => {
                soundEffects.play('click');
                setInputDrawer(null);
                setStageTab('test');
              }}
              className={`flex-1 py-2.5 px-4 rounded-lg text-xs sm:text-sm font-semibold transition-all cursor-pointer flex items-center justify-center gap-2 whitespace-nowrap ${
                stageTab === 'test'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Eye className="w-4 h-4 shrink-0" />
              <span>2. ทดสอบโมเดล TensorFlow.js</span>
            </button>
          </div>

          {/* STAGE VIEW 1: TRAINING DATA COLLECTOR */}
          {stageTab === 'collect' && (
            <div className="space-y-4">
              {/* Quick Real-Time Camera Studio Launcher Bar */}
              {inputDrawer?.mode !== 'webcam' && (
                <div className="p-4 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div
                      className={`p-2.5 rounded-xl text-white shrink-0 ${
                        isCameraEnabled ? 'bg-indigo-600' : 'bg-slate-500'
                      }`}
                    >
                      {isCameraEnabled ? (
                        <Camera className="w-4 h-4" />
                      ) : (
                        <VideoOff className="w-4 h-4" />
                      )}
                    </div>
                    <div className="space-y-0.5">
                      <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100">
                        สอน AI ด้วยกล้องสดแบบเรียลไทม์ (Teachable Webcam)
                      </h3>
                      <p className="text-[11px] sm:text-xs text-slate-600 dark:text-slate-300">
                        {isCameraEnabled
                          ? 'เปิดกล้องแล้วกดถ่ายทีละภาพ กดค้างถ่ายรัว หรือตั้งเวลา 3 วินาที สลับหมวดได้ทันที'
                          : 'กล้องถูกปิดเพื่อความเป็นส่วนตัว สามารถกดปุ่มสวิตช์เปิดกล้องได้ทุกเมื่อ'}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={isCameraEnabled}
                      onClick={handleToggleCameraFeed}
                      className={`px-3 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap ${
                        isCameraEnabled
                          ? 'border-emerald-300 dark:border-emerald-700 bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-300'
                          : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <span>{isCameraEnabled ? 'กล้องเปิด' : 'กล้องปิด'}</span>
                      <span
                        aria-hidden="true"
                        className={`relative inline-flex h-4 w-7 shrink-0 items-center rounded-full transition-colors ${
                          isCameraEnabled ? 'bg-emerald-600' : 'bg-slate-400 dark:bg-slate-600'
                        }`}
                      >
                        <span
                          className={`inline-block h-3 w-3 transform rounded-full bg-white transition-transform ${
                            isCameraEnabled ? 'translate-x-3.5' : 'translate-x-0.5'
                          }`}
                        />
                      </span>
                    </button>
                    <button
                      type="button"
                      disabled={isTraining}
                      onClick={() => {
                        soundEffects.play('click');
                        setInputDrawer({ mode: 'webcam', classId: classes[0]?.id || '' });
                      }}
                      className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                    >
                      <Camera className="w-4 h-4" />
                      <span>เปิดหน้าต่างกล้องถ่ายภาพ</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Inline Draw or Real-Time Webcam Studio Drawer */}
              {inputDrawer && (
                <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-indigo-300 dark:border-indigo-700 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
                        {inputDrawer.mode === 'draw'
                          ? 'วาดภาพตัวอย่างเพื่อสอน TensorFlow.js'
                          : 'กล้องถ่ายภาพสอน AI แบบเรียลไทม์ (Real-Time Webcam Studio)'}
                      </h3>
                      <p className="text-xs text-slate-600 dark:text-slate-300">
                        กำลังเพิ่มเข้าหมวด:{' '}
                        <strong className="text-indigo-600 dark:text-indigo-400">
                          {classes.find((c) => c.id === inputDrawer.classId)?.name}
                        </strong>
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {inputDrawer.mode === 'webcam' && (
                        <>
                          <button
                            type="button"
                            onClick={handleToggleCameraFeed}
                            aria-pressed={isCameraEnabled}
                            className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                              isCameraEnabled
                                ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700'
                                : 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border-rose-300 dark:border-rose-700'
                            }`}
                          >
                            {isCameraEnabled ? (
                              <Video className="w-3.5 h-3.5" />
                            ) : (
                              <VideoOff className="w-3.5 h-3.5" />
                            )}
                            <span>{isCameraEnabled ? 'ปิดกล้อง' : 'เปิดกล้อง'}</span>
                          </button>
                          <button
                            type="button"
                            disabled={!isCameraEnabled}
                            onClick={handleToggleCameraFacing}
                            title="สลับกล้องหน้า / หลัง"
                            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                            <span>{cameraFacingMode === 'user' ? 'กล้องหน้า' : 'กล้องหลัง'}</span>
                          </button>
                          <button
                            type="button"
                            disabled={!isCameraEnabled}
                            aria-pressed={mirrorWebcam}
                            onClick={() => {
                              soundEffects.play('click');
                              setMirrorWebcam((prev) => !prev);
                            }}
                            title="สลับ Mirror Preview กลับภาพซ้าย-ขวาเหมือนส่องกระจก"
                            className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold disabled:opacity-50 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                              mirrorWebcam
                                ? 'bg-indigo-600 text-white border-indigo-600'
                                : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                            }`}
                          >
                            <FlipHorizontal className="w-3.5 h-3.5" />
                            <span>Mirror Preview: {mirrorWebcam ? 'เปิด' : 'ปิด'}</span>
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          stopWebcamStream();
                          setInputDrawer(null);
                        }}
                        className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 cursor-pointer"
                        aria-label="ปิดหน้าต่างเพิ่มภาพ"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {inputDrawer.mode === 'draw' ? (
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-start">
                      <div className="sm:col-span-6 flex flex-col items-center gap-2">
                        <canvas
                          ref={drawCanvasRef}
                          width={240}
                          height={240}
                          onPointerDown={(e) => handlePointerDown(drawCanvasRef.current, e)}
                          onPointerMove={(e) => handlePointerMove(drawCanvasRef.current, e)}
                          onPointerUp={handlePointerUp}
                          onPointerCancel={handlePointerUp}
                          className="w-60 h-60 rounded-xl border-2 border-slate-300 dark:border-slate-600 bg-slate-50 touch-none cursor-crosshair shadow-xs"
                        />
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">
                          ลากเมาส์หรือนิ้วเพื่อวาดภาพตัวอย่างให้ชัดเจนตรงกลาง
                        </span>
                      </div>

                      <div className="sm:col-span-6 space-y-3">
                        <div className="space-y-1.5">
                          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                            ชื่อภาพตัวอย่าง (ไม่บังคับ)
                          </label>
                          <input
                            type="text"
                            value={customSampleLabel}
                            onChange={(e) => setCustomSampleLabel(e.target.value)}
                            placeholder="เช่น ขวดน้ำสีฟ้า, มะม่วงสุก..."
                            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <span className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                            เลือกสีพู่กัน
                          </span>
                          <div className="flex flex-wrap gap-1.5">
                            {BRUSH_COLORS.map((c) => (
                              <button
                                key={c.hex}
                                type="button"
                                onClick={() => {
                                  setBrushColor(c.hex);
                                  setIsEraser(false);
                                }}
                                title={c.label}
                                aria-label={`สี${c.label}`}
                                className={`w-7 h-7 rounded-lg border-2 cursor-pointer transition-transform ${
                                  !isEraser && brushColor === c.hex
                                    ? 'border-slate-900 dark:border-white scale-110'
                                    : 'border-white dark:border-slate-700'
                                }`}
                                style={{ backgroundColor: c.hex }}
                              />
                            ))}
                            <button
                              type="button"
                              onClick={() => setIsEraser((prev) => !prev)}
                              className={`px-2.5 h-7 rounded-lg border text-xs font-semibold flex items-center gap-1 cursor-pointer ${
                                isEraser
                                  ? 'bg-slate-900 text-white border-slate-900'
                                  : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-600'
                              }`}
                            >
                              <Eraser className="w-3.5 h-3.5" />
                              <span>ยางลบ</span>
                            </button>
                          </div>
                        </div>

                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
                            <span>ขนาดเส้นพู่กัน</span>
                            <span className="font-mono tabular-nums">{brushSize} px</span>
                          </div>
                          <input
                            type="range"
                            min={4}
                            max={26}
                            value={brushSize}
                            onChange={(e) => setBrushSize(Number(e.target.value))}
                            className="w-full accent-indigo-600 cursor-pointer"
                          />
                        </div>

                        <div className="flex items-center gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => clearCanvasElement(drawCanvasRef.current)}
                            className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 cursor-pointer whitespace-nowrap"
                          >
                            ล้างกระดาน
                          </button>
                          <button
                            type="button"
                            onClick={handleSaveDrawnTrainingSample}
                            className="flex-1 py-2 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                          >
                            บันทึกภาพเข้าชุดฝึกสอน
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {/* Class Target Quick-Switcher (keep camera running while changing class!) */}
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                          <span>1. เลือกหมวดหมู่ที่จะถ่ายภาพบันทึก:</span>
                          {samples.some((s) => s.source === 'preset') && (
                            <button
                              type="button"
                              onClick={handleClearPresetSamples}
                              className="text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                            >
                              ล้างภาพตัวอย่างเริ่มต้น (ฝึกจากกล้องล้วน)
                            </button>
                          )}
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {classes.map((cls) => {
                            const count = samples.filter((s) => s.classId === cls.id).length;
                            const isTarget = inputDrawer.classId === cls.id;
                            return (
                              <button
                                key={cls.id}
                                type="button"
                                onClick={() => {
                                  soundEffects.play('click');
                                  stopBurstCapture();
                                  setInputDrawer({ mode: 'webcam', classId: cls.id });
                                }}
                                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border inline-flex items-center gap-2 cursor-pointer transition-all ${
                                  isTarget
                                    ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                                    : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-indigo-400'
                                }`}
                              >
                                <span
                                  className="w-2.5 h-2.5 rounded-xs shrink-0"
                                  style={{ backgroundColor: isTarget ? '#ffffff' : cls.accentHex }}
                                />
                                <span>{cls.shortName || cls.name}</span>
                                <span
                                  className={`font-mono text-[11px] tabular-nums ${
                                    isTarget ? 'text-indigo-100' : 'text-slate-400'
                                  }`}
                                >
                                  ({count})
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {!isCameraEnabled ? (
                        <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row items-center justify-between gap-4">
                          <div className="flex items-center gap-3">
                            <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 shrink-0">
                              <VideoOff className="w-6 h-6" />
                            </div>
                            <div className="space-y-0.5">
                              <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                                ปิดกล้องอยู่ (โหมดความเป็นส่วนตัว)
                              </h4>
                              <p className="text-xs text-slate-500 dark:text-slate-400">
                                ระบบตัดการเชื่อมต่อกล้องเรียบร้อยแล้ว กดเปิดกล้องเมื่อพร้อมถ่ายภาพ หรือสลับไปวาดภาพ / อัปโหลดแทนได้
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={handleToggleCameraFeed}
                            className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
                          >
                            <Video className="w-4 h-4" />
                            <span>เปิดกล้องอีกครั้ง</span>
                          </button>
                        </div>
                      ) : webcamStatus === 'error' ? (
                        <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-200 space-y-2.5">
                          <p className="font-semibold">{webcamError}</p>
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() => void startWebcam(cameraFacingMode)}
                              className="px-3 py-1.5 rounded-lg border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-900 font-semibold cursor-pointer"
                            >
                              ลองเปิดกล้องอีกครั้ง
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setInputDrawer({
                                  mode: 'draw',
                                  classId: inputDrawer.classId,
                                })
                              }
                              className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white font-semibold cursor-pointer"
                            >
                              เปลี่ยนไปวาดภาพแทน
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
                          {/* Live Viewfinder with framing guide, countdown, burst badge & shutter flash */}
                          <div className="md:col-span-5 flex flex-col items-center gap-2">
                            <div className="relative w-60 h-60 rounded-2xl overflow-hidden bg-slate-900 border-2 border-slate-300 dark:border-slate-700 shadow-sm">
                              <video
                                ref={videoRef}
                                playsInline
                                muted
                                className={`w-full h-full object-cover ${
                                  mirrorWebcam ? '-scale-x-100' : ''
                                }`}
                              />
                              {/* Live Educational Photo Filter Canvas Overlay */}
                              <canvas
                                ref={filterOverlayCanvasRef}
                                width={240}
                                height={240}
                                className="pointer-events-none absolute inset-0 w-full h-full"
                              />
                              {/* Subtle square crop reticle */}
                              <div
                                className="pointer-events-none absolute inset-4 rounded-xl border border-white/40"
                                aria-hidden="true"
                              />
                              {/* Burst Recording Badge */}
                              {isBurstRecording && (
                                <div className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md bg-rose-600 text-white text-[11px] font-mono font-bold flex items-center gap-1.5 tabular-nums">
                                  <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
                                  <span>REC · {burstCapturedCount}</span>
                                </div>
                              )}
                              {/* Countdown Overlay */}
                              {webcamCountdown !== null && (
                                <div className="absolute inset-0 bg-slate-950/55 flex items-center justify-center">
                                  <span className="text-5xl font-black text-white font-mono tabular-nums">
                                    {webcamCountdown}
                                  </span>
                                </div>
                              )}
                              {/* Shutter Flash */}
                              {shutterFlash && (
                                <div className="pointer-events-none absolute inset-0 bg-white/75 transition-opacity" />
                              )}
                            </div>
                            <div className="w-60 flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                              <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5">
                                <FlipHorizontal className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                                <span>Mirror Preview</span>
                              </span>
                              <button
                                type="button"
                                role="switch"
                                aria-checked={mirrorWebcam}
                                aria-label="Mirror Preview กลับภาพซ้ายขวาเหมือนกระจก"
                                onClick={() => {
                                  soundEffects.play('click');
                                  setMirrorWebcam((prev) => !prev);
                                }}
                                className="inline-flex items-center gap-1.5 cursor-pointer"
                              >
                                <span
                                  className={`text-[11px] font-bold ${
                                    mirrorWebcam
                                      ? 'text-indigo-600 dark:text-indigo-400'
                                      : 'text-slate-500 dark:text-slate-400'
                                  }`}
                                >
                                  {mirrorWebcam ? 'เปิด' : 'ปิด'}
                                </span>
                                <span
                                  className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                                    mirrorWebcam
                                      ? 'bg-indigo-600'
                                      : 'bg-slate-300 dark:bg-slate-600'
                                  }`}
                                >
                                  <span
                                    className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                                      mirrorWebcam ? 'translate-x-4.5' : 'translate-x-1'
                                    }`}
                                  />
                                </span>
                              </button>
                            </div>
                            <span className="text-[11px] text-slate-500 dark:text-slate-400 text-center">
                              จัดวัตถุให้อยู่ในกรอบกลางภาพ แล้วเลือกฟิลเตอร์และวิธีถ่ายภาพด้านขวา
                            </span>
                          </div>

                          {/* Real-Time Capture Controls */}
                          <div className="md:col-span-7 space-y-3">
                            {/* Educational Photo Filter Picker */}
                            <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 space-y-2">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-bold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5">
                                  <Sparkles className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                                  <span>ฟิลเตอร์เพื่อการเรียนรู้ (Photo Filters)</span>
                                </span>
                                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                                  {
                                    CAMERA_PHOTO_FILTERS.find((f) => f.id === activeCameraFilter)
                                      ?.shortLabel
                                  }
                                </span>
                              </div>
                              <div className="flex flex-wrap gap-1.5">
                                {CAMERA_PHOTO_FILTERS.map((filter) => {
                                  const isSelected = activeCameraFilter === filter.id;
                                  return (
                                    <button
                                      key={filter.id}
                                      type="button"
                                      title={filter.description}
                                      onClick={() => {
                                        soundEffects.play('click');
                                        setActiveCameraFilter(filter.id);
                                      }}
                                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border inline-flex items-center gap-1.5 cursor-pointer transition-all whitespace-nowrap ${
                                        isSelected
                                          ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                                          : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-indigo-400'
                                      }`}
                                    >
                                      <span
                                        className="w-2 h-2 rounded-full shrink-0"
                                        style={{
                                          backgroundColor: isSelected
                                            ? '#ffffff'
                                            : filter.accentHex,
                                        }}
                                      />
                                      <span>{filter.shortLabel}</span>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>

                            <div className="space-y-1">
                              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                                ชื่อชุดภาพที่ถ่าย (ไม่บังคับ)
                              </label>
                              <input
                                type="text"
                                value={customSampleLabel}
                                onChange={(e) => setCustomSampleLabel(e.target.value)}
                                placeholder="เช่น ขวดพลาสติก, ส้มสด, หน้ายิ้ม..."
                                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100"
                              />
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              {/* Single Instant Capture (Stays open!) */}
                              <button
                                type="button"
                                disabled={webcamStatus !== 'ready' || isBurstRecording}
                                onClick={() => captureWebcamTrainingSample(false)}
                                className="py-2.5 px-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                              >
                                <Camera className="w-4 h-4 shrink-0" />
                                <span>
                                  {webcamStatus === 'ready'
                                    ? 'ถ่าย 1 ภาพ'
                                    : 'กำลังเปิดกล้อง...'}
                                </span>
                              </button>

                              {/* Hold-to-Record Real-Time Stream (Teachable Machine style) */}
                              <button
                                type="button"
                                disabled={webcamStatus !== 'ready' || webcamCountdown !== null}
                                onPointerDown={() => startBurstCapture(24)}
                                onPointerUp={stopBurstCapture}
                                onPointerLeave={stopBurstCapture}
                                onPointerCancel={stopBurstCapture}
                                className={`py-2.5 px-3.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer select-none whitespace-nowrap transition-colors ${
                                  isBurstRecording
                                    ? 'bg-rose-600 text-white'
                                    : 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:opacity-90 disabled:opacity-50'
                                }`}
                              >
                                <span
                                  className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                                    isBurstRecording ? 'bg-white animate-pulse' : 'bg-rose-500'
                                  }`}
                                />
                                <span>
                                  {isBurstRecording
                                    ? `กำลังถ่ายรัว (${burstCapturedCount} ภาพ)`
                                    : 'กดค้างเพื่อถ่ายรัว'}
                                </span>
                              </button>

                              {/* Tap-once Auto Burst (5 frames) */}
                              <button
                                type="button"
                                disabled={webcamStatus !== 'ready' || webcamCountdown !== null}
                                onClick={() => {
                                  if (isBurstRecording) {
                                    stopBurstCapture();
                                  } else {
                                    startBurstCapture(5);
                                  }
                                }}
                                className="py-2 px-3 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                              >
                                <Layers className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                                <span>{isBurstRecording ? 'หยุดถ่ายรัว' : 'ถ่ายชุด 5 ภาพอัตโนมัติ'}</span>
                              </button>

                              {/* 3-Second Hands-Free Countdown Timer */}
                              <button
                                type="button"
                                disabled={
                                  webcamStatus !== 'ready' ||
                                  webcamCountdown !== null ||
                                  isBurstRecording
                                }
                                onClick={handleStartCountdownSnap}
                                className="py-2 px-3 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                              >
                                <Timer className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                                <span>
                                  {webcamCountdown !== null
                                    ? `กำลังนับถอยหลัง ${webcamCountdown}...`
                                    : 'ตั้งเวลา 3 วิ (ถ่ายมือว่าง)'}
                                </span>
                              </button>
                            </div>

                            {/* Recent Webcam Thumbnails Strip for Selected Class */}
                            {(() => {
                              const classWebcamSamples = samples.filter(
                                (s) => s.classId === inputDrawer.classId && s.source === 'webcam'
                              );
                              return (
                                <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 space-y-2">
                                  <div className="flex items-center justify-between text-[11px]">
                                    <span className="font-semibold text-slate-700 dark:text-slate-200">
                                      ภาพที่ถ่ายในหมวดนี้ ({classWebcamSamples.length} ภาพ)
                                    </span>
                                    {classWebcamSamples.length > 0 && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          handleClearClassWebcamSamples(inputDrawer.classId)
                                        }
                                        className="text-rose-600 dark:text-rose-400 hover:underline font-semibold cursor-pointer"
                                      >
                                        ล้างภาพกล้องหมวดนี้
                                      </button>
                                    )}
                                  </div>

                                  {classWebcamSamples.length === 0 ? (
                                    <div className="text-[11px] text-slate-400 py-2 text-center">
                                      ยังไม่มีภาพถ่ายจากกล้องในหมวดนี้ ลองถือวัตถุหน้ากล้องแล้วกดถ่ายได้เลย
                                    </div>
                                  ) : (
                                    <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                                      {classWebcamSamples.slice(-10).map((item) => (
                                        <div key={item.id} className="relative shrink-0 group">
                                          <img
                                            src={item.dataUrl}
                                            alt={item.name}
                                            className="w-12 h-12 rounded-lg object-cover border border-slate-200 dark:border-slate-700"
                                          />
                                          <button
                                            type="button"
                                            onClick={() => handleRemoveSample(item.id)}
                                            aria-label={`ลบ ${item.name}`}
                                            className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-rose-600 text-white flex items-center justify-center opacity-90 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity cursor-pointer"
                                          >
                                            <X className="w-2.5 h-2.5" />
                                          </button>
                                        </div>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              );
                            })()}
                          </div>
                        </div>
                      )}

                      {/* Bottom Studio Footer: Done or Train Directly */}
                      <div className="pt-3 border-t border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs text-slate-600 dark:text-slate-300 font-mono tabular-nums">
                          รวมทั้งหมด {samples.length} ภาพ ·{' '}
                          {datasetHealth.isReady
                            ? 'พร้อมฝึกสอนโมเดลแล้ว'
                            : 'ถ่ายเพิ่มให้ครบทุกหมวดอย่างน้อยหมวดละ 2 ภาพ'}
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              stopWebcamStream();
                              setInputDrawer(null);
                            }}
                            className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer whitespace-nowrap"
                          >
                            เสร็จสิ้นการถ่ายภาพ
                          </button>
                          {datasetHealth.isReady && (
                            <button
                              type="button"
                              disabled={isTraining}
                              onClick={() => {
                                stopWebcamStream();
                                setInputDrawer(null);
                                void handleTrainModel();
                              }}
                              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                            >
                              <Play className="w-3.5 h-3.5 fill-current" />
                              <span>ฝึกสอนโมเดลเลย</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Class Data Buckets */}
              <div className="grid grid-cols-1 gap-4">
                {classes.map((cls) => {
                  const classSamples = samples.filter((s) => s.classId === cls.id);
                  return (
                    <div
                      key={cls.id}
                      className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3.5"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                        <div className="space-y-1 flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span
                              className="w-3 h-3 rounded-sm shrink-0"
                              style={{ backgroundColor: cls.accentHex }}
                              aria-hidden="true"
                            />
                            <input
                              type="text"
                              value={cls.name}
                              disabled={isTraining}
                              onChange={(e) => handleRenameClass(cls.id, e.target.value)}
                              aria-label={`ชื่อหมวดหมู่ ${cls.shortName}`}
                              className="text-sm sm:text-base font-bold bg-transparent hover:bg-slate-50 focus:bg-slate-50 dark:hover:bg-slate-800 dark:focus:bg-slate-800 border border-transparent focus:border-slate-300 dark:focus:border-slate-600 rounded-lg px-2 py-0.5 text-slate-900 dark:text-slate-100 w-full max-w-xs transition-colors"
                            />
                            <span className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                              · {classSamples.length} ภาพ
                            </span>
                          </div>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {cls.description}
                          </p>
                        </div>

                        {/* Add Sample Controls */}
                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            disabled={isTraining}
                            onClick={() => {
                              soundEffects.play('click');
                              setInputDrawer({ mode: 'draw', classId: cls.id });
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer whitespace-nowrap disabled:opacity-50"
                          >
                            <Pencil className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                            <span>วาดภาพ</span>
                          </button>

                          <button
                            type="button"
                            disabled={isTraining}
                            onClick={() => uploadInputRefs.current[cls.id]?.click()}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer whitespace-nowrap disabled:opacity-50"
                          >
                            <Upload className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                            <span>อัปโหลด</span>
                          </button>
                          <input
                            ref={(el) => {
                              uploadInputRefs.current[cls.id] = el;
                            }}
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              void handleUploadTrainingFile(cls.id, file);
                              e.target.value = '';
                            }}
                          />

                          <button
                            type="button"
                            disabled={isTraining}
                            onClick={() => {
                              soundEffects.play('click');
                              setInputDrawer({ mode: 'webcam', classId: cls.id });
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer whitespace-nowrap disabled:opacity-50"
                          >
                            <Camera className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                            <span>เว็บแคม</span>
                          </button>

                          {classes.length > 2 && (
                            <button
                              type="button"
                              disabled={isTraining}
                              onClick={() => handleRemoveClass(cls.id)}
                              title="ลบหมวดหมู่นี้"
                              aria-label={`ลบหมวดหมู่ ${cls.shortName}`}
                              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer disabled:opacity-50"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      {classSamples.length === 0 ? (
                        <div className="py-6 text-center rounded-xl border border-dashed border-slate-200 dark:border-slate-700 text-xs text-slate-500 dark:text-slate-400">
                          ยังไม่มีภาพตัวอย่างในหมวดนี้ กด &quot;วาดภาพ&quot; หรือ &quot;อัปโหลด&quot; เพื่อสอน AI
                        </div>
                      ) : (
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                          {classSamples.map((sample) => (
                            <div
                              key={sample.id}
                              className="group relative p-2 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 flex flex-col items-center gap-1.5"
                            >
                              <button
                                type="button"
                                disabled={isTraining}
                                onClick={() => handleRemoveSample(sample.id)}
                                title={`ลบ ${sample.name}`}
                                aria-label={`ลบภาพ ${sample.name}`}
                                className="absolute top-1.5 right-1.5 p-1 rounded-md bg-white/90 dark:bg-slate-900/90 text-slate-400 hover:text-rose-600 border border-slate-200 dark:border-slate-700 opacity-80 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                              <img
                                src={sample.dataUrl}
                                alt={sample.name}
                                className="w-16 h-16 rounded-lg object-contain bg-white border border-slate-200 dark:border-slate-700"
                              />
                              <div className="w-full text-center">
                                <div className="text-[11px] font-semibold text-slate-800 dark:text-slate-200 truncate">
                                  {sample.name}
                                </div>
                                <div className="text-[10px] text-slate-400">
                                  {sample.source === 'preset'
                                    ? 'ชุดตัวอย่าง'
                                    : sample.source === 'draw'
                                    ? 'วาดเอง'
                                    : sample.source === 'upload'
                                    ? 'อัปโหลด'
                                    : 'เว็บแคม'}
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {classes.length < 5 && (
                <button
                  type="button"
                  disabled={isTraining}
                  onClick={handleAddClass}
                  className="w-full py-3 px-4 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 hover:border-indigo-400 hover:bg-indigo-50/40 dark:hover:bg-indigo-950/30 text-xs font-bold text-slate-600 dark:text-slate-300 flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Plus className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                  <span>เพิ่มหมวดหมู่จำแนกใหม่ (สูงสุด 5 หมวด · ปัจจุบัน {classes.length}/5)</span>
                </button>
              )}
            </div>
          )}

          {/* STAGE VIEW 2: TESTING & PREDICTION STUDIO */}
          {stageTab === 'test' && (
            <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-5">
              {!trainedModel ? (
                <div className="py-12 px-4 text-center space-y-4 border border-dashed border-slate-300 dark:border-slate-700 rounded-xl bg-slate-50 dark:bg-slate-800/40">
                  <Brain className="w-10 h-10 mx-auto text-slate-400" />
                  <div className="space-y-1">
                    <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                      {isTraining ? 'กำลังฝึกสอนโครงข่าย TensorFlow.js...' : 'ยังไม่ได้ฝึกสอนโมเดล AI'}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                      กรุณากดปุ่ม &quot;เริ่มฝึกสอนโมเดล TensorFlow.js&quot; ในแผงควบคุมด้านขวา หรือนำเข้าไฟล์โมเดล .json ที่เคยดาวน์โหลดไว้เพื่อทดสอบต่อทันที
                    </p>
                  </div>
                  {!isTraining && (
                    <div>
                      <button
                        type="button"
                        disabled={isImportingModel}
                        onClick={() => modelUploadInputRef.current?.click()}
                        className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-2 cursor-pointer"
                      >
                        <Upload className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                        <span>
                          {isImportingModel
                            ? 'กำลังโหลดโมเดล...'
                            : 'นำเข้าไฟล์โมเดล (.json) ที่เคยบันทึกไว้'}
                        </span>
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <>
                  {/* Test Input Source Tabs */}
                  <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700">
                    {(
                      [
                        { key: 'gallery', label: 'ภาพทดสอบจากคลัง', icon: Layers },
                        { key: 'draw', label: 'วาดภาพทดสอบ', icon: Pencil },
                        { key: 'upload', label: 'อัปโหลดรูปภาพ', icon: ImagePlus },
                        { key: 'webcam', label: 'กล้องเว็บแคม', icon: Camera },
                      ] as const
                    ).map((item) => {
                      const IconComp = item.icon;
                      const active = testInputMode === item.key;
                      return (
                        <button
                          key={item.key}
                          type="button"
                          onClick={() => {
                            soundEffects.play('click');
                            setTestInputMode(item.key);
                            setPrediction(null);
                          }}
                          className={`flex-1 min-w-[120px] py-2 px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap ${
                            active
                              ? 'bg-white dark:bg-slate-900 text-indigo-700 dark:text-indigo-300 shadow-xs'
                              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                          }`}
                        >
                          <IconComp className="w-3.5 h-3.5 shrink-0" />
                          <span>{item.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Test Mode 1: Unseen Gallery */}
                  {testInputMode === 'gallery' && (
                    <div className="space-y-4">
                      <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                        <span>เลือกภาพใหม่ที่โมเดลไม่เคยเห็นมาก่อน แล้วกด &quot;ให้ AI ทำนายภาพ&quot;</span>
                        <span className="font-mono tabular-nums">
                          ทายถูกแล้ว {Object.values(verifiedTestIds).filter(Boolean).length}/
                          {testGallery.length} ภาพ
                        </span>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        {testGallery.map((item) => {
                          const isSelected = activeTestGalleryItem?.id === item.id;
                          const testedStatus = verifiedTestIds[item.id];
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => {
                                soundEffects.play('click');
                                setSelectedTestItemId(item.id);
                                void runPrediction(
                                  { features: item.features, dataUrl: item.dataUrl },
                                  item
                                );
                              }}
                              className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-2.5 ${
                                isSelected
                                  ? 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/40'
                                  : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 hover:border-indigo-300'
                              }`}
                            >
                              <img
                                src={item.dataUrl}
                                alt={item.name}
                                className="w-12 h-12 rounded-lg object-contain bg-white border border-slate-200 shrink-0"
                              />
                              <div className="min-w-0 flex-1">
                                <div className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                                  {item.name}
                                </div>
                                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                                  {testedStatus === true
                                    ? '✓ AI ทายถูกต้อง'
                                    : testedStatus === false
                                    ? '✕ AI ยังทายผิด'
                                    : 'คลิกเพื่อสแกนทำนาย'}
                                </div>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Test Mode 2: Freehand Draw Test */}
                  {testInputMode === 'draw' && (
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
                      <div className="sm:col-span-6 flex justify-center">
                        <canvas
                          ref={testDrawCanvasRef}
                          width={240}
                          height={240}
                          onPointerDown={(e) => handlePointerDown(testDrawCanvasRef.current, e)}
                          onPointerMove={(e) => handlePointerMove(testDrawCanvasRef.current, e)}
                          onPointerUp={handlePointerUp}
                          onPointerCancel={handlePointerUp}
                          className="w-60 h-60 rounded-xl border-2 border-slate-300 dark:border-slate-600 bg-slate-50 touch-none cursor-crosshair"
                        />
                      </div>
                      <div className="sm:col-span-6 space-y-3">
                        <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                          เลือกสีและวาดภาพทดสอบ
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {BRUSH_COLORS.map((c) => (
                            <button
                              key={c.hex}
                              type="button"
                              onClick={() => {
                                setBrushColor(c.hex);
                                setIsEraser(false);
                              }}
                              aria-label={`สี${c.label}`}
                              className={`w-7 h-7 rounded-lg border-2 cursor-pointer ${
                                !isEraser && brushColor === c.hex
                                  ? 'border-slate-900 dark:border-white scale-110'
                                  : 'border-white dark:border-slate-700'
                              }`}
                              style={{ backgroundColor: c.hex }}
                            />
                          ))}
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              clearCanvasElement(testDrawCanvasRef.current);
                              setPrediction(null);
                            }}
                            className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer whitespace-nowrap"
                          >
                            ล้างภาพ
                          </button>
                          <button
                            type="button"
                            onClick={handlePredictDrawnTest}
                            className="flex-1 py-2 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                          >
                            ให้ AI ทำนายภาพที่วาด
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Test Mode 3: Upload File Test */}
                  {testInputMode === 'upload' && (
                    <div className="p-6 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40 text-center space-y-3">
                      <Upload className="w-8 h-8 mx-auto text-indigo-600 dark:text-indigo-400" />
                      <div className="space-y-1">
                        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          อัปโหลดรูปภาพจากเครื่องเพื่อให้ TensorFlow.js ทำนาย
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          รองรับไฟล์ภาพ .png, .jpg, .webp ประมวลผลในบราวเซอร์โดยไม่ส่งออกนอกเครื่อง
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => testUploadInputRef.current?.click()}
                        className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer"
                      >
                        เลือกไฟล์รูปภาพทดสอบ
                      </button>
                      <input
                        ref={testUploadInputRef}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          void handlePredictUploadedTest(e.target.files?.[0]);
                          e.target.value = '';
                        }}
                      />
                    </div>
                  )}

                  {/* Test Mode 4: Webcam Test with Live Auto-Classify */}
                  {testInputMode === 'webcam' && (
                    <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-3">
                      {!isCameraEnabled ? (
                        <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row items-center justify-between gap-4">
                          <div className="flex items-center gap-3">
                            <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 shrink-0">
                              <VideoOff className="w-6 h-6" />
                            </div>
                            <div className="space-y-0.5">
                              <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                                ปิดกล้องอยู่ (โหมดความเป็นส่วนตัว)
                              </h4>
                              <p className="text-xs text-slate-500 dark:text-slate-400">
                                กดปุ่มเปิดกล้องด้านขวาเมื่อต้องการทดสอบจำแนกวัตถุผ่านเว็บแคม
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={handleToggleCameraFeed}
                            className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
                          >
                            <Video className="w-4 h-4" />
                            <span>เปิดกล้องเพื่อทดสอบ</span>
                          </button>
                        </div>
                      ) : webcamStatus === 'error' ? (
                        <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-200">
                          {webcamError}
                        </div>
                      ) : (
                        <div className="flex flex-col sm:flex-row items-center gap-4">
                          <div className="relative w-52 h-52 rounded-xl overflow-hidden bg-slate-900 border border-slate-300 dark:border-slate-700 shrink-0">
                            <video
                              ref={videoRef}
                              playsInline
                              muted
                              className={`w-full h-full object-cover ${
                                mirrorWebcam ? '-scale-x-100' : ''
                              }`}
                            />
                            <canvas
                              ref={filterOverlayCanvasRef}
                              width={240}
                              height={240}
                              className="pointer-events-none absolute inset-0 w-full h-full"
                            />
                          </div>
                          <div className="space-y-2.5 flex-1">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                                นำวัตถุมาวางหน้ากล้องเว็บแคม
                              </h4>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={handleToggleCameraFeed}
                                  aria-pressed={isCameraEnabled}
                                  className="px-2 py-1 rounded-lg border border-rose-300 dark:border-rose-700 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <VideoOff className="w-3 h-3" />
                                  <span>ปิดกล้อง</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={handleToggleCameraFacing}
                                  className="px-2 py-1 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-[11px] font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <RefreshCw className="w-3 h-3" />
                                  <span>{cameraFacingMode === 'user' ? 'หน้า' : 'หลัง'}</span>
                                </button>
                                <button
                                  type="button"
                                  aria-pressed={mirrorWebcam}
                                  onClick={() => {
                                    soundEffects.play('click');
                                    setMirrorWebcam((prev) => !prev);
                                  }}
                                  title="สลับ Mirror Preview กลับภาพซ้าย-ขวาเหมือนส่องกระจก"
                                  className={`px-2 py-1 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                                    mirrorWebcam
                                      ? 'bg-indigo-600 text-white border-indigo-600'
                                      : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-600'
                                  }`}
                                >
                                  <FlipHorizontal className="w-3 h-3" />
                                  <span>Mirror Preview: {mirrorWebcam ? 'เปิด' : 'ปิด'}</span>
                                </button>
                              </div>
                            </div>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              สามารถกดสแกนทีละภาพ หรือเปิดโหมดสแกนสดต่อเนื่องเพื่อดูค่าทำนาย TensorFlow.js แบบเรียลไทม์
                            </p>
                            {/* Compact Filter Switcher for Testing */}
                            <div className="flex flex-wrap items-center gap-1">
                              {CAMERA_PHOTO_FILTERS.map((filter) => {
                                const isSelected = activeCameraFilter === filter.id;
                                return (
                                  <button
                                    key={filter.id}
                                    type="button"
                                    onClick={() => {
                                      soundEffects.play('click');
                                      setActiveCameraFilter(filter.id);
                                    }}
                                    className={`px-2 py-1 rounded-md text-[11px] font-semibold border cursor-pointer whitespace-nowrap ${
                                      isSelected
                                        ? 'bg-indigo-600 text-white border-indigo-600'
                                        : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                                    }`}
                                  >
                                    {filter.shortLabel}
                                  </button>
                                );
                              })}
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                disabled={webcamStatus !== 'ready'}
                                onClick={() => void handlePredictWebcamTest(false)}
                                className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
                              >
                                <Camera className="w-4 h-4" />
                                <span>
                                  {webcamStatus === 'ready'
                                    ? 'สแกนภาพและทำนาย'
                                    : 'กำลังเชื่อมต่อกล้อง...'}
                                </span>
                              </button>

                              <button
                                type="button"
                                disabled={webcamStatus !== 'ready'}
                                onClick={() => setLiveWebcamAutoPredict((prev) => !prev)}
                                className={`px-3.5 py-2.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                                  liveWebcamAutoPredict
                                    ? 'bg-emerald-600 text-white border-emerald-600'
                                    : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-600'
                                }`}
                              >
                                {liveWebcamAutoPredict ? 'หยุดสแกนต่อเนื่อง' : 'สแกนสดต่อเนื่อง (Live)'}
                              </button>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Prediction Output & Explainable AI (XAI) + TensorFlow.js Activation Maps */}
                  {prediction && activeInspectedSample && (
                    <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="space-y-0.5">
                          <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                            ผลการทำนาย TensorFlow.js (Explainable AI)
                          </h4>
                          <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                            ความเร็วประมวลผล {prediction.inferenceMs} ms · Backend: {prediction.backend}
                          </p>
                        </div>

                        <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                          <button
                            type="button"
                            onClick={() => setVisionInspector('original')}
                            className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                              visionInspector === 'original'
                                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                                : 'text-slate-600 dark:text-slate-400'
                            }`}
                          >
                            ภาพต้นฉบับ
                          </button>
                          <button
                            type="button"
                            onClick={() => setVisionInspector('tensor32')}
                            className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                              visionInspector === 'tensor32'
                                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                                : 'text-slate-600 dark:text-slate-400'
                            }`}
                          >
                            ตารางสี 4×4
                          </button>
                          {prediction.activationMaps.length > 0 && (
                            <button
                              type="button"
                              onClick={() => setVisionInspector('conv')}
                              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                                visionInspector === 'conv'
                                  ? 'bg-white dark:bg-slate-900 text-indigo-700 dark:text-indigo-300 shadow-xs'
                                  : 'text-slate-600 dark:text-slate-400'
                              }`}
                            >
                              Conv2D Filters
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
                        {/* Inspected Image / Tensor / Conv2D Filter Activation Maps */}
                        <div className="md:col-span-4 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex flex-col items-center gap-2.5 text-center">
                          {visionInspector === 'tensor32' ? (
                            <div
                              className="w-24 h-24 rounded-lg overflow-hidden grid grid-cols-4 grid-rows-4 border border-slate-300 dark:border-slate-600"
                              aria-label="ตารางค่าสี 4 คูณ 4 ที่สกัดจากภาพ"
                            >
                              {Array.from({ length: 16 }).map((_, cellIdx) => {
                                const r = Math.min(
                                  255,
                                  Math.round((activeInspectedSample.features[cellIdx * 3] || 0) * 650)
                                );
                                const g = Math.min(
                                  255,
                                  Math.round(
                                    (activeInspectedSample.features[cellIdx * 3 + 1] || 0) * 650
                                  )
                                );
                                const b = Math.min(
                                  255,
                                  Math.round(
                                    (activeInspectedSample.features[cellIdx * 3 + 2] || 0) * 650
                                  )
                                );
                                return (
                                  <div
                                    key={cellIdx}
                                    style={{ backgroundColor: `rgb(${r}, ${g}, ${b})` }}
                                  />
                                );
                              })}
                            </div>
                          ) : visionInspector === 'conv' && prediction.activationMaps.length > 0 ? (
                            <div className="grid grid-cols-2 gap-1.5">
                              {prediction.activationMaps.slice(0, 4).map((fMap) => (
                                <div
                                  key={fMap.filterIndex}
                                  className="w-11 h-11 rounded-md overflow-hidden grid border border-slate-300 dark:border-slate-600"
                                  style={{
                                    gridTemplateColumns: `repeat(${fMap.size}, minmax(0, 1fr))`,
                                  }}
                                  title={`Conv2D Filter #${fMap.filterIndex + 1}`}
                                >
                                  {fMap.intensities.map((val, pIdx) => (
                                    <div
                                      key={pIdx}
                                      style={{
                                        backgroundColor: `rgba(79, 70, 229, ${Math.max(0.06, val)})`,
                                      }}
                                    />
                                  ))}
                                </div>
                              ))}
                            </div>
                          ) : (
                            <img
                              src={activeInspectedSample.dataUrl}
                              alt={activeInspectedSample.name}
                              className="w-24 h-24 rounded-lg object-contain bg-white border border-slate-200 dark:border-slate-700"
                            />
                          )}
                          <div className="space-y-0.5">
                            <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                              {activeInspectedSample.name}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                              {visionInspector === 'conv'
                                ? 'ภาพ Feature Maps จากชั้น Conv2D แรก'
                                : activeInspectedSample.hint}
                            </div>
                          </div>
                        </div>

                        {/* Class Probability Bars */}
                        <div className="md:col-span-8 space-y-3">
                          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-xs text-slate-500 dark:text-slate-400">
                                คำทำนายอันดับ 1 ของโครงข่ายประสาทเทียม:
                              </span>
                              {activeInspectedSample.expectedClassId && (
                                <span
                                  className={`text-xs font-semibold ${
                                    prediction.predictedClassId ===
                                    activeInspectedSample.expectedClassId
                                      ? 'text-emerald-600 dark:text-emerald-400'
                                      : 'text-rose-600 dark:text-rose-400'
                                  }`}
                                >
                                  {prediction.predictedClassId ===
                                  activeInspectedSample.expectedClassId
                                    ? '✓ ตรงกับเฉลย'
                                    : `✕ เฉลยคือ ${
                                        classes.find(
                                          (c) => c.id === activeInspectedSample.expectedClassId
                                        )?.shortName || ''
                                      }`}
                                </span>
                              )}
                            </div>

                            <div className="flex items-baseline justify-between gap-2">
                              <span className="text-lg font-bold text-slate-900 dark:text-white">
                                {prediction.predictedClassName}
                              </span>
                              <span className="font-mono text-base font-bold text-indigo-600 dark:text-indigo-400 tabular-nums">
                                {prediction.confidence}%
                              </span>
                            </div>

                            <div className="space-y-2 pt-1">
                              {prediction.probabilities.map((prob) => (
                                <div key={prob.classId} className="space-y-1">
                                  <div className="flex items-center justify-between text-xs">
                                    <span className="text-slate-700 dark:text-slate-300 font-medium">
                                      {prob.className}
                                    </span>
                                    <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300">
                                      {prob.probability}%
                                    </span>
                                  </div>
                                  <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                                    <div
                                      className="h-full rounded-full transition-all duration-300"
                                      style={{
                                        width: `${prob.probability}%`,
                                        backgroundColor: prob.accentHex,
                                      }}
                                    />
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>

                          {/* Explainable AI Visual Cues & Nearest Training Neighbors */}
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 space-y-1.5">
                              <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                                จุดเด่นที่ AI ตรวจพบ
                              </div>
                              <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
                                {prediction.visualCues.map((cue) => (
                                  <li key={cue}>• {cue}</li>
                                ))}
                              </ul>
                            </div>

                            <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 space-y-1.5">
                              <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                                ภาพฝึกสอนที่คล้ายคลึงที่สุด
                              </div>
                              <div className="flex items-center gap-2">
                                {prediction.nearestMatches.map((m) => (
                                  <div key={m.sampleId} className="flex flex-col items-center w-16">
                                    <img
                                      src={m.dataUrl}
                                      alt={m.name}
                                      className="w-10 h-10 rounded-md object-contain bg-white border border-slate-200"
                                    />
                                    <span className="text-[10px] text-slate-500 dark:text-slate-400 font-mono tabular-nums mt-0.5">
                                      {m.similarity}%
                                    </span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>

        {/* RIGHT ZONE (Control & Concept Deck: TensorFlow.js Hyperparameters, Learning Curve, Layer Inspector, XP) */}
        <div className="xl:col-span-5 space-y-5">
          {/* Hyperparameters & Train Panel */}
          <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <Sliders className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                <span>ตั้งค่าโมเดล TensorFlow.js</span>
              </h3>
              <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                รวม {datasetHealth.totalSamples} ภาพ
              </span>
            </div>

            {/* Dataset Balance Diagnostics */}
            {datasetHealth.warnings.length > 0 ? (
              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 space-y-1">
                {datasetHealth.warnings.map((w) => (
                  <div
                    key={w}
                    className="flex items-start gap-2 text-xs text-amber-800 dark:text-amber-200"
                  >
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>{w}</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 flex items-center gap-2 text-xs text-emerald-800 dark:text-emerald-200">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <span>ชุดข้อมูลสมดุลดีเยี่ยม พร้อมฝึกสอนโครงข่าย TensorFlow.js แล้ว</span>
              </div>
            )}

            {/* Architecture Mode Selector */}
            <div className="space-y-1.5">
              <span className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                สถาปัตยกรรมโครงข่ายประสาท (Neural Architecture)
              </span>
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                <button
                  type="button"
                  disabled={isTraining}
                  onClick={() => {
                    setArchitecture('cnn');
                    if (trainedModel) setIsModelStale(true);
                  }}
                  className={`py-2 px-3 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                    architecture === 'cnn'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Conv2D CNN (32×32)
                </button>
                <button
                  type="button"
                  disabled={isTraining}
                  onClick={() => {
                    setArchitecture('mlp');
                    if (trainedModel) setIsModelStale(true);
                  }}
                  className={`py-2 px-3 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                    architecture === 'mlp'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Dense Net (รวดเร็ว)
                </button>
              </div>
            </div>

            {/* Epochs Slider */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <label
                  htmlFor="tfjs-epochs-slider"
                  className="font-semibold text-slate-700 dark:text-slate-200"
                >
                  จำนวนรอบฝึกสอน (Epochs)
                </label>
                <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400 tabular-nums">
                  {epochs} รอบ
                </span>
              </div>
              <input
                id="tfjs-epochs-slider"
                type="range"
                min={5}
                max={45}
                step={5}
                value={epochs}
                disabled={isTraining}
                onChange={(e) => {
                  setEpochs(Number(e.target.value));
                  if (trainedModel) setIsModelStale(true);
                }}
                className="w-full accent-indigo-600 cursor-pointer"
              />
              <div className="flex justify-between text-[11px] text-slate-400 font-mono tabular-nums">
                <span>5 รอบ (ทดลองเร็ว)</span>
                <span>25 รอบ</span>
                <span>45 รอบ (แม่นยำสูง)</span>
              </div>
            </div>

            {/* Learning Rate Selector */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  อัตราการเรียนรู้ (Learning Rate · Adam)
                </span>
                <span className="font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                  η = {learningRate}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                {[
                  { val: 0.005, label: '0.005 (นุ่มนวล)' },
                  { val: 0.01, label: '0.01 (แนะนำ)' },
                  { val: 0.02, label: '0.02 (ก้าวเร็ว)' },
                ].map((opt) => (
                  <button
                    key={opt.val}
                    type="button"
                    disabled={isTraining}
                    onClick={() => {
                      setLearningRate(opt.val);
                      if (trainedModel) setIsModelStale(true);
                    }}
                    className={`py-1.5 px-2 rounded-lg text-[11px] font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                      learningRate === opt.val
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Primary CTA: Train / Stop Early */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={!datasetHealth.isReady || isTraining}
                onClick={() => void handleTrainModel()}
                className="flex-1 py-3 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold text-sm shadow-sm transition-all active:scale-[0.99] cursor-pointer flex items-center justify-center gap-2"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>
                  {isTraining
                    ? `กำลังฝึกสอน (${liveEpochMetrics.length}/${epochs} รอบ)...`
                    : trainedModel && !isModelStale
                    ? 'ฝึกสอนโมเดลใหม่อีกครั้ง'
                    : isModelStale
                    ? 'ฝึกสอนใหม่เพื่ออัปเดตโมเดล'
                    : 'เริ่มฝึกสอนโมเดล TensorFlow.js'}
                </span>
              </button>

              {isTraining && (
                <button
                  type="button"
                  onClick={handleStopTrainingEarly}
                  className="py-3 px-3.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Square className="w-3.5 h-3.5 fill-current" />
                  <span>หยุด</span>
                </button>
              )}
            </div>

            {/* Hidden Model JSON Upload Input */}
            <input
              ref={modelUploadInputRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                void handleUploadModelJson(file);
                e.target.value = '';
              }}
            />

            {!trainedModel && !isTraining && (
              <button
                type="button"
                disabled={isImportingModel}
                onClick={() => modelUploadInputRef.current?.click()}
                className="w-full py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                <span>
                  {isImportingModel
                    ? 'กำลังโหลดโมเดล TensorFlow.js...'
                    : 'นำเข้าโมเดลที่บันทึกไว้ (.json)'}
                </span>
              </button>
            )}

            {trainedModel && !isTraining && (
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="space-y-0.5">
                    <div className="text-xs font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                      <Cpu className="w-3.5 h-3.5" />
                      <span>
                        {isModelStale
                          ? 'มีข้อมูลใหม่ กรุณาฝึกซ้ำเพื่ออัปเดต'
                          : 'โมเดล TensorFlow.js พร้อมทดสอบแล้ว'}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                      Accuracy {trainedModel.trainingAccuracy}% · Loss {trainedModel.finalLoss} ·{' '}
                      {trainedModel.paramCount.toLocaleString()} params
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      soundEffects.play('click');
                      setStageTab('test');
                    }}
                    className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                  >
                    ไปทดสอบ →
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowLayerInspector((v) => !v)}
                    className="flex-1 py-2 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 text-xs font-semibold cursor-pointer whitespace-nowrap"
                  >
                    {showLayerInspector ? 'ซ่อนชั้นโครงข่าย' : `ส่องชั้นโมเดล (${trainedModel.layers.length})`}
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleDownloadModel()}
                    className="py-2 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span>ดาวน์โหลด (.json)</span>
                  </button>

                  <button
                    type="button"
                    disabled={isImportingModel}
                    onClick={() => modelUploadInputRef.current?.click()}
                    className="py-2 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Upload className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                    <span>{isImportingModel ? 'กำลังโหลด...' : 'นำเข้า (.json)'}</span>
                  </button>
                </div>

                {showLayerInspector && (
                  <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 space-y-1 text-[11px] font-mono tabular-nums">
                    <div className="text-slate-500 dark:text-slate-400 pb-1 border-b border-slate-100 dark:border-slate-800 flex justify-between">
                      <span>Layer · Output Shape</span>
                      <span>Params</span>
                    </div>
                    {trainedModel.layers.map((layer) => (
                      <div
                        key={layer.name}
                        className="flex items-center justify-between gap-2 text-slate-700 dark:text-slate-200"
                      >
                        <span className="truncate">
                          {layer.name} · {layer.outputShape}
                        </span>
                        <span className="shrink-0 text-indigo-600 dark:text-indigo-400">
                          {layer.params.toLocaleString()}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                <button
                  type="button"
                  disabled={isPublishingBridge}
                  onClick={() => void handlePublishToCodingBridge()}
                  className="w-full py-2 px-3 rounded-lg border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 text-emerald-800 dark:text-emerald-200 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-50"
                >
                  <Link2 className="w-3.5 h-3.5" />
                  <span>
                    {isPublishingBridge
                      ? 'กำลังส่งโมเดลเชื่อม Coding Bridge...'
                      : 'เชื่อมโมเดลสู่ Scratch & Micro:bit (AI Bridge)'}
                  </span>
                </button>

                {onExportToShowcase && (
                  <button
                    type="button"
                    onClick={() => {
                      soundEffects.play('click');
                      onExportToShowcase(
                        buildKidsAILabDraft({
                          missionTitle: missionConfig.title,
                          accuracyPercent: trainedModel.trainingAccuracy,
                          classNames: classes.map((c) => c.shortName || c.name),
                          totalSamples: samples.length,
                          classifierMode:
                            trainedModel.architecture === 'cnn'
                              ? 'TensorFlow.js Conv2D CNN'
                              : 'TensorFlow.js Dense Neural Net',
                        })
                      );
                    }}
                    className="w-full py-2 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>ส่งผลงาน AI เข้าคลัง / ส่งครู</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Live Training Accuracy & Loss Coordinate Curve */}
          <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                กราฟพัฒนาการเรียนรู้สด (Epoch Learning Curve)
              </h3>
              {displayedMetrics.length > 0 && (
                <span className="font-mono text-xs font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                  {displayedMetrics[displayedMetrics.length - 1].accuracy}%
                </span>
              )}
            </div>

            {displayedMetrics.length === 0 ? (
              <div className="h-36 rounded-xl border border-dashed border-slate-200 dark:border-slate-700 flex items-center justify-center text-xs text-slate-400 px-4 text-center">
                กราฟความแม่นยำ (%) และค่า Loss จาก TensorFlow.js จะวาดขึ้นแบบเรียลไทม์เมื่อเริ่มฝึกสอน
              </div>
            ) : (
              <div className="space-y-2">
                <svg
                  viewBox="0 0 360 150"
                  className="w-full h-36 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700"
                  role="img"
                  aria-label="กราฟความแม่นยำและค่าความคลาดเคลื่อนตามรอบการฝึกสอน"
                >
                  {[0, 25, 50, 75, 100].map((pct) => {
                    const y = 124 - (pct / 100) * 100;
                    return (
                      <g key={pct}>
                        <line
                          x1={38}
                          y1={y}
                          x2={344}
                          y2={y}
                          stroke="currentColor"
                          className="text-slate-200 dark:text-slate-700"
                          strokeWidth={1}
                        />
                        <text
                          x={32}
                          y={y + 3}
                          textAnchor="end"
                          className="fill-slate-400 text-[9px] font-mono"
                        >
                          {pct}%
                        </text>
                      </g>
                    );
                  })}

                  {displayedMetrics.length > 1 && (
                    <polyline
                      fill="none"
                      stroke="#059669"
                      strokeWidth={2.5}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      points={displayedMetrics
                        .map((m, idx) => {
                          const totalEp = Math.max(1, (trainedModel?.epochs || epochs) - 1);
                          const x = 38 + (idx / totalEp) * 306;
                          const y = 124 - (m.accuracy / 100) * 100;
                          return `${x.toFixed(1)},${y.toFixed(1)}`;
                        })
                        .join(' ')}
                    />
                  )}

                  {displayedMetrics.length > 1 && (
                    <polyline
                      fill="none"
                      stroke="#d97706"
                      strokeWidth={2}
                      strokeDasharray="4 3"
                      points={displayedMetrics
                        .map((m, idx) => {
                          const totalEp = Math.max(1, (trainedModel?.epochs || epochs) - 1);
                          const x = 38 + (idx / totalEp) * 306;
                          const clampedLoss = Math.min(1.5, m.loss) / 1.5;
                          const y = 124 - clampedLoss * 100;
                          return `${x.toFixed(1)},${y.toFixed(1)}`;
                        })
                        .join(' ')}
                    />
                  )}

                  <text x={38} y={142} className="fill-slate-400 text-[9px] font-mono">
                    Epoch 1
                  </text>
                  <text
                    x={344}
                    y={142}
                    textAnchor="end"
                    className="fill-slate-400 text-[9px] font-mono"
                  >
                    Epoch {trainedModel?.epochs || epochs}
                  </text>
                </svg>

                <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                  <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                    — เส้นสีเขียว: ความแม่นยำ (Accuracy %)
                  </span>
                  <span className="text-amber-600 dark:text-amber-400 font-semibold">
                    -- เส้นสีส้ม: ค่าคลาดเคลื่อน (Loss)
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Per-Class Accuracy & Confusion Matrix */}
          {confusionMatrix && !isTraining && (
            <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  ตารางประเมินความแม่นยำ (Confusion Matrix)
                </h3>
                <span className="font-mono text-xs font-bold text-indigo-600 dark:text-indigo-400 tabular-nums">
                  รวม {confusionMatrix.overallAccuracyPercent}% ({confusionMatrix.totalEvaluated} ภาพ)
                </span>
              </div>

              {/* Per-class recall bars */}
              <div className="space-y-2">
                {confusionMatrix.perClass.map((pc) => (
                  <div key={pc.classId} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                        <span
                          className="w-2.5 h-2.5 rounded-xs shrink-0"
                          style={{ backgroundColor: pc.accentHex }}
                        />
                        <span>{pc.shortName}</span>
                      </span>
                      <span className="font-mono text-[11px] tabular-nums text-slate-600 dark:text-slate-300">
                        ทายถูก {pc.correct}/{pc.total} ({pc.recallPercent}%)
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{ width: `${pc.recallPercent}%`, backgroundColor: pc.accentHex }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              {/* N x N Matrix Grid */}
              <div className="overflow-x-auto pt-1">
                <table className="w-full text-[11px] border-collapse">
                  <thead>
                    <tr className="text-slate-500 dark:text-slate-400">
                      <th className="text-left py-1 pr-2 font-semibold">จริง \ ทำนาย</th>
                      {confusionMatrix.classes.map((c) => (
                        <th key={c.id} className="py-1 px-1.5 text-center font-semibold truncate max-w-[70px]">
                          {c.shortName}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {confusionMatrix.classes.map((rowCls, rIdx) => (
                      <tr key={rowCls.id} className="border-t border-slate-100 dark:border-slate-800">
                        <td className="py-1.5 pr-2 font-semibold text-slate-700 dark:text-slate-200 truncate max-w-[85px]">
                          {rowCls.shortName}
                        </td>
                        {confusionMatrix.classes.map((colCls, cIdx) => {
                          const val = confusionMatrix.matrix[rIdx]?.[cIdx] || 0;
                          const isDiag = rIdx === cIdx;
                          return (
                            <td key={colCls.id} className="p-1 text-center">
                              <span
                                className={`inline-flex items-center justify-center min-w-[28px] px-1.5 py-0.5 rounded-md font-mono font-bold tabular-nums ${
                                  isDiag
                                    ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                                    : val > 0
                                    ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
                                    : 'bg-slate-50 dark:bg-slate-800 text-slate-400'
                                }`}
                              >
                                {val}
                              </span>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Bite-Sized ML Concept Callouts (Education Guideline §5) */}
          <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 space-y-2.5">
            <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200">
              หลักการ Machine Learning ที่กำลังทดลองอยู่
            </h3>
            <div className="space-y-2 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              <p>
                <strong className="text-slate-900 dark:text-white">1. Epochs &amp; Loss:</strong>{' '}
                ยิ่งฝึกหลายรอบ โมเดลจะปรับค่าน้ำหนักของนิวรอนจนค่า Loss ลดลงและแม่นยำขึ้น แต่ถ้ารอบมากเกินไปกับภาพน้อยอาจจำข้อสอบ (Overfitting)
              </p>
              <p>
                <strong className="text-slate-900 dark:text-white">2. Conv2D Filters:</strong>{' '}
                โครงข่าย CNN สแกนภาพขนาด 32×32 ด้วยแผ่นกรองเพื่อแยกเส้นขอบ รูปทรง และกลุ่มสี ก่อนส่งต่อให้ชั้น Softmax จัดอันดับความน่าจะเป็น
              </p>
              <p>
                <strong className="text-slate-900 dark:text-white">3. Data Balance:</strong>{' '}
                จำนวนภาพแต่ละหมวดควรใกล้เคียงกันและมีมุมมองหลากหลาย เพื่อไม่ให้โมเดลเอนเอียง (Data Bias)
              </p>
            </div>
          </div>

          {/* XP Missions Tracker */}
          <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <Award className="w-4 h-4 text-amber-500" />
                <span>ภารกิจรับแต้ม XP ประจำ Kids AI Studio</span>
              </h3>
              <span className="font-mono text-xs font-bold text-amber-600 dark:text-amber-400 tabular-nums">
                {earnedXpInLab}/{totalLabXp} XP
              </span>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {xpMissionsList.map((m) => {
                const done = combinedClaimedSet.has(m.key);
                return (
                  <div
                    key={m.key}
                    className="py-2.5 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <CheckCircle2
                        className={`w-4 h-4 shrink-0 ${
                          done
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-slate-300 dark:text-slate-600'
                        }`}
                      />
                      <span
                        className={`truncate ${
                          done
                            ? 'text-slate-900 dark:text-slate-100 font-semibold'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {m.title}
                      </span>
                    </div>
                    <span
                      className={`font-mono font-bold tabular-nums shrink-0 ${
                        done
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-amber-600 dark:text-amber-400'
                      }`}
                    >
                      {done ? 'ได้รับแล้ว' : `+${m.xp} XP`}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Confirmation Modal: Clear All Training Data */}
      {showClearAllModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs"
          onClick={() => setShowClearAllModal(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="clear-all-training-modal-title"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl p-6 space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="p-2.5 rounded-xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <h3
                    id="clear-all-training-modal-title"
                    className="text-base font-bold text-slate-900 dark:text-slate-100"
                  >
                    ล้างข้อมูลฝึกสอนทั้งหมด (Clear All Training Data)
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    คุณต้องการล้างสภาพแวดล้อมการฝึกสอนทั้งหมดเพื่อเริ่มต้นโปรเจกต์จำแนกภาพใหม่ใช่หรือไม่? การกระทำนี้ไม่สามารถย้อนกลับได้
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowClearAllModal(false)}
                aria-label="ปิดหน้าต่างยืนยัน"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-1.5 text-xs text-slate-700 dark:text-slate-200">
              <div className="flex items-center justify-between">
                <span>ภาพตัวอย่างฝึกสอนทั้งหมด</span>
                <span className="font-mono font-bold text-rose-600 dark:text-rose-400 tabular-nums">
                  {samples.length} ภาพ (จะถูกลบทั้งหมด)
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span>โมเดล TensorFlow.js และกราฟ Epoch</span>
                <span className="font-mono font-semibold text-slate-600 dark:text-slate-300">
                  {trainedModel
                    ? `มีโมเดล (${trainedModel.architecture.toUpperCase()}) · จะถูกล้าง`
                    : liveEpochMetrics.length > 0
                    ? `${liveEpochMetrics.length} Epochs · จะถูกล้าง`
                    : 'ยังไม่มีโมเดล'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span>ผลทดสอบและภาพตัวอย่างล่าสุด</span>
                <span className="font-mono text-slate-500 dark:text-slate-400">รีเซ็ตกลับค่าเริ่มต้น</span>
              </div>
            </div>

            <label className="flex items-start gap-2.5 p-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer text-xs text-slate-700 dark:text-slate-200">
              <input
                type="checkbox"
                checked={resetClassesOnClear}
                onChange={(e) => setResetClassesOnClear(e.target.checked)}
                className="mt-0.5 rounded accent-indigo-600 cursor-pointer"
              />
              <span>
                <strong className="font-semibold text-slate-900 dark:text-slate-100">
                  ตั้งค่าหมวดหมู่ใหม่เป็น 2 หมวดเริ่มต้น (หมวด A / หมวด B)
                </strong>
                <span className="block text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  เหมาะสำหรับการสร้างโจทย์จำแนกภาพใหม่ตั้งแต่ศูนย์ด้วยตนเอง
                </span>
              </span>
            </label>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  soundEffects.play('click');
                  setShowClearAllModal(false);
                }}
                className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                onClick={handleConfirmClearAllTrainingData}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>ยืนยันล้างข้อมูลทั้งหมด</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
