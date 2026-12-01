import { useState, useEffect, useRef, useCallback } from 'react'
import {
  Atom,
  Clock,
  Sparkles,
  ArrowLeft,
  ArrowRight,
  User,
  Globe,
  Calendar,
  Award,
  Lightbulb,
  CheckCircle2,
  BookMarked,
  ExternalLink,
  ShieldCheck,
  AlertTriangle,
  FlaskConical,
  HelpCircle,
  RotateCcw,
  Compass,
  Layers,
  LayoutList,
  Check,
  Lock,
  Plus,
  Edit3,
  Trash2,
  GraduationCap,
  Eye,
  FileText,
  BarChart3
} from 'lucide-react'
import type { AtomModel, ReferenceItem } from '../../types/atom'
import { ATOM_MODELS } from '../../data/atomModels'
import { RepresentationVisual } from './RepresentationVisual'
import { LEARNING_FLOW_DATA, type ModelLearningGuide } from '../../data/learningFlowData'
import { AtomSimulatorWrapper } from '../simulations/AtomSimulatorWrapper'
import { learningContentService } from '../../services/learningContentService'
import { authService, type UserAccess } from '../../lib'
import { MaterialEditorModal } from '../editor/MaterialEditorModal'
import { DeleteConfirmationModal } from '../editor/DeleteConfirmationModal'
import { RichContentRenderer } from '../editor/RichContentRenderer'
import {
  learningProgressService,
  STAGE_XP_CONFIG,
  TOTAL_MAX_XP,
  type AtomicStageNumber,
  type StudentProgressSummary
} from '../../services/learningProgressService'
import { TeacherMonitoringModal } from '../teacher/TeacherMonitoringModal'
import { BohrStructureSimulator } from '../bohr/BohrStructureSimulator'
import { soundService } from '../../services/soundService'

interface TimelineWorkspaceProps {
  initialModelId?: string
  onBackToHome: () => void
  onNavigateToQuiz: () => void
}

export type LearningStep = 'context' | 'lab' | 'concept' | 'evaluation'

const STEP_ORDER: LearningStep[] = ['context', 'lab', 'concept', 'evaluation']

