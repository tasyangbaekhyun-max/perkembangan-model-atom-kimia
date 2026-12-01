interface RepresentationVisualProps {
  modelId: string
  level: 'macroscopic' | 'submicroscopic' | 'symbolic'
}

export function RepresentationVisual({ modelId, level }: RepresentationVisualProps) {
  const renderGraphic = () => {
    // 1. DEMOCRITUS
    if (modelId === 'democritus') {
      if (level === 'macroscopic') {
        return (
          <svg viewBox="0 0 220 100" className="w-full h-24">
            <rect width="220" height="100" rx="12" fill="#f0f9ff" />
            {/* Potongan emas / batu yang dibelah hingga batas terkecil */}
            <polygon points="30,68 48,36 74,40 66,72" fill="#f59e0b" stroke="#b45309" strokeWidth="1.5" />
            <path d="M84,54 L106,54" stroke="#0284c7" strokeWidth="2" strokeDasharray="3,2" />
            <polygon points="102,50 109,54 102,58" fill="#0284c7" />
            <polygon points="118,62 128,45 142,48 136,64" fill="#fbbf24" stroke="#b45309" strokeWidth="1.3" />
            <path d="M150,54 L168,54" stroke="#0284c7" strokeWidth="2" strokeDasharray="3,2" />
            <polygon points="164,50 171,54 164,58" fill="#0284c7" />
            <circle cx="186" cy="54" r="6" fill="#d97706" stroke="#78350f" strokeWidth="1.2" />
            <text x="110" y="90" textAnchor="middle" fontSize="9" fontWeight="700" fill="#0369a1">
              Pemotongan Materi Hingga Batas Terkecil
            </text>
          </svg>
        )
      }
      if (level === 'submicroscopic') {
        return (
          <svg viewBox="0 0 220 100" className="w-full h-24">
            <rect width="220" height="100" rx="12" fill="#ecfdf5" />
            {/* Partikel pejal geometris tanpa rongga di ruang hampa */}
            <circle cx="58" cy="46" r="18" fill="#10b981" stroke="#047857" strokeWidth="1.8" />
            <circle cx="52" cy="40" r="4" fill="#a7f3d0" opacity="0.6" />
            <polygon points="108,28 128,46 116,66 96,60" fill="#34d399" stroke="#047857" strokeWidth="1.8" />
            <rect x="148" y="32" width="28" height="28" rx="4" fill="#059669" stroke="#064e3b" strokeWidth="1.8" />
            <text x="110" y="88" textAnchor="middle" fontSize="9" fontWeight="700" fill="#047857">
              Partikel Pejal Tak Terbagi di Ruang Hampa
            </text>
          </svg>
        )
      }
      return (
        <svg viewBox="0 0 220 100" className="w-full h-24">
          <rect width="220" height="100" rx="12" fill="#faf5ff" />
          <text x="110" y="34" textAnchor="middle" fontSize="14" fontWeight="900" fill="#6b21a8">
            a + tomos = Atomos
          </text>
          <rect x="28" y="46" width="68" height="22" rx="6" fill="#f3e8ff" stroke="#a855f7" />
          <text x="62" y="60" textAnchor="middle" fontSize="9" fontWeight="700" fill="#6b21a8">a = tidak</text>
          <rect x="114" y="46" width="78" height="22" rx="6" fill="#f3e8ff" stroke="#a855f7" />
          <text x="153" y="60" textAnchor="middle" fontSize="9" fontWeight="700" fill="#6b21a8">tomos = terbagi</text>
          <text x="110" y="88" textAnchor="middle" fontSize="9" fontWeight="700" fill="#7e22ce">
            Konsep Filosofis Yunani Kuno
          </text>
        </svg>
      )
    }

    // 2. DALTON
    if (modelId === 'dalton') {
      if (level === 'macroscopic') {
        return (
          <svg viewBox="0 0 220 100" className="w-full h-24">
            <rect width="220" height="100" rx="12" fill="#f0f9ff" />
            {/* Timbangan Hukum Kekekalan Massa / Reaksi H2 + O2 -> H2O */}
            <line x1="55" y1="68" x2="165" y2="68" stroke="#0369a1" strokeWidth="3" strokeLinecap="round" />
            <polygon points="110,68 102,82 118,82" fill="#0284c7" />
            <rect x="46" y="42" width="38" height="22" rx="5" fill="#bae6fd" stroke="#0284c7" />
            <text x="65" y="56" textAnchor="middle" fontSize="9" fontWeight="800" fill="#0c4a6e">H₂ + O₂</text>
            <rect x="136" y="42" width="38" height="22" rx="5" fill="#7dd3fc" stroke="#0284c7" />
            <text x="155" y="56" textAnchor="middle" fontSize="9" fontWeight="800" fill="#0c4a6e">H₂O</text>
            <text x="110" y="25" textAnchor="middle" fontSize="9" fontWeight="700" fill="#0369a1">
              Massa Sebelum = Massa Sesudah
            </text>
          </svg>
        )
      }
      if (level === 'submicroscopic') {
        return (
          <svg viewBox="0 0 220 100" className="w-full h-24">
            <rect width="220" height="100" rx="12" fill="#ecfdf5" />
            {/* Bola pejal berbeda ukuran & warna bergabung */}
            <circle cx="52" cy="48" r="14" fill="#059669" stroke="#064e3b" strokeWidth="1.5" />
            <text x="52" y="51" textAnchor="middle" fontSize="9" fontWeight="800" fill="#fff">O</text>
            <circle cx="86" cy="48" r="9" fill="#34d399" stroke="#065f46" strokeWidth="1.5" />
            <text x="86" y="51" textAnchor="middle" fontSize="8" fontWeight="800" fill="#064e3b">H</text>
            <text x="112" y="52" textAnchor="middle" fontSize="13" fontWeight="900" fill="#047857">→</text>
            <circle cx="152" cy="48" r="14" fill="#059669" stroke="#064e3b" strokeWidth="1.5" />
            <circle cx="135" cy="56" r="8" fill="#34d399" stroke="#065f46" strokeWidth="1.3" />
            <circle cx="169" cy="56" r="8" fill="#34d399" stroke="#065f46" strokeWidth="1.3" />
            <text x="110" y="86" textAnchor="middle" fontSize="9" fontWeight="700" fill="#047857">
              Bola Pejal Berkombinasi Membentuk Senyawa
            </text>
          </svg>
        )
      }
      return (
        <svg viewBox="0 0 220 100" className="w-full h-24">
          <rect width="220" height="100" rx="12" fill="#faf5ff" />
          <text x="110" y="42" textAnchor="middle" fontSize="16" fontWeight="900" fill="#6b21a8">
            2H₂ + O₂ → 2H₂O
          </text>
          <text x="110" y="64" textAnchor="middle" fontSize="10.5" fontWeight="800" fill="#7e22ce">
            C + O₂ → CO₂  |  2C + O₂ → 2CO
          </text>
          <text x="110" y="88" textAnchor="middle" fontSize="9" fontWeight="700" fill="#7e22ce">
            Persamaan Reaksi Kimia Sederhana
          </text>
        </svg>
      )
    }

    // 3. THOMSON
    if (modelId === 'thomson') {
      if (level === 'macroscopic') {
        return (
          <svg viewBox="0 0 220 100" className="w-full h-24">
            <rect width="220" height="100" rx="12" fill="#f0f9ff" />
            {/* Tabung Sinar Katoda */}
            <rect x="25" y="34" width="170" height="32" rx="16" fill="#e0f2fe" stroke="#0284c7" strokeWidth="2" />
            <rect x="34" y="43" width="10" height="14" fill="#475569" />
            <path d="M44,50 Q110,50 178,38" fill="none" stroke="#22d3ee" strokeWidth="3" />
            <rect x="100" y="22" width="26" height="8" rx="2" fill="#ef4444" />
            <text x="113" y="29" textAnchor="middle" fontSize="7" fontWeight="900" fill="#fff">+</text>
            <text x="110" y="86" textAnchor="middle" fontSize="9" fontWeight="700" fill="#0369a1">
              Pembelokan Sinar Katoda Menuju Kutub (+)
            </text>
          </svg>
        )
      }
      if (level === 'submicroscopic') {
        return (
          <svg viewBox="0 0 220 100" className="w-full h-24">
            <rect width="220" height="100" rx="12" fill="#ecfdf5" />
            {/* Model Roti Kismis */}
            <circle cx="110" cy="46" r="30" fill="#fde68a" stroke="#d97706" strokeWidth="2" />
            <text x="110" y="29" textAnchor="middle" fontSize="10" fontWeight="900" fill="#b45309">+</text>
            <circle cx="95" cy="40" r="5" fill="#0284c7" />
            <text x="95" y="42.5" textAnchor="middle" fontSize="7" fontWeight="900" fill="#fff">-</text>
            <circle cx="124" cy="42" r="5" fill="#0284c7" />
            <text x="124" y="44.5" textAnchor="middle" fontSize="7" fontWeight="900" fill="#fff">-</text>
            <circle cx="108" cy="58" r="5" fill="#0284c7" />
            <text x="108" y="60.5" textAnchor="middle" fontSize="7" fontWeight="900" fill="#fff">-</text>
            <text x="110" y="90" textAnchor="middle" fontSize="9" fontWeight="700" fill="#047857">
              Elektron (-) Tersebar di Bola Bermuatan (+)
            </text>
          </svg>
        )
      }
      return (
        <svg viewBox="0 0 220 100" className="w-full h-24">
          <rect width="220" height="100" rx="12" fill="#faf5ff" />
          <text x="110" y="38" textAnchor="middle" fontSize="15" fontWeight="900" fill="#6b21a8">
            e / m = -1,76 × 10⁸ C/g
          </text>
          <text x="110" y="60" textAnchor="middle" fontSize="11" fontWeight="800" fill="#7e22ce">
            q(elektron) = -1,6 × 10⁻¹⁹ C
          </text>
          <text x="110" y="86" textAnchor="middle" fontSize="9" fontWeight="700" fill="#7e22ce">
            Rasio Muatan terhadap Massa Elektron
          </text>
        </svg>
      )
    }

    // 4. RUTHERFORD
    if (modelId === 'rutherford') {
      if (level === 'macroscopic') {
        return (
          <svg viewBox="0 0 220 100" className="w-full h-24">
            <rect width="220" height="100" rx="12" fill="#f0f9ff" />
            {/* Lempeng Emas & Sinar Alfa */}
            <rect x="110" y="20" width="6" height="56" fill="#f59e0b" stroke="#b45309" />
            <line x1="30" y1="36" x2="185" y2="36" stroke="#ef4444" strokeWidth="2" />
            <line x1="30" y1="48" x2="110" y2="48" stroke="#ef4444" strokeWidth="2" />
            <path d="M110,48 L65,26" stroke="#ef4444" strokeWidth="2" strokeDasharray="3,2" />
            <line x1="30" y1="62" x2="185" y2="62" stroke="#ef4444" strokeWidth="2" />
            <text x="110" y="90" textAnchor="middle" fontSize="9" fontWeight="700" fill="#0369a1">
              Hamburan Partikel Alfa pada Lempeng Emas
            </text>
          </svg>
        )
      }
      if (level === 'submicroscopic') {
        return (
          <svg viewBox="0 0 220 100" className="w-full h-24">
            <rect width="220" height="100" rx="12" fill="#ecfdf5" />
            <ellipse cx="110" cy="46" rx="44" ry="18" fill="none" stroke="#10b981" strokeWidth="1.3" transform="rotate(25 110 46)" />
            <ellipse cx="110" cy="46" rx="44" ry="18" fill="none" stroke="#10b981" strokeWidth="1.3" transform="rotate(-25 110 46)" />
            <circle cx="110" cy="46" r="7" fill="#ef4444" stroke="#991b1b" strokeWidth="1.5" />
            <text x="110" y="49" textAnchor="middle" fontSize="8" fontWeight="900" fill="#fff">+</text>
            <circle cx="75" cy="36" r="3.5" fill="#0284c7" />
            <circle cx="145" cy="56" r="3.5" fill="#0284c7" />
            <text x="110" y="88" textAnchor="middle" fontSize="9" fontWeight="700" fill="#047857">
              Inti Padat Bermuatan (+) &amp; Ruang Hampa Luas
            </text>
          </svg>
        )
      }
      return (
        <svg viewBox="0 0 220 100" className="w-full h-24">
          <rect width="220" height="100" rx="12" fill="#faf5ff" />
          <text x="110" y="36" textAnchor="middle" fontSize="14" fontWeight="900" fill="#6b21a8">
            ⁴₂He²⁺ + ¹⁹⁷₇₉Au → Hamburan α
          </text>
          <text x="110" y="58" textAnchor="middle" fontSize="10" fontWeight="800" fill="#7e22ce">
            d(atom) ≈ 10⁻¹⁰ m  |  d(inti) ≈ 10⁻¹⁵ m
          </text>
          <text x="110" y="86" textAnchor="middle" fontSize="9" fontWeight="700" fill="#7e22ce">
            Notasi Partikel Alfa &amp; Skala Inti Atom
          </text>
        </svg>
      )
    }

    // 5. BOHR
    if (modelId === 'bohr') {
      if (level === 'macroscopic') {
        return (
          <svg viewBox="0 0 220 100" className="w-full h-24">
            <rect width="220" height="100" rx="12" fill="#f0f9ff" />
            {/* Spektrum Garis Emisi Hidrogen */}
            <rect x="24" y="24" width="172" height="44" rx="8" fill="#0f172a" />
            <line x1="56" y1="28" x2="56" y2="64" stroke="#a855f7" strokeWidth="2.5" />
            <line x1="78" y1="28" x2="78" y2="64" stroke="#3b82f6" strokeWidth="2.5" />
            <line x1="112" y1="28" x2="112" y2="64" stroke="#06b6d4" strokeWidth="2.5" />
            <line x1="164" y1="28" x2="164" y2="64" stroke="#ef4444" strokeWidth="3" />
            <text x="110" y="88" textAnchor="middle" fontSize="9" fontWeight="700" fill="#0369a1">
              Spektrum Garis Diskrit Lampu Gas Hidrogen
            </text>
          </svg>
        )
      }
      if (level === 'submicroscopic') {
        return (
          <svg viewBox="0 0 220 100" className="w-full h-24">
            <rect width="220" height="100" rx="12" fill="#ecfdf5" />
            <circle cx="110" cy="46" r="32" fill="none" stroke="#10b981" strokeWidth="1.3" strokeDasharray="3,2" />
            <circle cx="110" cy="46" r="20" fill="none" stroke="#059669" strokeWidth="1.5" />
            <circle cx="110" cy="46" r="6" fill="#ef4444" />
            <circle cx="142" cy="46" r="4" fill="#0284c7" />
            <circle cx="130" cy="46" r="4" fill="#0284c7" opacity="0.4" />
            <path d="M140,41 Q136,34 131,41" fill="none" stroke="#f59e0b" strokeWidth="2" />
            <text x="110" y="90" textAnchor="middle" fontSize="9" fontWeight="700" fill="#047857">
              Kulit Energi Terkuantisasi (n = 1, 2, 3...)
            </text>
          </svg>
        )
      }
      return (
        <svg viewBox="0 0 220 100" className="w-full h-24">
          <rect width="220" height="100" rx="12" fill="#faf5ff" />
          <text x="110" y="36" textAnchor="middle" fontSize="14" fontWeight="900" fill="#6b21a8">
            ΔE = E₂ - E₁ = h · ν
          </text>
          <text x="110" y="58" textAnchor="middle" fontSize="11" fontWeight="800" fill="#7e22ce">
            Eₙ = -13,6 / n² eV
          </text>
          <text x="110" y="86" textAnchor="middle" fontSize="9" fontWeight="700" fill="#7e22ce">
            Persamaan Kuantisasi Energi Bohr
          </text>
        </svg>
      )
    }

    // 6. QUANTUM (Default fallback for quantum)
    if (level === 'macroscopic') {
      return (
        <svg viewBox="0 0 220 100" className="w-full h-24">
          <rect width="220" height="100" rx="12" fill="#f0f9ff" />
          {/* Efek Zeeman / Spektrum Resolusi Tinggi & Difraksi Elektron */}
          <rect x="28" y="24" width="164" height="44" rx="8" fill="#0f172a" />
          <line x1="76" y1="28" x2="76" y2="64" stroke="#38bdf8" strokeWidth="1.5" />
          <line x1="80" y1="28" x2="80" y2="64" stroke="#38bdf8" strokeWidth="1.5" />
          <line x1="136" y1="28" x2="136" y2="64" stroke="#f43f5e" strokeWidth="1.5" />
          <line x1="140" y1="28" x2="140" y2="64" stroke="#f43f5e" strokeWidth="1.5" />
          <line x1="144" y1="28" x2="144" y2="64" stroke="#f43f5e" strokeWidth="1.5" />
          <text x="110" y="88" textAnchor="middle" fontSize="9" fontWeight="700" fill="#0369a1">
            Pemisahan Garis Spektrum (Efek Zeeman)
          </text>
        </svg>
      )
    }
    if (level === 'submicroscopic') {
      return (
        <svg viewBox="0 0 220 100" className="w-full h-24">
          <rect width="220" height="100" rx="12" fill="#ecfdf5" />
          <defs>
            <radialGradient id="cloud" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#10b981" stopOpacity="0.8" />
              <stop offset="55%" stopColor="#34d399" stopOpacity="0.35" />
              <stop offset="100%" stopColor="#ecfdf5" stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx="110" cy="46" r="34" fill="url(#cloud)" />
          <circle cx="110" cy="46" r="4.5" fill="#ef4444" />
          <circle cx="98" cy="38" r="1.5" fill="#065f46" />
          <circle cx="122" cy="52" r="1.5" fill="#065f46" />
          <circle cx="104" cy="56" r="1.5" fill="#065f46" />
          <circle cx="118" cy="36" r="1.5" fill="#065f46" />
          <text x="110" y="90" textAnchor="middle" fontSize="9" fontWeight="700" fill="#047857">
            Awan Probabilitas Orbital Elektron (Ψ²)
          </text>
        </svg>
      )
    }
    return (
      <svg viewBox="0 0 220 100" className="w-full h-24">
        <rect width="220" height="100" rx="12" fill="#faf5ff" />
        <text x="110" y="36" textAnchor="middle" fontSize="14" fontWeight="900" fill="#6b21a8">
          ĤΨ = EΨ  |  1s² 2s² 2p⁶
        </text>
        <text x="110" y="58" textAnchor="middle" fontSize="10" fontWeight="800" fill="#7e22ce">
          Bilangan Kuantum (n, l, m, s)
        </text>
        <text x="110" y="86" textAnchor="middle" fontSize="9" fontWeight="700" fill="#7e22ce">
          Persamaan Gelombang Schrödinger &amp; Orbital
        </text>
      </svg>
    )
  }

  return (
    <div className="w-full rounded-xl overflow-hidden border border-white/80 shadow-2xs bg-white/80 my-1">
      {renderGraphic()}
    </div>
  )
}
