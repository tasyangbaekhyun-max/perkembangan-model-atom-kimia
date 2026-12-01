/**
 * SERVICE EFEK SUARA INTERAKTIF (WEB AUDIO API)
 * Menghasilkan efek suara langsung di browser tanpa ketergantungan file eksternal:
 * - Suara klik taktil yang jernih pada setiap interaksi tombol/elemen (Click Sound Effect)
 * - Suara "Chime" lonceng harmonik berkilau saat jawaban kuis benar
 * - Suara "Incorrect" bernada turun lembut saat jawaban kuis salah
 * - Suara "cling!" berkilau saat XP tercapai / poin eksplorasi bertambah
 * - Suara fanfare spesial saat menuntaskan 1 model atom penuh atau mencapai 600 XP maksimal
 */

const SOUND_PREF_KEY = 'atomlab_sound_enabled'

type SoundListener = (enabled: boolean) => void

export interface XpSoundOptions {
  isMilestone?: boolean
  isMaxXP?: boolean
}

class SoundService {
  private audioCtx: AudioContext | null = null
  private enabled: boolean = true
  private listeners: Set<SoundListener> = new Set()
  private listenerInitialized: boolean = false
  private lastClickTimestamp: number = 0
  private lastXpTimestamp: number = 0
  private lastFeedbackTimestamp: number = 0

  constructor() {
    this.enabled = this.loadPreference()
  }

  private loadPreference(): boolean {
    if (typeof window === 'undefined') return true
    try {
      const saved = window.localStorage.getItem(SOUND_PREF_KEY)
      if (saved === 'false') return false
      return true
    } catch {
      return true
    }
  }

  private savePreference(value: boolean): void {
    if (typeof window === 'undefined') return
    try {
      window.localStorage.setItem(SOUND_PREF_KEY, value ? 'true' : 'false')
    } catch {
      // Abaikan jika penyimpanan ditolak browser
    }
  }

  public isEnabled(): boolean {
    return this.enabled
  }

  public setEnabled(value: boolean): void {
    if (this.enabled === value) return
    this.enabled = value
    this.savePreference(value)
    this.notifyListeners()
  }

  public toggle(): boolean {
    const next = !this.enabled
    this.setEnabled(next)
    if (next) {
      // Berikan umpan balik singkat saat suara diaktifkan kembali
      this.playClick(true)
    }
    return next
  }

  public subscribe(listener: SoundListener): () => void {
    this.listeners.add(listener)
    listener(this.enabled)
    return () => {
      this.listeners.delete(listener)
    }
  }

  private notifyListeners(): void {
    for (const listener of this.listeners) {
      try {
        listener(this.enabled)
      } catch {
        // Abaikan error subscriber
      }
    }
  }

  /**
   * Mendapatkan AudioContext secara aman
   */
  private getAudioContext(): AudioContext | null {
    if (typeof window === 'undefined') return null
    try {
      if (!this.audioCtx) {
        const AudioCtxClass =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
        if (!AudioCtxClass) return null
        this.audioCtx = new AudioCtxClass()
      }

      return this.audioCtx
    } catch {
      return null
    }
  }

  /**
   * Memastikan AudioContext aktif (resume jika masih suspended) sebelum menjadwalkan audio
   */
  private withAudioContext(fn: (ctx: AudioContext) => void, allowWhenDisabled = false): void {
    const ctx = this.getAudioContext()
    if (!ctx) return

    const runSafely = () => {
      if (!allowWhenDisabled && !this.enabled) return
      try {
        fn(ctx)
      } catch {
        // Abaikan jika Web Audio gagal
      }
    }

    if (ctx.state === 'suspended') {
      void ctx
        .resume()
        .then(runSafely)
        .catch(() => {
          // Abaikan jika belum ada user gesture
        })
      return
    }

    runSafely()
  }