export function TimelineWorkspace({
  initialModelId,
  onBackToHome,
  onNavigateToQuiz
}: TimelineWorkspaceProps) {
  // Data model dinamis dari learningContentService
  const [atomModels, setAtomModels] = useState<AtomModel[]>(() => learningContentService.getAtomModels())

  // Sesi Autentikasi Pengguna & Mode Hak Akses (Guru vs Siswa)
  const [userAccess, setUserAccess] = useState<UserAccess>(() => authService.getAccess())

  // Active model state
  const [selectedModel, setSelectedModel] = useState<AtomModel>(() => {
    const models = learningContentService.getAtomModels()
    if (initialModelId) {
      const found = models.find((m) => m.id === initialModelId)
      if (found) return found
    }
    return models[0] || ATOM_MODELS[0]
  })

  // State Editor & Hapus Materi untuk Guru (CRUD)
  const [isEditorOpen, setIsEditorOpen] = useState(false)
  const [modelToEdit, setModelToEdit] = useState<AtomModel | null>(null)
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [actionSuccessMessage, setActionSuccessMessage] = useState<string | null>(null)

  // Sistem Poin Belajar (XP) Khusus Mode Siswa
  const [studentProgress, setStudentProgress] = useState<StudentProgressSummary>(() =>
    learningProgressService.loadCurrentProgress()
  )
  const [xpToast, setXpToast] = useState<{
    id: number
    points: number
    title: string
    subtitle: string
  } | null>(null)
  const [isMonitoringModalOpen, setIsMonitoringModalOpen] = useState(false)
  const toastTimerRef = useRef<number | null>(null)
  const toastCounterRef = useRef<number>(0)

  const showXpToast = (points: number, title: string, subtitle: string) => {
    toastCounterRef.current += 1
    setXpToast({ id: toastCounterRef.current, points, title, subtitle })
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current)
    }
    toastTimerRef.current = window.setTimeout(() => {
      setXpToast(null)
    }, 3500)
  }

  // Listener untuk perubahan data materi, status autentikasi, dan poin belajar
  useEffect(() => {
    const unsubModels = learningContentService.subscribeModels((updated) => {
      setAtomModels(updated)
      setSelectedModel((prev) => {
        const found = updated.find((m) => m.id === prev.id)
        return found || updated[0] || ATOM_MODELS[0]
      })
    })

    const unsubAuth = authService.onAuthStateChanged((access) => {
      setUserAccess(access)
    })

    const unsubXP = learningProgressService.subscribe((updated) => {
      setStudentProgress(updated)
    })

    return () => {
      unsubModels()
      unsubAuth()
      unsubXP()
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current)
      }
    }
  }, [])

  const isTeacher = userAccess.role === 'teacher' || userAccess.role === 'admin'

  // Mode: Guided sequential flow (default & best for students) vs Split view
  const [viewMode, setViewMode] = useState<'guided' | 'split'>('guided')

  // In guided mode: active step (1 to 4)
  const [currentStep, setCurrentStep] = useState<LearningStep>('context')

  // Track which model indices are unlocked (index-based, Democritus = 0 is always unlocked)
  const [unlockedModelIndex, setUnlockedModelIndex] = useState<number>(() => {
    let maxUnlocked = 0
    const models = learningContentService.getAtomModels()
    for (let i = 0; i < models.length - 1; i++) {
      if (learningProgressService.isStageCompleted(models[i].id, 4)) {
        maxUnlocked = Math.max(maxUnlocked, i + 1)
      } else {
        break
      }
    }
    return maxUnlocked
  })

  // In split mode: active tab on theory side
  const [splitTab, setSplitTab] = useState<'scientist' | 'overview' | 'rules' | 'representations' | 'references'>('scientist')

  // Mini checkpoint state for current model (support 5 interactive questions)
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState<number>(0)
  const [selectedOption, setSelectedOption] = useState<number | null>(null)
  const [isAnswerSubmitted, setIsAnswerSubmitted] = useState<boolean>(false)
  const [showHint, setShowHint] = useState<boolean>(false)
  const [quizScore, setQuizScore] = useState<number>(0)
  const [answeredQuestions, setAnsweredQuestions] = useState<Record<number, { chosen: number; isCorrect: boolean }>>({})

  // Reference modal for current model
  const [showReferenceModal, setShowReferenceModal] = useState<boolean>(false)

  // === Gated XP: Lab completion state (Stage 2) ===
  const [localLabCompleted, setLocalLabCompleted] = useState<Record<string, boolean>>({})
  const isLabCompleted = Boolean(
    learningProgressService.isStageCompleted(selectedModel.id, 2) || localLabCompleted[selectedModel.id]
  )

  // === Gated XP: Comprehension dialog (Stages 1 & 3) ===
  const [showComprehensionDialog, setShowComprehensionDialog] = useState<{
    stage: 1 | 3
    onConfirm: () => void
  } | null>(null)

  const handleSelectModel = (model: AtomModel) => {
    setSelectedModel(model)
    setCurrentQuestionIndex(0)
    setSelectedOption(null)
    setIsAnswerSubmitted(false)
    setShowHint(false)
    setQuizScore(0)
    setAnsweredQuestions({})
    setCurrentStep('context')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  // Get pedagogical guide data for active model
  const guideData: ModelLearningGuide =
    LEARNING_FLOW_DATA[selectedModel.id] || LEARNING_FLOW_DATA.dalton

  const currentModelIndex = atomModels.findIndex((m) => m.id === selectedModel.id)
  const isFirstModel = currentModelIndex <= 0
  const isLastModel = currentModelIndex >= atomModels.length - 1
  const prevModel = !isFirstModel ? atomModels[currentModelIndex - 1] : null
  const nextModel = !isLastModel ? atomModels[currentModelIndex + 1] : null

  // Helper: get index of a step in STEP_ORDER
  const getStepIndex = (step: LearningStep): number => STEP_ORDER.indexOf(step)

  // Check if a step is accessible (sequential lock: step 0 always accessible, step N accessible if previous stage completed)
  // KETENTUAN KHUSUS: Mode Guru TIDAK dikenai Lock Materi dan bebas melompat ke langkah manapun!
  const isStepAccessible = (step: LearningStep): boolean => {
    if (isTeacher) return true
    const stepIdx = getStepIndex(step)
    if (stepIdx <= 0) return true
    // Tahap 2 terbuka jika Tahap 1 selesai, Tahap 3 terbuka jika Tahap 2 selesai, Tahap 4 terbuka jika Tahap 3 selesai
    const prevStageNumber = stepIdx as AtomicStageNumber
    return learningProgressService.isStageCompleted(selectedModel.id, prevStageNumber)
  }

  // Check if a step was already completed (awarded)
  const isStepCompleted = (step: LearningStep): boolean => {
    const stageNumber = (getStepIndex(step) + 1) as AtomicStageNumber
    return learningProgressService.isStageCompleted(selectedModel.id, stageNumber)
  }

  const handleStepChange = (step: LearningStep) => {
    if (!isStepAccessible(step)) return // block locked steps
    setCurrentStep(step)
    const element = document.getElementById('step-content-anchor')
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }

  const handleNextStep = () => {
    const advanceToStep = (nextStep: LearningStep) => {
      setCurrentStep(nextStep)
      const element = document.getElementById('step-content-anchor')
      if (element) {
        element.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }
    }

    if (currentStep === 'context') {
      // Stage 1: show comprehension dialog if not yet completed; skip if already done
      if (!isTeacher && !learningProgressService.isStageCompleted(selectedModel.id, 1)) {
        setShowComprehensionDialog({
          stage: 1,
          onConfirm: () => {
            setShowComprehensionDialog(null)
            const res = learningProgressService.awardStagePoints(selectedModel.id, 1, selectedModel.name)
            if (res.added) {
              showXpToast(res.pointsEarned, 'Tahap 1 Tuntas!', `+${res.pointsEarned} Poin Eksplorasi: Latar Belakang & Tokoh (${selectedModel.name})`)
            }
            advanceToStep('lab')
          }
        })
      } else {
        advanceToStep('lab')
      }
    } else if (currentStep === 'lab') {
      // Stage 2: blocked until lab completed (teacher always bypasses)
      if (!isTeacher && !isLabCompleted) return
      advanceToStep('concept')
    } else if (currentStep === 'concept') {
      // Stage 3: show comprehension dialog if not yet completed; skip if already done
      if (!isTeacher && !learningProgressService.isStageCompleted(selectedModel.id, 3)) {
        setShowComprehensionDialog({
          stage: 3,
          onConfirm: () => {
            setShowComprehensionDialog(null)
            const res = learningProgressService.awardStagePoints(selectedModel.id, 3, selectedModel.name)
            if (res.added) {
              showXpToast(res.pointsEarned, 'Tahap 3 Tuntas!', `+${res.pointsEarned} Poin Eksplorasi: Konsep & Aturan Kimia (${selectedModel.name})`)
            }
            advanceToStep('evaluation')
          }
        })
      } else {
        advanceToStep('evaluation')
      }
    }
  }

  // Callback from simulator when all mandatory lab actions are completed
  const handleLabComplete = useCallback(() => {
    setLocalLabCompleted(prev => ({ ...prev, [selectedModel.id]: true }))
    const res = learningProgressService.awardStagePoints(selectedModel.id, 2, selectedModel.name)
    if (res.added) {
      showXpToast(res.pointsEarned, 'Tahap 2 Tuntas!', `+${res.pointsEarned} Poin Eksplorasi: Laboratorium Interaktif (${selectedModel.name})`)
    }
  }, [selectedModel])

  const handlePrevStep = () => {
    if (currentStep === 'evaluation') handleStepChange('concept')
    else if (currentStep === 'concept') handleStepChange('lab')
    else if (currentStep === 'lab') handleStepChange('context')
  }

  const handleGoToNextModel = () => {
    // Stage 4 XP is awarded only on correct answer (in handleAnswerSubmit).
    // This button navigates to next model if unlocked.
    if (nextModel && (isTeacher || isCurrentModelCompleted())) {
      const nextModelIdx = currentModelIndex + 1
      setUnlockedModelIndex(prev => Math.max(prev, nextModelIdx))
      handleSelectModel(nextModel)
    }
  }

  const handleGoToPrevModel = () => {
    if (prevModel) {
      handleSelectModel(prevModel)
    }
  }

  // Check if a model (by index) is unlocked/accessible
  // Model idx is unlocked if previous model completed Stage 4 or within unlockedModelIndex
  // KETENTUAN KHUSUS: Mode Guru TIDAK dikenai pembatasan Lock Materi!
  const isModelUnlocked = (idx: number): boolean => {
    if (isTeacher) return true
    if (idx === 0) return true
    const prev = atomModels[idx - 1]
    if (prev && learningProgressService.isStageCompleted(prev.id, 4)) {
      return true
    }
    return idx <= unlockedModelIndex
  }

  // Check if the current model's evaluation step is completed (Stage 4 done)
  const isCurrentModelCompleted = (): boolean => {
    if (isTeacher) return true
    return learningProgressService.isStageCompleted(selectedModel.id, 4)
  }

  // ==========================================
  // HANDLER CRUD MATERI UNTUK MODE GURU
  // ==========================================
  const handleOpenCreateModal = () => {
    setModelToEdit(null)
    setIsEditorOpen(true)
  }

  const handleOpenEditModal = () => {
    setModelToEdit(selectedModel)
    setIsEditorOpen(true)
  }

  const handleSaveModel = (savedModel: AtomModel) => {
    learningContentService.saveAtomModel(savedModel)
    setSelectedModel(savedModel)
    setActionSuccessMessage(`Materi "${savedModel.name}" berhasil disimpan!`)
    setTimeout(() => setActionSuccessMessage(null), 3500)
  }

  const handleConfirmDelete = () => {
    setIsDeleting(true)
    const result = learningContentService.deleteAtomModel(selectedModel.id)
    setIsDeleting(false)
    setIsDeleteModalOpen(false)

    if (result.success) {
      const remaining = learningContentService.getAtomModels()
      setSelectedModel(remaining[0] || ATOM_MODELS[0])
      setActionSuccessMessage('Materi berhasil dihapus dari garis waktu.')
      setTimeout(() => setActionSuccessMessage(null), 3500)
    } else {
      alert(result.error || 'Gagal menghapus materi.')
    }
  }

  const handleResetDefaultModels = () => {
    if (window.confirm('Kembalikan seluruh materi pembelajaran ke standar bawaan kurikulum?')) {
      learningContentService.resetAtomModelsToDefault()
      setActionSuccessMessage('Materi berhasil direset ke standar kurikulum bawaan.')
      setTimeout(() => setActionSuccessMessage(null), 3500)
    }
  }

  const stepsList = [
    {
      id: 'context' as LearningStep,
      number: 1,
      title: 'Latar Belakang & Tokoh',
      subtitle: 'Siapa & Masalah Sejarah',
      icon: User
    },
    {
      id: 'lab' as LearningStep,
      number: 2,
      title: 'Laboratorium Interaktif',
      subtitle: 'Eksperimen Pembuktian',
      icon: FlaskConical
    },
    {
      id: 'concept' as LearningStep,
      number: 3,
      title: 'Konsep & Aturan Kimia',
      subtitle: 'Postulat & Analogi Model',
      icon: Atom
    },
    {
      id: 'evaluation' as LearningStep,
      number: 4,
      title: 'Keterbatasan & Refleksi',
      subtitle: 'Evaluasi & Jembatan Lanjut',
      icon: HelpCircle
    }
  ]

  return (
    <div className="flex flex-col gap-6 w-full animate-fade-in pb-12">
      
      {/* ── Top Bar: Back to Home + Breadcrumb & Reference button ──────────────── */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200">
        <div className="flex items-center gap-3 flex-wrap">
          <button
            onClick={onBackToHome}
            className="px-4 py-2 rounded-xl bg-white hover:bg-slate-100 text-slate-800 font-bold text-xs transition border border-slate-200 flex items-center gap-2 shadow-xs cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 text-indigo-600" />
            <span>Kembali ke Beranda</span>
          </button>

          {/* Badge Poin Belajar Siswa (XP) Lengkap dengan Progress Bar Kecil (Khusus Mode Siswa / Pratinjau) */}
          {(!isTeacher || authService.getPreviewRole() === 'student') && (
            <div
              className="flex items-center gap-2.5 bg-gradient-to-r from-amber-50 via-amber-100/70 to-yellow-50 border border-amber-300 px-3.5 py-1.5 rounded-2xl shadow-2xs"
              title={`Total Poin Belajar Anda: ${studentProgress.totalXP} dari ${TOTAL_MAX_XP} XP (${Math.round((studentProgress.totalXP / TOTAL_MAX_XP) * 100)}%)`}
            >
              <div className="w-6 h-6 rounded-lg bg-gradient-to-tr from-amber-500 to-yellow-400 text-slate-950 font-black text-xs flex items-center justify-center shadow-xs">
                ⚡
              </div>
              <div className="flex flex-col">
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-amber-900">
                    Poin Belajar:
                  </span>
                  <span className="text-xs font-black font-mono text-slate-900">
                    {studentProgress.totalXP} / {TOTAL_MAX_XP} XP
                  </span>
                </div>
                {/* Progress bar kecil */}
                <div className="w-28 sm:w-36 h-1.5 bg-amber-200/80 rounded-full overflow-hidden mt-0.5">
                  <div
                    className="h-full bg-gradient-to-r from-amber-500 to-yellow-500 transition-all duration-500 rounded-full"
                    style={{
                      width: `${Math.min(100, (studentProgress.totalXP / TOTAL_MAX_XP) * 100)}%`,
                    }}
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => setShowReferenceModal(true)}
            className="px-3.5 py-1.5 rounded-xl bg-white hover:bg-slate-50 text-slate-700 font-bold text-xs transition border border-slate-200 flex items-center gap-1.5 shadow-xs cursor-pointer"
            title="Lihat Rujukan & Daftar Pustaka Model Ini"
          >
            <BookMarked className="w-3.5 h-3.5 text-indigo-600" />
            <span>Rujukan Akademik ({selectedModel.references.length})</span>
          </button>

          {/* Mode Switcher */}
          <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs font-bold">
            <button
              onClick={() => setViewMode('guided')}
              className={`px-3 py-1.5 rounded-lg transition flex items-center gap-1.5 cursor-pointer ${
                viewMode === 'guided'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
              title="Alur Pembahasan Runtut Bertahap (Direkomendasikan)"
            >
              <LayoutList className="w-3.5 h-3.5" />
              <span>Alur Runtut (Terbimbing)</span>
            </button>
            <button
              onClick={() => setViewMode('split')}
              className={`px-3 py-1.5 rounded-lg transition flex items-center gap-1.5 cursor-pointer ${
                viewMode === 'split'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
              title="Tampilkan Materi dan Lab Berdampingan"
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Berdampingan</span>
            </button>
          </div>
        </div>
      </div>

      {/* ── Garis Waktu Perkembangan Model Atom (Urutan Kronologis) ────────────── */}
      <section className="flex flex-col gap-3">
        
        {/* Guru Action Bar (CRUD Materi Pembelajaran) */}
        {isTeacher && (
          <div className="p-3.5 bg-gradient-to-r from-indigo-900 via-indigo-800 to-purple-900 text-white rounded-3xl shadow-md border border-indigo-700/60 flex flex-wrap items-center justify-between gap-3 animate-fade-in">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-white/10 border border-white/20 flex items-center justify-center text-amber-300">
                <GraduationCap className="w-4 h-4" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-extrabold text-xs tracking-tight">Mode Guru Aktif</span>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 text-[10px] font-bold">
                    Lock Materi Nonaktif
                  </span>
                </div>
                <p className="text-[11px] text-indigo-200">
                  Akses penuh terbuka. Anda dapat mengedit, menambah, atau menghapus materi pembelajaran secara mandiri.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => setIsMonitoringModalOpen(true)}
                className="px-3.5 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs shadow-md shadow-amber-400/20 flex items-center gap-1.5 cursor-pointer transition active:scale-98"
                title="Buka panel pemantauan rekapitulasi poin eksplorasi dan skor kuis siswa"
              >
                <BarChart3 className="w-3.5 h-3.5" />
                <span>Pantau Poin Siswa (0–600 XP)</span>
              </button>

              <button
                type="button"
                onClick={handleOpenCreateModal}
                className="px-3.5 py-1.5 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white font-bold text-xs shadow-xs flex items-center gap-1.5 cursor-pointer transition active:scale-98"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Tambah Materi Baru</span>
              </button>

              <button
                type="button"
                onClick={handleOpenEditModal}
                className="px-3.5 py-1.5 rounded-xl bg-white text-indigo-900 hover:bg-indigo-50 font-bold text-xs shadow-xs flex items-center gap-1.5 cursor-pointer transition active:scale-98"
              >
                <Edit3 className="w-3.5 h-3.5 text-indigo-700" />
                <span>Edit Materi Ini</span>
              </button>

              <button
                type="button"
                onClick={() => setIsDeleteModalOpen(true)}
                disabled={atomModels.length <= 1}
                className="px-3 py-1.5 rounded-xl bg-rose-500/80 hover:bg-rose-600 disabled:opacity-40 text-white font-bold text-xs flex items-center gap-1 cursor-pointer transition active:scale-98"
                title="Hapus materi saat ini"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Hapus</span>
              </button>

              <button
                type="button"
                onClick={handleResetDefaultModels}
                className="px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-indigo-200 hover:text-white font-bold text-xs flex items-center gap-1 cursor-pointer transition"
                title="Reset materi ke standar bawaan"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Reset</span>
              </button>
            </div>
          </div>
        )}

        {/* Notifikasi Aksi Berhasil */}
        {actionSuccessMessage && (
          <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold rounded-2xl flex items-center gap-2 animate-fade-in">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{actionSuccessMessage}</span>
          </div>
        )}

        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xs font-black uppercase tracking-wider text-slate-500 flex items-center gap-2">
              <Clock className="w-4 h-4 text-indigo-600" /> Garis Waktu Perkembangan Model Atom
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Urutan perkembangan teori sains dari masa ke masa • Model ke-{currentModelIndex + 1} dari {atomModels.length}
            </p>
          </div>
          <span className="hidden sm:inline-block text-[11px] font-bold text-indigo-700 bg-indigo-50 px-2.5 py-1 rounded-lg border border-indigo-200">
            Fase E • Kimia SMA
          </span>
        </div>

        {/* Models Horizontal Sequence Bar */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {atomModels.map((model, idx) => {
            const isSelected = selectedModel.id === model.id
            const isModelDone = learningProgressService.isStageCompleted(model.id, 4)
            const unlocked = isModelUnlocked(idx)

            return (
              <button
                key={model.id}
                onClick={() => { if (unlocked) handleSelectModel(model) }}
                disabled={!unlocked}
                title={!unlocked ? `Selesaikan evaluasi model sebelumnya terlebih dahulu untuk membuka model ini` : undefined}
                className={`relative p-3 rounded-2xl text-left transition-all duration-200 border flex flex-col justify-between h-28 shadow-xs ${
                  !unlocked
                    ? 'bg-slate-100 border-slate-200 cursor-not-allowed opacity-70'
                    : isSelected
                    ? `${model.theme.bgLight} ${model.theme.activeRing} shadow-md scale-102 cursor-pointer`
                    : 'bg-white border-slate-200 hover:bg-slate-50 hover:border-slate-300 cursor-pointer'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`text-[10px] font-mono px-2 py-0.5 rounded-md font-bold flex items-center gap-1 ${
                      isSelected
                        ? model.theme.badgeBg
                        : isModelDone
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : !unlocked
                        ? 'bg-slate-200 text-slate-500'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {isModelDone && <Check className="w-2.5 h-2.5 text-emerald-600" />}
                    {!unlocked && <Lock className="w-2.5 h-2.5" />}
                    {idx + 1}. {model.period}
                  </span>
                  {isSelected && (
                    <span
                      className={`w-2.5 h-2.5 rounded-full bg-gradient-to-tr ${model.theme.gradient} animate-pulse`}
                    />
                  )}
                  {!unlocked && !isSelected && (
                    <Lock className="w-3.5 h-3.5 text-slate-400" />
                  )}
                </div>

                <div className="flex items-center gap-2 my-1">
                  <div className="relative shrink-0">
                    <img
                      src={model.scientistProfile.avatarUrl}
                      alt={model.scientist}
                      className={`w-7 h-7 rounded-full object-cover border border-white shadow-xs shrink-0 ${!unlocked ? 'grayscale opacity-60' : ''}`}
                    />
                    {!unlocked && (
                      <div className="absolute inset-0 flex items-center justify-center rounded-full bg-slate-800/40">
                        <Lock className="w-3 h-3 text-white" />
                      </div>
                    )}
                  </div>
                  <div className="min-w-0">
                    <h3
                      className={`font-black text-xs truncate ${
                        isSelected ? model.theme.textColor : !unlocked ? 'text-slate-400' : 'text-slate-800'
                      }`}
                    >
                      {model.scientist}
                    </h3>
                  </div>
                </div>

                <p className={`text-[10px] truncate font-medium ${!unlocked ? 'text-slate-400' : 'text-slate-500'}`}>{model.name}</p>

                {/* Lock overlay label */}
                {!unlocked && (
                  <div className="absolute bottom-2 right-2">
                    <span className="text-[9px] font-bold text-slate-400 bg-slate-200 px-1.5 py-0.5 rounded-md">Terkunci</span>
                  </div>
                )}
              </button>
            )
          })}
        </div>

        {/* Benang Merah Evolusi (Connecting Thread) */}
        <div className="p-3 rounded-2xl bg-gradient-to-r from-indigo-50/80 via-white to-sky-50/80 border border-indigo-100 flex flex-wrap items-center gap-3 text-xs shadow-2xs">
          <div className="w-7 h-7 rounded-xl bg-indigo-600 text-white flex items-center justify-center font-black shrink-0 text-xs">
            {currentModelIndex + 1}
          </div>
          <div className="flex-1 min-w-0">
            <span className="font-bold text-indigo-950">
              {selectedModel.name} ({selectedModel.period})
            </span>
            <span className="text-slate-600 ml-1.5 hidden md:inline">
              — {selectedModel.summary}
            </span>
            {!isLastModel && !isCurrentModelCompleted() && (
              <div className="flex items-center gap-1 mt-0.5">
                <Lock className="w-3 h-3 text-amber-600 shrink-0" />
                <span className="text-amber-700 font-medium text-[10px]">Selesaikan Tahap 4 (Evaluasi) untuk membuka model selanjutnya</span>
              </div>
            )}
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={handleGoToPrevModel}
              disabled={isFirstModel}
              className="px-2 py-1 rounded-lg bg-white border border-slate-200 text-slate-700 font-bold text-xs disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-50 cursor-pointer"
              title="Model Sebelumnya"
            >
              ← Prev
            </button>
            <button
              onClick={handleGoToNextModel}
              disabled={isLastModel || !isCurrentModelCompleted()}
              className="px-2.5 py-1 rounded-lg bg-indigo-600 text-white font-bold text-xs disabled:opacity-40 disabled:cursor-not-allowed hover:bg-indigo-700 cursor-pointer shadow-xs flex items-center gap-1"
              title={!isCurrentModelCompleted() ? 'Selesaikan Tahap 4 (Evaluasi) terlebih dahulu' : 'Model Berikutnya'}
            >
              {!isCurrentModelCompleted() && !isLastModel && <Lock className="w-3 h-3" />}
              Next →
            </button>
          </div>
        </div>
      </section>

      <div id="step-content-anchor" />

      {/* ═════════════════════════════════════════════════════════════════════════ */}
      {/* MODE 1: ALUR TERBIMBING RUNTUT (TIDAK BERTUMPUK 1 LAYAR)                  */}
      {/* ═════════════════════════════════════════════════════════════════════════ */}
      {viewMode === 'guided' && (
        <div className="flex flex-col gap-6 w-full animate-fade-in">
          
          {/* 4-Step Stepper Header */}
          <div className="bg-white border border-slate-200 rounded-3xl p-3 md:p-4 shadow-xs">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
              {stepsList.map((step) => {
                const isActive = currentStep === step.id
                const accessible = isStepAccessible(step.id)
                const completed = isStepCompleted(step.id)
                const StepIcon = step.icon

                return (
                  <button
                    key={step.id}
                    onClick={() => { if (accessible) handleStepChange(step.id) }}
                    disabled={!accessible}
                    title={!accessible ? `Selesaikan tahap sebelumnya terlebih dahulu` : undefined}
                    className={`p-3 rounded-2xl text-left transition-all border flex items-center gap-3 ${
                      isActive
                        ? 'bg-indigo-600 text-white border-indigo-600 shadow-md shadow-indigo-600/20 cursor-pointer'
                        : accessible
                        ? 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100 hover:border-slate-300 cursor-pointer'
                        : 'bg-slate-50 border-slate-200 text-slate-400 cursor-not-allowed opacity-60'
                    }`}
                  >
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center font-black text-sm shrink-0 ${
                        isActive
                          ? 'bg-white text-indigo-700 shadow-xs'
                          : completed
                          ? 'bg-emerald-50 border border-emerald-200 text-emerald-600'
                          : accessible
                          ? 'bg-white border border-slate-200 text-slate-700'
                          : 'bg-slate-100 border border-slate-200 text-slate-400'
                      }`}
                    >
                      {completed && !isActive ? (
                        <Check className="w-4 h-4 text-emerald-500" />
                      ) : !accessible ? (
                        <Lock className="w-4 h-4" />
                      ) : (
                        <StepIcon className="w-4 h-4" />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span
                          className={`text-[10px] font-mono font-bold px-1.5 py-0.2 rounded-md ${
                            isActive
                              ? 'bg-indigo-500 text-white'
                              : completed
                              ? 'bg-emerald-100 text-emerald-700'
                              : 'bg-slate-200 text-slate-600'
                          }`}
                        >
                          Tahap {step.number}
                        </span>

                        {/* XP Badge per Tahap */}
                        <span
                          className={`text-[9px] font-mono font-bold px-1.5 py-0.2 rounded-md ${
                            learningProgressService.isStageCompleted(
                              selectedModel.id,
                              step.number as AtomicStageNumber
                            )
                              ? isActive
                                ? 'bg-emerald-400 text-slate-950 font-black'
                                : 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                              : isActive
                              ? 'bg-amber-400 text-slate-950 font-black'
                              : 'bg-amber-100 text-amber-900 border border-amber-200'
                          }`}
                        >
                          {learningProgressService.isStageCompleted(
                            selectedModel.id,
                            step.number as AtomicStageNumber
                          )
                            ? `✓ +${STAGE_XP_CONFIG[step.number as AtomicStageNumber].points} XP`
                            : `+${STAGE_XP_CONFIG[step.number as AtomicStageNumber].points} XP`}
                        </span>

                        {!accessible && (
                          <span className="text-[9px] font-bold text-slate-400 bg-slate-200 px-1 py-0.5 rounded">Terkunci</span>
                        )}
                      </div>
                      <h4 className="font-black text-xs md:text-sm truncate mt-0.5">
                        {step.title}
                      </h4>
                      <p
                        className={`text-[11px] truncate font-medium ${
                          isActive ? 'text-indigo-100' : 'text-slate-500'
                        }`}
                      >
                        {step.subtitle}
                      </p>
                    </div>
                  </button>
                )
              })}
            </div>
          </div>

          {/* ── STEP 1: LATAR BELAKANG & TOKOH PENEMU ─────────────────────────── */}
          {currentStep === 'context' && (
            <div className="flex flex-col gap-6 animate-fade-in">
              {/* Context / Problem Banner */}
              <div className="p-6 rounded-3xl bg-gradient-to-br from-amber-50/90 via-white to-orange-50/70 border-2 border-amber-200 shadow-sm flex flex-col gap-3">
                <div className="flex items-center gap-2">
                  <span className="w-8 h-8 rounded-xl bg-amber-500 text-white flex items-center justify-center font-bold text-sm shadow-xs">
                    ?
                  </span>
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-amber-800">
                      Teka-teki Ilmiah &amp; Masalah Sejarah
                    </span>
                    <h3 className="text-base sm:text-lg font-black text-slate-900">
                      {guideData.investigationQuestion}
                    </h3>
                  </div>
                </div>

                <p className="text-xs sm:text-sm text-slate-700 leading-relaxed font-medium pl-10">
                  {guideData.historicalProblem}
                </p>
              </div>

              {/* Scientist Profile Card */}
              <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm flex flex-col gap-5">
                <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5 pb-5 border-b border-slate-100">
                  <div className="relative shrink-0">
                    <img
                      src={selectedModel.scientistProfile.avatarUrl}
                      alt={selectedModel.scientistProfile.fullName}
                      className="w-28 h-36 object-cover rounded-2xl border-2 border-white shadow-md ring-2 ring-indigo-200"
                    />
                    <span className="absolute -bottom-2 -right-2 w-8 h-8 rounded-full bg-indigo-600 text-white flex items-center justify-center text-sm shadow-xs">
                      🔬
                    </span>
                  </div>

                  <div className="flex-1 text-center sm:text-left">
                    <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 mb-2">
                      <span className="px-3 py-1 rounded-full text-xs font-bold bg-indigo-100 text-indigo-800 border border-indigo-200 flex items-center gap-1">
                        <Globe className="w-3.5 h-3.5 text-indigo-600" />
                        {selectedModel.scientistProfile.nationality}
                      </span>
                      <span className="px-3 py-1 rounded-full text-xs font-mono font-bold bg-slate-100 text-slate-700 border border-slate-200 flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-slate-500" />
                        {selectedModel.scientistProfile.lifespan}
                      </span>
                      <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${selectedModel.theme.badgeBg}`}>
                        Periode: {selectedModel.period}
                      </span>
                    </div>

                    <h3 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                      {selectedModel.scientistProfile.fullName}
                    </h3>
                    <p className="text-xs sm:text-sm font-bold text-indigo-600 mt-1 mb-3">
                      {selectedModel.scientistProfile.title}
                    </p>

                    <p className="text-xs sm:text-sm text-slate-700 leading-relaxed font-medium">
                      {selectedModel.scientistProfile.bio}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="p-4 rounded-2xl bg-emerald-50/80 border border-emerald-200 flex flex-col gap-1.5 shadow-2xs">
                    <h4 className="text-xs font-bold uppercase text-emerald-800 tracking-wider flex items-center gap-1.5">
                      <Award className="w-4 h-4 text-emerald-600" /> Kontribusi Utama Terhadap Sains
                    </h4>
                    <p className="text-xs sm:text-sm text-emerald-950 font-medium leading-relaxed">
                      {selectedModel.scientistProfile.keyContribution}
                    </p>
                  </div>

                  <div className="p-4 rounded-2xl bg-amber-50/80 border border-amber-200 flex flex-col gap-1.5 shadow-2xs">
                    <h4 className="text-xs font-bold uppercase text-amber-800 tracking-wider flex items-center gap-1.5">
                      <Lightbulb className="w-4 h-4 text-amber-600" /> Fakta Unik Tokoh
                    </h4>
                    <p className="text-xs sm:text-sm text-amber-950 font-medium leading-relaxed">
                      {selectedModel.scientistProfile.funFact}
                    </p>
                  </div>
                </div>
              </div>

              {/* Step Navigation Bottom Bar */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-4 bg-white border border-slate-200 rounded-2xl shadow-xs">
                <span className="text-xs text-slate-500 font-medium">
                  Langkah 1 Selesai • Lanjutkan ke laboratorium untuk membuktikan eksperimennya
                </span>

                <button
                  onClick={handleNextStep}
                  className="w-full sm:w-auto px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs sm:text-sm transition flex items-center justify-center gap-2 shadow-md shadow-indigo-600/25 cursor-pointer"
                >
                  <span>Lanjut ke Tahap 2: Laboratorium Interaktif</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* ── STEP 2: LABORATORIUM INTERAKTIF (LAYAR PENUH & TERARAH) ───────── */}
          {currentStep === 'lab' && (
            <div className="flex flex-col gap-6 animate-fade-in">
              {/* Lab Mission & Inquiry Guide */}
              <div className="p-5 rounded-3xl bg-indigo-50/80 border border-indigo-200 shadow-xs flex flex-col gap-4">
                <div className="flex items-center justify-between flex-wrap gap-2 pb-3 border-b border-indigo-100">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center font-bold">
                      <FlaskConical className="w-4 h-4" />
                    </div>
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-700">
                        Panduan Misi Praktikum Virtual
                      </span>
                      <h3 className="text-sm sm:text-base font-black text-slate-900">
                        {guideData.labGuide.objective}
                      </h3>
                    </div>
                  </div>

                  <span className="text-[11px] font-bold text-indigo-700 bg-white px-3 py-1 rounded-full border border-indigo-200">
                    Eksperimen Mandiri Siswa
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Instructions for student */}
                  <div className="p-3.5 rounded-2xl bg-white border border-indigo-100 flex flex-col gap-2">
                    <h4 className="text-xs font-bold text-slate-800 uppercase flex items-center gap-1.5">
                      🧪 <span>Langkah yang Harus Kamu Coba:</span>
                    </h4>
                    <ol className="space-y-1.5 text-xs text-slate-700 font-medium list-decimal list-inside pl-1">
                      {guideData.labGuide.steps.map((step, idx) => (
                        <li key={idx} className="leading-relaxed">
                          {step}
                        </li>
                      ))}
                    </ol>
                  </div>

                  {/* Observations to look for */}
                  <div className="p-3.5 rounded-2xl bg-white border border-indigo-100 flex flex-col gap-2">
                    <h4 className="text-xs font-bold text-emerald-800 uppercase flex items-center gap-1.5">
                      🔍 <span>Fenomena Kunci yang Harus Diamati:</span>
                    </h4>
                    <ul className="space-y-1.5 text-xs text-slate-700 font-medium list-disc list-inside pl-1">
                      {guideData.labGuide.keyObservations.map((obs, idx) => (
                        <li key={idx} className="leading-relaxed">
                          {obs}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>

              {/* Spacious Interactive Laboratory Container (Full Width, No Cramming!) */}
              <div className="bg-white border-2 border-slate-200 rounded-3xl p-5 md:p-8 shadow-sm">
                <AtomSimulatorWrapper
                  model={selectedModel}
                  onLabComplete={handleLabComplete}
                  isLabCompleted={isLabCompleted}
                />
              </div>

              {/* Lab Completion Status Bar */}
              {!isTeacher && (
                <div className={`flex items-center gap-3 p-3 rounded-2xl border text-xs font-bold transition-all ${
                  isLabCompleted
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-amber-50 border-amber-200 text-amber-800'
                }`}>
                  {isLabCompleted ? (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>✅ Semua aksi wajib laboratorium selesai! Kamu mendapat <strong>+35 XP</strong>. Tombol Lanjut terbuka.</span>
                    </>
                  ) : (
                    <>
                      <Lock className="w-4 h-4 text-amber-600 shrink-0 animate-pulse" />
                      <span>🔒 Selesaikan seluruh aksi wajib di laboratorium di atas untuk membuka Tahap 3 dan mendapat <strong>+35 XP</strong>.</span>
                    </>
                  )}
                </div>
              )}

              {/* Lab Conclusion Card */}
              <div className="p-5 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-start gap-3.5 shadow-xs">
                <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0 mt-0.5 font-bold">
                  ✓
                </div>
                <div>
                  <h4 className="text-xs font-black uppercase tracking-wider text-emerald-900">
                    Temuan Kunci dari Laboratorium:
                  </h4>
                  <p className="text-xs sm:text-sm text-emerald-950 font-medium mt-1 leading-relaxed">
                    {guideData.labGuide.coreDiscovery}
                  </p>
                </div>
              </div>

              {/* Step Navigation Bottom Bar */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-4 bg-white border border-slate-200 rounded-2xl shadow-xs">
                <button
                  onClick={handlePrevStep}
                  className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs sm:text-sm transition flex items-center justify-center gap-2 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Kembali ke Tahap 1 (Tokoh)</span>
                </button>

                <button
                  onClick={handleNextStep}
                  disabled={!isTeacher && !isLabCompleted}
                  className={`w-full sm:w-auto px-6 py-3 rounded-xl font-black text-xs sm:text-sm transition flex items-center justify-center gap-2 shadow-md ${
                    !isTeacher && !isLabCompleted
                      ? 'bg-slate-200 text-slate-500 cursor-not-allowed shadow-none'
                      : 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-indigo-600/25 cursor-pointer'
                  }`}
                  title={!isTeacher && !isLabCompleted ? 'Selesaikan semua aksi wajib di laboratorium terlebih dahulu' : undefined}
                >
                  {!isTeacher && !isLabCompleted && <Lock className="w-4 h-4" />}
                  <span>Lanjut ke Tahap 3: Konsep Model &amp; Aturan Kimia</span>
                  {(isTeacher || isLabCompleted) && <ArrowRight className="w-4 h-4" />}
                </button>
              </div>
            </div>
          )}

          {/* ── STEP 3: KONSEP MODEL ATOM & ATURAN KIMIA ──────────────── */}
          {currentStep === 'concept' && (
            <div className="flex flex-col gap-6 animate-fade-in">
              {/* Core Concept & Analogy */}
              <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm flex flex-col gap-4">
                <div>
                  <span className={`px-2.5 py-1 rounded-full text-xs font-mono font-bold ${selectedModel.theme.badgeBg}`}>
                    {selectedModel.period} • {selectedModel.scientist}
                  </span>
                  <h3 className="text-xl sm:text-2xl font-black text-slate-900 mt-2">
                    {selectedModel.name}
                  </h3>
                </div>

                <div className="p-4 rounded-2xl bg-indigo-50/70 border border-indigo-100 shadow-2xs">
                  <h4 className="text-xs font-bold uppercase text-indigo-700 tracking-wider mb-1 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" /> Konsep Inti Model Atom
                  </h4>
                  <div className="text-xs sm:text-sm text-slate-800 leading-relaxed font-medium">
                    <RichContentRenderer content={selectedModel.summary} />
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-sky-50/70 border border-sky-100 shadow-2xs">
                  <h4 className="text-xs font-bold uppercase text-sky-800 tracking-wider mb-1 flex items-center gap-1.5">
                    💡 Analogi Konseptual Sederhana
                  </h4>
                  <div className="text-xs sm:text-sm text-sky-950 leading-relaxed font-medium">
                    <RichContentRenderer content={selectedModel.analogy} />
                  </div>
                </div>
              </div>

              {/* Kerangka Tiga Tingkat Representasi Kimia Johnstone */}
              <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm flex flex-col gap-4">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center font-bold">
                      <Layers className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="text-sm sm:text-base font-black text-slate-900">
                        Tiga Tingkat Representasi Kimia (Segitiga Johnstone)
                      </h4>
                      <p className="text-[11px] text-slate-500 font-medium">
                        Pendekatan pedagogis untuk mencegah miskonsepsi kimia siswa
                      </p>
                    </div>
                  </div>
                  <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-purple-50 text-purple-700 border border-purple-200">
                    Pedagogi Kimia
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {/* Makroskopik */}
                  <div className="p-4 rounded-2xl bg-sky-50/80 border border-sky-200 flex flex-col gap-2 shadow-2xs">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-lg bg-sky-100 text-sky-700 flex items-center justify-center border border-sky-300">
                        <Eye className="w-4 h-4" />
                      </div>
                      <h5 className="text-xs font-black text-sky-900 uppercase">1. Makroskopik</h5>
                    </div>
                    <p className="text-[11px] text-slate-500 font-bold">Gejala Nyata Teramati di Lab</p>
                    <RepresentationVisual modelId={selectedModel.id} level="macroscopic" />
                    <div className="text-xs text-sky-950 font-medium leading-relaxed">
                      <RichContentRenderer content={selectedModel.representations.macroscopic} />
                    </div>
                  </div>

                  {/* Submikroskopik */}
                  <div className="p-4 rounded-2xl bg-emerald-50/80 border border-emerald-200 flex flex-col gap-2 shadow-2xs">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center border border-emerald-300">
                        <Atom className="w-4 h-4" />
                      </div>
                      <h5 className="text-xs font-black text-emerald-900 uppercase">2. Submikroskopik</h5>
                    </div>
                    <p className="text-[11px] text-slate-500 font-bold">Struktur Partikel Subatomik</p>
                    <RepresentationVisual modelId={selectedModel.id} level="submicroscopic" />
                    <div className="text-xs text-emerald-950 font-medium leading-relaxed">
                      <RichContentRenderer content={selectedModel.representations.submicroscopic} />
                    </div>
                  </div>

                  {/* Simbolik */}
                  <div className="p-4 rounded-2xl bg-purple-50/80 border border-purple-200 flex flex-col gap-2 shadow-2xs">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-lg bg-purple-100 text-purple-700 flex items-center justify-center border border-purple-300">
                        <FileText className="w-4 h-4" />
                      </div>
                      <h5 className="text-xs font-black text-purple-900 uppercase">3. Simbolik</h5>
                    </div>
                    <p className="text-[11px] text-slate-500 font-bold">Notasi, Rumus &amp; Formula</p>
                    <RepresentationVisual modelId={selectedModel.id} level="symbolic" />
                    <div className="text-xs text-purple-950 font-medium leading-relaxed">
                      <RichContentRenderer content={selectedModel.representations.symbolic} />
                    </div>
                  </div>
                </div>
              </div>

              {/* Bohr Atom Structure Interactive Module */}
              {selectedModel.id === 'bohr' && <BohrStructureSimulator />}

              {/* Chemical Rules / Postulates */}
              <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm flex flex-col gap-4">
                <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
                  <ShieldCheck className="w-4 h-4 text-indigo-600" />
                  <h4 className="text-sm font-black text-slate-900">
                    Postulat &amp; Aturan Kimia Otentik ({selectedModel.chemicalRules.length} Poin)
                  </h4>
                </div>

                <div className="space-y-2.5">
                  {selectedModel.chemicalRules.map((rule, idx) => (
                    <div
                      key={idx}
                      className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex items-start gap-3 shadow-2xs"
                    >
                      <span className="w-6 h-6 rounded-full bg-indigo-100 border border-indigo-200 text-indigo-700 flex items-center justify-center text-xs font-black shrink-0 mt-0.5">
                        {idx + 1}
                      </span>
                      <div className="text-xs sm:text-sm text-slate-700 leading-relaxed font-medium">
                        <RichContentRenderer content={rule} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Step Navigation Bottom Bar */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-4 bg-white border border-slate-200 rounded-2xl shadow-xs">
                <button
                  onClick={handlePrevStep}
                  className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs sm:text-sm transition flex items-center justify-center gap-2 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Kembali ke Laboratorium</span>
                </button>

                <button
                  onClick={handleNextStep}
                  className="w-full sm:w-auto px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs sm:text-sm transition flex items-center justify-center gap-2 shadow-md shadow-indigo-600/25 cursor-pointer"
                >
                  <span>Lanjut ke Tahap 4: Keterbatasan &amp; Cek Pemahaman</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* ── STEP 4: KETERBATASAN, REFLEKSI & JEMBATAN MODEL BERIKUTNYA ─────── */}
          {currentStep === 'evaluation' && (
            <div className="flex flex-col gap-6 animate-fade-in">
              {/* Limitations & Evolution Bridge */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Limitations Card */}
                <div className="p-5 rounded-3xl bg-rose-50/90 border-2 border-rose-200 shadow-xs flex flex-col gap-2">
                  <div className="flex items-center gap-2">
                    <span className="w-7 h-7 rounded-xl bg-rose-500 text-white flex items-center justify-center font-bold text-xs">
                      <AlertTriangle className="w-4 h-4" />
                    </span>
                    <h4 className="text-xs font-black uppercase text-rose-800 tracking-wider">
                      Keterbatasan / Anomali Fisik Model
                    </h4>
                  </div>
                  <div className="text-xs sm:text-sm text-rose-950 font-medium leading-relaxed mt-1">
                    <RichContentRenderer content={selectedModel.limitations} />
                  </div>
                </div>

                {/* Evolution Trigger to Next Model */}
                <div className="p-5 rounded-3xl bg-indigo-50/90 border-2 border-indigo-200 shadow-xs flex flex-col gap-2">
                  <div className="flex items-center gap-2">
                    <span className="w-7 h-7 rounded-xl bg-indigo-600 text-white flex items-center justify-center font-bold text-xs">
                      <Compass className="w-4 h-4" />
                    </span>
                    <h4 className="text-xs font-black uppercase text-indigo-900 tracking-wider">
                      Jembatan Menuju Model Berikutnya
                    </h4>
                  </div>
                  <p className="text-xs sm:text-sm text-indigo-950 font-medium leading-relaxed mt-1">
                    {guideData.evolutionBridge.nextTrigger}
                  </p>
                </div>
              </div>

              {/* Interactive Mini-Checkpoint Question (Instant Feedback - 5 Soal Refleksi) */}
              {(() => {
                const questionList = guideData.questions || [guideData.miniCheckpoint]
                const totalQ = questionList.length
                const activeQ = questionList[currentQuestionIndex] || questionList[0]
                const currentAnswered = answeredQuestions[currentQuestionIndex]
                const isCurrentSubmitted = Boolean(currentAnswered) || isAnswerSubmitted
                const currentChosenOption = currentAnswered ? currentAnswered.chosen : selectedOption
                const totalAnswered = Object.keys(answeredQuestions).length

                const handleAnswerSubmit = () => {
                  if (selectedOption === null) return
                  const isCorrect = selectedOption === activeQ.correctAnswer
                  setIsAnswerSubmitted(true)
                  setAnsweredQuestions((prev) => ({
                    ...prev,
                    [currentQuestionIndex]: { chosen: selectedOption, isCorrect }
                  }))
                  if (isCorrect && !answeredQuestions[currentQuestionIndex]) {
                    setQuizScore((prev) => prev + 1)
                  }

                  // Award Stage 4 XP (+30 XP) ONLY when answer is CORRECT (idempotent)
                  if (isCorrect && !learningProgressService.isStageCompleted(selectedModel.id, 4)) {
                    const res = learningProgressService.awardStagePoints(selectedModel.id, 4, selectedModel.name)
                    if (res.added) {
                      showXpToast(
                        res.pointsEarned,
                        'Tahap 4 Tuntas!',
                        `+${res.pointsEarned} Poin Eksplorasi: Keterbatasan & Refleksi (${selectedModel.name})`
                      )
                      // Auto-unlock next model in the timeline
                      const nextModelIdx = currentModelIndex + 1
                      if (nextModelIdx < atomModels.length) {
                        setUnlockedModelIndex(prev => Math.max(prev, nextModelIdx))
                      }
                    }
                  } else if (isCorrect) {
                    soundService.playCorrect()
                  } else {
                    soundService.playIncorrect()
                  }
                }

                const handleSwitchQuestion = (idx: number) => {
                  setCurrentQuestionIndex(idx)
                  const prevRecord = answeredQuestions[idx]
                  if (prevRecord) {
                    setSelectedOption(prevRecord.chosen)
                    setIsAnswerSubmitted(true)
                  } else {
                    setSelectedOption(null)
                    setIsAnswerSubmitted(false)
                  }
                  setShowHint(false)
                }

                const handleResetCurrent = () => {
                  setSelectedOption(null)
                  setIsAnswerSubmitted(false)
                  setShowHint(false)
                  setAnsweredQuestions((prev) => {
                    const next = { ...prev }
                    if (next[currentQuestionIndex]?.isCorrect) {
                      setQuizScore((s) => Math.max(0, s - 1))
                    }
                    delete next[currentQuestionIndex]
                    return next
                  })
                }

                return (
                  <div className="bg-white border-2 border-slate-200 rounded-3xl p-6 shadow-sm flex flex-col gap-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-xl bg-emerald-500 text-white flex items-center justify-center font-bold">
                          <HelpCircle className="w-4 h-4" />
                        </div>
                        <div>
                          <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                            Cek Pemahaman Konsep Cepat (5 Soal Refleksi)
                          </span>
                          <h4 className="text-sm sm:text-base font-black text-slate-900">
                            Refleksi Model Atom {selectedModel.scientist}
                          </h4>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="text-xs font-mono font-bold text-slate-700 bg-slate-100 px-2.5 py-1 rounded-lg border border-slate-200">
                          Skor: {quizScore} / {totalQ} Benar
                        </span>
                        <span className="text-xs font-mono font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200">
                          {totalQ} Soal Interaktif
                        </span>
                      </div>
                    </div>

                    {/* Question Number Pills Navigation (1 to 5) */}
                    <div className="flex items-center gap-2 overflow-x-auto pb-1">
                      {questionList.map((_, qIdx) => {
                        const status = answeredQuestions[qIdx]
                        const isCurrent = currentQuestionIndex === qIdx
                        let pillStyle = 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200'
                        if (isCurrent) {
                          pillStyle = 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                        } else if (status) {
                          pillStyle = status.isCorrect
                            ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                            : 'bg-rose-100 text-rose-800 border-rose-300'
                        }

                        return (
                          <button
                            key={qIdx}
                            onClick={() => handleSwitchQuestion(qIdx)}
                            className={`px-3 py-1.5 rounded-xl border text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shrink-0 ${pillStyle}`}
                          >
                            <span>Soal {qIdx + 1}</span>
                            {status && (
                              status.isCorrect ? (
                                <Check className="w-3 h-3 text-emerald-600" />
                              ) : (
                                <span className="text-[10px] text-rose-600 font-black">✕</span>
                              )
                            )}
                          </button>
                        )
                      })}
                    </div>

                    <div className="flex flex-col gap-3">
                      <div className="flex items-start gap-2">
                        <span className="px-2 py-0.5 rounded-md bg-indigo-100 text-indigo-800 font-mono text-xs font-bold shrink-0 mt-0.5">
                          #{currentQuestionIndex + 1}
                        </span>
                        <p className="text-xs sm:text-sm font-bold text-slate-800 leading-relaxed">
                          {activeQ.question}
                        </p>
                      </div>

                      <div className="space-y-2 mt-1">
                        {activeQ.options.map((opt, idx) => {
                          const isChosen = currentChosenOption === idx
                          const isCorrect = idx === activeQ.correctAnswer

                          let btnStyle =
                            'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100 hover:border-slate-300'
                          if (isCurrentSubmitted) {
                            if (isCorrect) {
                              btnStyle = 'bg-emerald-50 border-emerald-400 text-emerald-950 font-bold ring-2 ring-emerald-400'
                            } else if (isChosen) {
                              btnStyle = 'bg-rose-50 border-rose-400 text-rose-950 font-bold ring-2 ring-rose-400'
                            } else {
                              btnStyle = 'bg-slate-50 border-slate-200 text-slate-400 opacity-60'
                            }
                          } else if (isChosen) {
                            btnStyle = 'bg-indigo-50 border-indigo-500 text-indigo-950 font-bold ring-2 ring-indigo-400'
                          }

                          return (
                            <button
                              key={idx}
                              onClick={() => {
                                if (!isCurrentSubmitted) setSelectedOption(idx)
                              }}
                              disabled={isCurrentSubmitted}
                              className={`w-full p-3.5 rounded-2xl border text-left text-xs sm:text-sm transition flex items-start gap-3 cursor-pointer ${btnStyle}`}
                            >
                              <span className="w-6 h-6 rounded-full bg-white border border-slate-300 text-slate-700 flex items-center justify-center text-xs font-black shrink-0 mt-0.5">
                                {String.fromCharCode(65 + idx)}
                              </span>
                              <span className="flex-1 leading-relaxed">{opt}</span>
                            </button>
                          )
                        })}
                      </div>

                      {/* Actions for active mini-checkpoint */}
                      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                        {!isCurrentSubmitted ? (
                          <>
                            <button
                              onClick={() => setShowHint(!showHint)}
                              className="text-xs font-bold text-amber-700 hover:text-amber-900 flex items-center gap-1 cursor-pointer"
                            >
                              <Lightbulb className="w-3.5 h-3.5" />
                              <span>{showHint ? 'Sembunyikan Petunjuk' : 'Butuh Petunjuk?'}</span>
                            </button>

                            <button
                              onClick={handleAnswerSubmit}
                              disabled={selectedOption === null}
                              data-no-click-sound="true"
                              className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs sm:text-sm disabled:opacity-40 disabled:cursor-not-allowed shadow-xs transition cursor-pointer"
                            >
                              Kirim Jawaban
                            </button>
                          </>
                        ) : (
                          <div className="flex items-center gap-2 flex-wrap w-full justify-between">
                            <button
                              onClick={handleResetCurrent}
                              className="text-xs font-bold text-slate-600 hover:text-slate-900 flex items-center gap-1.5 cursor-pointer"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              <span>Coba Jawab Lagi Soal Ini</span>
                            </button>

                            {currentQuestionIndex < totalQ - 1 && (
                              <button
                                onClick={() => handleSwitchQuestion(currentQuestionIndex + 1)}
                                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs flex items-center gap-1.5 transition cursor-pointer shadow-xs"
                              >
                                <span>Lanjut ke Soal #{currentQuestionIndex + 2}</span>
                                <ArrowRight className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Hint box */}
                      {showHint && !isCurrentSubmitted && (
                        <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-950 leading-relaxed font-medium">
                          💡 <strong>Petunjuk:</strong> {activeQ.hint}
                        </div>
                      )}

                      {/* Instant Feedback Explanation */}
                      {isCurrentSubmitted && (
                        <div
                          className={`p-4 rounded-2xl border text-xs sm:text-sm leading-relaxed ${
                            currentChosenOption === activeQ.correctAnswer
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-950 font-medium'
                              : 'bg-rose-50 border-rose-200 text-rose-950 font-medium'
                          }`}
                        >
                          <div className="font-bold flex items-center gap-1.5 mb-1">
                            {currentChosenOption === activeQ.correctAnswer ? (
                              <>
                                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                                <span>Luar Biasa, Jawabanmu Benar!</span>
                              </>
                            ) : (
                              <>
                                <AlertTriangle className="w-4 h-4 text-rose-600" />
                                <span>Jawaban Kurang Tepat, Mari Pahami Konsepnya:</span>
                              </>
                            )}
                          </div>
                          <p>{activeQ.explanation}</p>
                        </div>
                      )}

                      {/* Total Completion Progress Badge */}
                      {totalAnswered === totalQ && (
                        <div className="mt-2 p-3 bg-indigo-50 border border-indigo-200 rounded-2xl flex items-center justify-between text-xs text-indigo-950 font-bold">
                          <span>🎉 Kamu telah menjawab seluruh 5 soal refleksi model {selectedModel.scientist}!</span>
                          <span className="text-emerald-700 font-extrabold">{quizScore} / {totalQ} Benar</span>
                        </div>
                      )}
                    </div>
                  </div>
                )
              })()}

              {/* Bottom Transition: Next Model or Quiz */}
              <div className="p-6 rounded-3xl bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-700 text-white shadow-xl shadow-indigo-600/20 flex flex-col md:flex-row items-center justify-between gap-5">
                <div className="text-center md:text-left">
                  <span className="text-[10px] font-mono font-bold px-3 py-1 rounded-full bg-white/20 text-white border border-white/30 inline-block mb-2">
                    Tahapan Model {currentModelIndex + 1} dari {atomModels.length} Tuntas!
                  </span>
                  <h3 className="text-lg sm:text-xl font-black text-white">
                    {nextModel
                      ? `Siap Mempelajari Model Selanjutnya: ${nextModel.name}?`
                      : 'Selamat! Kamu Telah Menuntaskan Seluruh 6 Model Atom!'}
                  </h3>
                  <p className="text-xs sm:text-sm text-indigo-100 font-medium mt-1 max-w-xl">
                    {nextModel
                      ? `Lihat bagaimana ${nextModel.scientist} memecahkan kelemahan model ${selectedModel.scientist} pada tahun ${nextModel.period}.`
                      : 'Sekarang saatnya menguji seluruh pemahamanmu dalam Uji Pemahaman Konsep Komprehensif (25 Soal Diagnostik).'}
                  </p>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <button
                    onClick={handlePrevStep}
                    className="px-4 py-3 rounded-2xl bg-white/15 hover:bg-white/25 text-white font-bold text-xs sm:text-sm backdrop-blur-xs transition border border-white/30 cursor-pointer"
                  >
                    ← Review Konsep
                  </button>

                  {nextModel ? (
                    <button
                      onClick={handleGoToNextModel}
                      disabled={!isTeacher && !isCurrentModelCompleted()}
                      className={`px-6 py-3.5 rounded-2xl font-black text-xs sm:text-sm transition flex items-center gap-2 shadow-lg ${
                        !isTeacher && !isCurrentModelCompleted()
                          ? 'bg-slate-300 text-slate-500 cursor-not-allowed shadow-none'
                          : 'bg-amber-400 hover:bg-amber-300 text-slate-950 shadow-amber-400/30 cursor-pointer'
                      }`}
                      title={!isCurrentModelCompleted() ? 'Jawab soal evaluasi dengan benar untuk membuka model selanjutnya' : undefined}
                    >
                      {!isTeacher && !isCurrentModelCompleted() && <Lock className="w-4 h-4" />}
                      <span>Lanjut ke Model {nextModel.scientist}</span>
                      {(isTeacher || isCurrentModelCompleted()) && <ArrowRight className="w-4 h-4 text-slate-950" />}
                    </button>
                  ) : (
                    <button
                      onClick={() => onNavigateToQuiz()}
                      disabled={!isTeacher && !isCurrentModelCompleted()}
                      className={`px-6 py-3.5 rounded-2xl font-black text-xs sm:text-sm transition flex items-center gap-2 shadow-lg ${
                        !isTeacher && !isCurrentModelCompleted()
                          ? 'bg-slate-300 text-slate-500 cursor-not-allowed shadow-none'
                          : 'bg-emerald-400 hover:bg-emerald-300 text-slate-950 shadow-emerald-400/30 cursor-pointer'
                      }`}
                      title={!isCurrentModelCompleted() ? 'Jawab soal evaluasi dengan benar untuk menuntaskan model ini' : undefined}
                    >
                      {!isTeacher && !isCurrentModelCompleted() && <Lock className="w-4 h-4" />}
                      <span>Uji Pemahaman (25 Soal)</span>
                      {(isTeacher || isCurrentModelCompleted()) && <ArrowRight className="w-4 h-4 text-slate-950" />}
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ═════════════════════════════════════════════════════════════════════════ */}
      {/* MODE 2: SPLIT VIEW (BERDAMPINGAN UNTUK EKSPLORASI CEPAT / KOMPARASI)     */}
      {/* ═════════════════════════════════════════════════════════════════════════ */}
      {viewMode === 'split' && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start animate-fade-in">
          {/* Left Column: Theory & Tabs */}
          <div className="lg:col-span-6 flex flex-col gap-4">
            <div className="bg-white border border-slate-200 rounded-3xl p-5 md:p-6 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
                <div className="flex items-center gap-3">
                  <img
                    src={selectedModel.scientistProfile.avatarUrl}
                    alt={selectedModel.scientist}
                    className="w-11 h-11 rounded-2xl object-cover border-2 border-white shadow-md ring-2 ring-indigo-200"
                  />
                  <div>
                    <span className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-full ${selectedModel.theme.badgeBg}`}>
                      {selectedModel.period}
                    </span>
                    <h3 className="font-black text-base text-slate-900 mt-0.5">{selectedModel.name}</h3>
                  </div>
                </div>

                {/* Tabs */}
                <div className="flex flex-wrap items-center gap-1 bg-slate-100 p-1 rounded-2xl border border-slate-200 text-xs">
                  <button
                    onClick={() => setSplitTab('scientist')}
                    className={`px-3 py-1.5 rounded-xl font-bold transition cursor-pointer ${
                      splitTab === 'scientist' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    Tokoh
                  </button>
                  <button
                    onClick={() => setSplitTab('overview')}
                    className={`px-3 py-1.5 rounded-xl font-bold transition cursor-pointer ${
                      splitTab === 'overview' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    Ringkasan
                  </button>
                  <button
                    onClick={() => setSplitTab('rules')}
                    className={`px-3 py-1.5 rounded-xl font-bold transition cursor-pointer ${
                      splitTab === 'rules' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    Aturan
                  </button>
                  <button
                    onClick={() => setSplitTab('representations')}
                    className={`px-3 py-1.5 rounded-xl font-bold transition cursor-pointer ${
                      splitTab === 'representations' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    3 Representasi
                  </button>
                </div>
              </div>

              {/* Tab Details */}
              <div className="pt-4">
                {splitTab === 'scientist' && (
                  <div className="flex flex-col gap-3 text-xs leading-relaxed">
                    <p className="font-bold text-indigo-700">{selectedModel.scientistProfile.fullName} ({selectedModel.scientistProfile.lifespan})</p>
                    <p className="text-slate-700">{selectedModel.scientistProfile.bio}</p>
                    <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-950 font-medium">
                      <strong>Kontribusi:</strong> {selectedModel.scientistProfile.keyContribution}
                    </div>
                  </div>
                )}

                {splitTab === 'overview' && (
                  <div className="flex flex-col gap-3 text-xs leading-relaxed">
                    <div className="p-3.5 rounded-2xl bg-indigo-50 border border-indigo-100 text-slate-800 font-medium">
                      {selectedModel.summary}
                    </div>
                    <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-950 font-medium">
                      <strong>Eksperimen Sejarah:</strong> {selectedModel.historicalExperiment}
                    </div>
                    <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-950 font-medium">
                      <strong>Keterbatasan:</strong> {selectedModel.limitations}
                    </div>
                  </div>
                )}

                {splitTab === 'rules' && (
                  <div className="space-y-2">
                    {selectedModel.chemicalRules.map((rule, idx) => (
                      <div key={idx} className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 font-medium flex gap-2">
                        <span className="font-bold text-indigo-700">{idx + 1}.</span>
                        <span>{rule}</span>
                      </div>
                    ))}
                  </div>
                )}

                {splitTab === 'representations' && (
                  <div className="space-y-2.5 text-xs">
                    <div className="p-3 rounded-xl bg-sky-50 border border-sky-200 text-sky-950">
                      <strong>1. Makroskopik:</strong> {selectedModel.representations.macroscopic}
                    </div>
                    <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-950">
                      <strong>2. Submikroskopik:</strong> {selectedModel.representations.submicroscopic}
                    </div>
                    <div className="p-3 rounded-xl bg-purple-50 border border-purple-200 text-purple-950">
                      <strong>3. Simbolik:</strong> {selectedModel.representations.symbolic}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Right Column: Simulator */}
          <div className="lg:col-span-6 flex flex-col gap-4">
            <div className="bg-white border border-slate-200 rounded-3xl p-5 md:p-6 shadow-sm">
              <AtomSimulatorWrapper
                model={selectedModel}
                onLabComplete={handleLabComplete}
                isLabCompleted={isLabCompleted}
              />
            </div>
          </div>
        </section>
      )}

      {/* ── Modal Referensi & Daftar Pustaka Model Ini ──────────────────────── */}
      {showReferenceModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 shadow-2xl border border-slate-200 flex flex-col gap-4 max-h-[85vh] overflow-hidden">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center font-bold">
                  <BookMarked className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-black text-slate-900 text-base">
                    Daftar Pustaka: {selectedModel.name}
                  </h3>
                  <p className="text-[11px] text-slate-500 font-medium">
                    {selectedModel.references.length} Sumber Ilmiah Terverifikasi (Kurikulum Merdeka &amp; Teks Universitas)
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowReferenceModal(false)}
                className="w-8 h-8 rounded-xl hover:bg-slate-100 text-slate-500 flex items-center justify-center cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-3 pr-1">
              {selectedModel.references.map((ref: ReferenceItem, idx: number) => (
                <div
                  key={ref.id}
                  className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col gap-1.5 text-xs shadow-2xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[10px] text-slate-500">[{idx + 1}] {ref.type.toUpperCase()}</span>
                    <span className="text-[10px] font-mono text-slate-400">{ref.year}</span>
                  </div>
                  <p className="font-serif text-slate-800 font-medium leading-relaxed">
                    {ref.citation}
                  </p>
                  {ref.annotation && (
                    <p className="text-[11px] text-slate-600 bg-white p-2 rounded-xl border border-slate-200 font-medium">
                      💡 {ref.annotation}
                    </p>
                  )}
                  {ref.url && (
                    <a
                      href={ref.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-600 hover:underline pt-1"
                    >
                      <ExternalLink className="w-3 h-3" />
                      <span>Buka Tautan Sumber / Arsip Resmi</span>
                    </a>
                  )}
                </div>
              ))}
            </div>

            <button
              onClick={() => setShowReferenceModal(false)}
              className="w-full py-2.5 rounded-xl bg-indigo-600 text-white font-bold text-xs shadow-md cursor-pointer hover:bg-indigo-700"
            >
              Tutup Daftar Pustaka
            </button>
          </div>
        </div>
      )}

      {/* ── Modal Pengelolaan Materi untuk Guru (CRUD) ────────────────────── */}
      <MaterialEditorModal
        isOpen={isEditorOpen}
        modelToEdit={modelToEdit}
        onSave={handleSaveModel}
        onClose={() => setIsEditorOpen(false)}
      />

      {/* ── Modal Konfirmasi Hapus Materi ─────────────────────────────────── */}
      <DeleteConfirmationModal
        isOpen={isDeleteModalOpen}
        title="Hapus Materi Pembelajaran"
        itemName={selectedModel.name}
        itemType="materi"
        onConfirm={handleConfirmDelete}
        onCancel={() => setIsDeleteModalOpen(false)}
        isDeleting={isDeleting}
      />

      {/* ── Floating Toast Notifikasi Poin XP Siswa ───────────────────────── */}
      {xpToast && (
        <div className="fixed top-5 right-5 z-50 animate-bounce flex items-center gap-3 bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-400 text-slate-950 px-4 py-3 rounded-2xl shadow-xl shadow-amber-500/30 border-2 border-yellow-200">
          <div className="w-9 h-9 rounded-xl bg-slate-950 text-amber-400 flex items-center justify-center font-black text-sm shrink-0 shadow-xs">
            +{xpToast.points}
          </div>
          <div>
            <div className="text-xs font-black tracking-tight text-slate-950 flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5 text-slate-950" />
              <span>+{xpToast.points} Poin Eksplorasi!</span>
            </div>
            <div className="text-[11px] font-bold text-slate-800">
              {xpToast.subtitle}
            </div>
          </div>
          <button
            onClick={() => setXpToast(null)}
            className="ml-2 text-slate-800 hover:text-slate-950 text-xs font-bold p-1 cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {/* ── Modal Dasbor Pemantauan Siswa (Mode Guru) ─────────────────────── */}
      <TeacherMonitoringModal
        isOpen={isMonitoringModalOpen}
        onClose={() => setIsMonitoringModalOpen(false)}
      />

      {/* ── Dialog Konfirmasi Pemahaman (Tahap 1 & 3) ─────────────────────── */}
      {showComprehensionDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-3xl p-6 max-w-sm w-full shadow-2xl border border-slate-200 flex flex-col gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-indigo-100 flex items-center justify-center shrink-0">
                <HelpCircle className="w-5 h-5 text-indigo-600" />
              </div>
              <h4 className="font-black text-sm text-slate-900">Konfirmasi Pemahaman</h4>
            </div>
            <p className="text-sm text-slate-700 leading-relaxed">
              Apakah kamu yakin sudah <strong>membaca dan memahami</strong> materi pada tahap ini?
            </p>
            <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-xl p-2.5">
              💡 Setelah konfirmasi, kamu akan mendapatkan{' '}
              <strong>+{STAGE_XP_CONFIG[showComprehensionDialog.stage].points} Poin Eksplorasi</strong>.
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => setShowComprehensionDialog(null)}
                className="flex-1 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-sm transition cursor-pointer"
              >
                Belum, Baca Lagi
              </button>
              <button
                onClick={showComprehensionDialog.onConfirm}
                className="flex-1 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm transition cursor-pointer"
              >
                Ya, Saya Paham & Lanjut
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  )
}