  /**
   * Memasang listener global sekali saja untuk membuka kunci AudioContext dan memutar suara pada setiap klik
   */
  public initGlobalClickListener(): void {
    if (typeof document === 'undefined' || this.listenerInitialized) return
    this.listenerInitialized = true

    // Buka kunci AudioContext seawal mungkin pada gesture pertama
    const unlockAudio = () => {
      if (!this.enabled) return
      const ctx = this.getAudioContext()
      if (ctx && ctx.state === 'suspended') {
        void ctx.resume().catch(() => {
          // Abaikan jika belum diizinkan
        })
      }
    }

    document.addEventListener('pointerdown', unlockAudio, { capture: true, passive: true })
    document.addEventListener('keydown', unlockAudio, { capture: true, passive: true })

    // Putar suara klik untuk seluruh elemen interaktif yang diklik
    document.addEventListener(
      'click',
      (event: MouseEvent) => {
        if (!this.enabled) return
        const target = event.target instanceof Element ? event.target : null
        if (!target) return

        // Lewati jika elemen secara eksplisit menonaktifkan suara klik (misal tombol mute / kirim jawaban kuis)
        if (target.closest('[data-no-click-sound="true"]')) return

        // Cek apakah target adalah elemen interaktif atau berada di dalam elemen interaktif
        const interactiveEl = target.closest(
          'button, a, [role="button"], input, select, textarea, summary, label, [tabindex]:not([tabindex="-1"]), [draggable="true"], .cursor-pointer, .cursor-grab, canvas, [data-sound-click="true"]'
        )
        if (!interactiveEl) return

        // Jangan bunyikan tombol yang sedang disabled
        if (
          interactiveEl.hasAttribute('disabled') ||
          interactiveEl.getAttribute('aria-disabled') === 'true'
        ) {
          return
        }

        this.playClick()
      },
      { capture: true, passive: true }
    )
  }

  /**
   * Efek suara klik UI yang jernih, halus, dan responsif (tactile pop click)
   */
  public playClick(force = false): void {
    if (!force && !this.enabled) return

    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now()
    // Cegah suara ganda bila event terpicu berdekatan (< 35ms) atau baru saja memutar suara XP / feedback kuis
    if (nowMs - this.lastClickTimestamp < 35) return
    if (nowMs - this.lastXpTimestamp < 60) return
    if (nowMs - this.lastFeedbackTimestamp < 80) return
    this.lastClickTimestamp = nowMs

    this.withAudioContext((ctx) => {
      const t = ctx.currentTime

      // Nada dasar klik taktil (sapuan cepat 880 Hz -> 300 Hz)
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'triangle'
      osc.frequency.setValueAtTime(880, t)
      osc.frequency.exponentialRampToValueAtTime(300, t + 0.036)

      gain.gain.setValueAtTime(0.001, t)
      gain.gain.linearRampToValueAtTime(0.15, t + 0.004)
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.044)

      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(t)
      osc.stop(t + 0.048)

      // Aksen ketukan renyah singkat (1700 Hz -> 950 Hz)
      const snapOsc = ctx.createOscillator()
      const snapGain = ctx.createGain()
      snapOsc.type = 'sine'
      snapOsc.frequency.setValueAtTime(1700, t)
      snapOsc.frequency.exponentialRampToValueAtTime(950, t + 0.014)

      snapGain.gain.setValueAtTime(0.001, t)
      snapGain.gain.linearRampToValueAtTime(0.065, t + 0.002)
      snapGain.gain.exponentialRampToValueAtTime(0.001, t + 0.018)

      snapOsc.connect(snapGain)
      snapGain.connect(ctx.destination)
      snapOsc.start(t)
      snapOsc.stop(t + 0.022)
    }, force)
  }

  /**
   * Membunyikan satu nada lonceng harmonik berkilau ("chime / cling")
   */
  private scheduleBellNote(
    ctx: AudioContext,
    startTime: number,
    freq: number,
    duration: number,
    volume: number
  ): void {
    // Nada fundamental (sine jernih)
    const fundamental = ctx.createOscillator()
    const fundGain = ctx.createGain()
    fundamental.type = 'sine'
    fundamental.frequency.setValueAtTime(freq, startTime)

    fundGain.gain.setValueAtTime(0.001, startTime)
    fundGain.gain.linearRampToValueAtTime(volume, startTime + 0.008)
    fundGain.gain.exponentialRampToValueAtTime(0.0008, startTime + duration)

    fundamental.connect(fundGain)
    fundGain.connect(ctx.destination)
    fundamental.start(startTime)
    fundamental.stop(startTime + duration + 0.02)

    // Overtone oktaf (2x frekuensi) untuk kilau metalik "chime!"
    const harmonic2 = ctx.createOscillator()
    const harm2Gain = ctx.createGain()
    harmonic2.type = 'sine'
    harmonic2.frequency.setValueAtTime(freq * 2, startTime)

    harm2Gain.gain.setValueAtTime(0.001, startTime)
    harm2Gain.gain.linearRampToValueAtTime(volume * 0.35, startTime + 0.006)
    harm2Gain.gain.exponentialRampToValueAtTime(0.0005, startTime + duration * 0.65)

    harmonic2.connect(harm2Gain)
    harm2Gain.connect(ctx.destination)
    harmonic2.start(startTime)
    harmonic2.stop(startTime + duration * 0.7)

    // Overtone ke-3 (3x frekuensi) sangat singkat di awal untuk efek denting kristal
    const harmonic3 = ctx.createOscillator()
    const harm3Gain = ctx.createGain()
    harmonic3.type = 'triangle'
    harmonic3.frequency.setValueAtTime(freq * 3, startTime)

    harm3Gain.gain.setValueAtTime(0.001, startTime)
    harm3Gain.gain.linearRampToValueAtTime(volume * 0.14, startTime + 0.004)
    harm3Gain.gain.exponentialRampToValueAtTime(0.0005, startTime + Math.min(0.14, duration * 0.3))

    harmonic3.connect(harm3Gain)
    harm3Gain.connect(ctx.destination)
    harmonic3.start(startTime)
    harmonic3.stop(startTime + Math.min(0.16, duration * 0.35))
  }

  /**
   * Membunyikan satu nada lembut untuk efek suara jawaban salah ("tet-tot")
   */
  private scheduleErrorNote(
    ctx: AudioContext,
    startTime: number,
    freqStart: number,
    freqEnd: number,
    duration: number,
    volume: number
  ): void {
    // Filter lowpass agar karakter sawtooth tetap hangat & ramah telinga
    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.setValueAtTime(780, startTime)
    filter.connect(ctx.destination)

    // Nada utama (triangle)
    const mainOsc = ctx.createOscillator()
    const mainGain = ctx.createGain()
    mainOsc.type = 'triangle'
    mainOsc.frequency.setValueAtTime(freqStart, startTime)
    mainOsc.frequency.exponentialRampToValueAtTime(freqEnd, startTime + duration)

    mainGain.gain.setValueAtTime(0.001, startTime)
    mainGain.gain.linearRampToValueAtTime(volume, startTime + 0.012)
    mainGain.gain.exponentialRampToValueAtTime(0.0008, startTime + duration)

    mainOsc.connect(mainGain)
    mainGain.connect(ctx.destination)
    mainOsc.start(startTime)
    mainOsc.stop(startTime + duration + 0.02)

    // Layer tekstur buzz lembut (sawtooth terfilter)
    const buzzOsc = ctx.createOscillator()
    const buzzGain = ctx.createGain()
    buzzOsc.type = 'sawtooth'
    buzzOsc.frequency.setValueAtTime(freqStart, startTime)
    buzzOsc.frequency.exponentialRampToValueAtTime(freqEnd, startTime + duration)

    buzzGain.gain.setValueAtTime(0.001, startTime)
    buzzGain.gain.linearRampToValueAtTime(volume * 0.32, startTime + 0.012)
    buzzGain.gain.exponentialRampToValueAtTime(0.0008, startTime + duration)

    buzzOsc.connect(buzzGain)
    buzzGain.connect(filter)
    buzzOsc.start(startTime)
    buzzOsc.stop(startTime + duration + 0.02)
  }

  /**
   * Efek suara "Cling!" berkilau saat siswa mendapatkan XP atau mencapai target belajar
   */
  public playXpCling(options?: XpSoundOptions): void {
    if (!this.enabled) return

    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now()
    this.lastXpTimestamp = nowMs

    this.withAudioContext((ctx) => {
      const t = ctx.currentTime

      if (options?.isMaxXP) {
        // Fanfare gemerlap saat mencapai target maksimal 600 XP! (C6 -> E6 -> G6 -> C7 -> E7)
        this.scheduleBellNote(ctx, t, 1046.5, 0.28, 0.12)
        this.scheduleBellNote(ctx, t + 0.07, 1318.51, 0.32, 0.12)
        this.scheduleBellNote(ctx, t + 0.14, 1567.98, 0.36, 0.13)
        this.scheduleBellNote(ctx, t + 0.22, 2093.0, 0.65, 0.16)
        this.scheduleBellNote(ctx, t + 0.31, 2637.02, 0.75, 0.1)
      } else if (options?.isMilestone) {
        // Arpeggio ceria saat 1 model atom tuntas penuh (C6 -> E6 -> G6 -> C7)
        this.scheduleBellNote(ctx, t, 1046.5, 0.22, 0.11)
        this.scheduleBellNote(ctx, t + 0.065, 1318.51, 0.26, 0.12)
        this.scheduleBellNote(ctx, t + 0.13, 1567.98, 0.32, 0.12)
        this.scheduleBellNote(ctx, t + 0.2, 2093.0, 0.6, 0.15)
      } else {
        // Suara "ti-cling!" khas poin XP (B5 -> E6 berkilau)
        this.scheduleBellNote(ctx, t, 987.77, 0.22, 0.12)
        this.scheduleBellNote(ctx, t + 0.065, 1318.51, 0.52, 0.15)
      }
    })
  }

  /**
   * Efek suara Chime lonceng harmonik berkilau saat menjawab soal kuis dengan benar
   */
  public playCorrect(): void {
    if (!this.enabled) return

    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now()
    // Jangan tumpang tindih jika XP cling baru saja berbunyi
    if (nowMs - this.lastXpTimestamp < 120) return
    this.lastFeedbackTimestamp = nowMs

    this.withAudioContext((ctx) => {
      const t = ctx.currentTime
      // Chime mayor naik yang jernih & ceria (C5 -> E5 -> G5 -> C6)
      this.scheduleBellNote(ctx, t, 523.25, 0.22, 0.12)
      this.scheduleBellNote(ctx, t + 0.065, 659.25, 0.28, 0.13)
      this.scheduleBellNote(ctx, t + 0.13, 783.99, 0.36, 0.14)
      this.scheduleBellNote(ctx, t + 0.195, 1046.5, 0.58, 0.17)
    })
  }

  /**
   * Efek suara bernada turun lembut saat menjawab soal kuis dengan salah (Incorrect Sound Effect)
   */
  public playIncorrect(): void {
    if (!this.enabled) return

    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now()
    if (nowMs - this.lastXpTimestamp < 120) return
    this.lastFeedbackTimestamp = nowMs

    this.withAudioContext((ctx) => {
      const t = ctx.currentTime
      // Dua nada turun lembut (Eb4 -> D4, lalu Bb3 -> F#3)
      this.scheduleErrorNote(ctx, t, 311.13, 293.66, 0.13, 0.15)
      this.scheduleErrorNote(ctx, t + 0.12, 233.08, 185.0, 0.26, 0.17)
    })
  }
}

export const soundService = new SoundService()
