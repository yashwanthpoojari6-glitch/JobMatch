import { useTranslation } from 'react-i18next';
import { Check, Zap } from 'lucide-react';

/**
 * AuthHeroIllustration — Editorial isometric flat-vector GPS dispatch scene
 * Palette: #16A34A, #22C55E, #DCFCE7, #1E293B, #64748B, #E2E8F0, #FFFFFF
 */
export default function AuthHeroIllustration() {
  const { t } = useTranslation();
  return (
    <div className="relative w-full max-w-[440px] xl:max-w-[490px] mx-auto select-none">
      {/* Main Editorial Isometric Vector Scene */}
      <svg
        viewBox="0 0 560 300"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full max-h-[215px] xl:max-h-[235px] h-auto drop-shadow-[0_14px_28px_rgba(6,78,59,0.09)]"
        aria-hidden="true"
      >
        {/* Soft Elliptical Floor Shadow */}
        <ellipse cx="285" cy="264" rx="220" ry="26" fill="#DCFCE7" fillOpacity="0.65" />
        <ellipse cx="285" cy="264" rx="165" ry="16" fill="#BBF7D0" fillOpacity="0.45" />

        {/* Subtle Decorative Dashed Path on Floor */}
        <path
          d="M110 250 Q 170 282, 260 272 T 425 256"
          stroke="#16A34A"
          strokeOpacity="0.3"
          strokeWidth="1.5"
          strokeDasharray="4 4"
        />

        {/* Top-Right Subtle Gear Silhouette */}
        <g transform="translate(418, 68)" opacity="0.55">
          <circle cx="22" cy="22" r="14" stroke="#94A3B8" strokeWidth="4" fill="#F1F5F9" />
          <circle cx="22" cy="22" r="6" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="2" />
          <path
            d="M22 2V7M22 37V42M2 22H7M37 22H42M8 8L11.5 11.5M32.5 32.5L36 36M36 8L32.5 11.5M11.5 32.5L8 36"
            stroke="#94A3B8"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
        </g>

        {/* Top-Right Radar Pie Accent */}
        <g transform="translate(362, 22)">
          <circle cx="24" cy="24" r="22" stroke="#CBD5E1" strokeWidth="1" strokeDasharray="3 3" />
          <circle cx="24" cy="24" r="14" stroke="#86EFAC" strokeWidth="1" />
          <path d="M24 24 L24 4 A20 20 0 0 1 42 16 Z" fill="#22C55E" fillOpacity="0.35" />
          <circle cx="24" cy="24" r="3" fill="#16A34A" />
        </g>

        {/* 4-Point Green Sparkles */}
        <path d="M432 28 L434.5 35.5 L442 38 L434.5 40.5 L432 48 L429.5 40.5 L422 38 L429.5 35.5 Z" fill="#16A34A" className="animate-twinkle" />
        <path d="M454 52 L455.5 56.5 L460 58 L455.5 59.5 L454 64 L452.5 59.5 L448 58 L452.5 56.5 Z" fill="#22C55E" className="animate-twinkle" />
        <path d="M168 42 L170 47 L175 49 L170 51 L168 56 L166 51 L161 49 L166 47 Z" fill="#22C55E" fillOpacity="0.7" className="animate-twinkle" />

        {/* ============================================================== */}
        {/* CENTERPIECE: ISOMETRIC DESKTOP MONITOR + LIVE GPS MAP          */}
        {/* ============================================================== */}
        <g>
          {/* Metallic Monitor Stand Base */}
          <path
            d="M276 210 L328 232 L308 242 L256 220 Z"
            fill="#CBD5E1"
            stroke="#64748B"
            strokeWidth="1.2"
          />
          <path d="M286 184 L302 192 L296 222 L280 214 Z" fill="#94A3B8" stroke="#64748B" strokeWidth="1.2" />

          {/* Monitor Outer Bezel (Angled Isometric) */}
          <path
            d="M210 38 L398 118 C403 120 406 125 406 131 L406 218 C406 223 402 225 397 223 L209 143 C204 141 201 136 201 130 L201 43 C201 38 205 36 210 38 Z"
            fill="#1E293B"
            stroke="#0F172A"
            strokeWidth="2"
          />

          {/* Monitor Inner Screen (Mint-White Map Canvas) */}
          <path
            d="M214 48 L394 125 L394 211 L214 134 Z"
            fill="#F8FAFC"
            stroke="#334155"
            strokeWidth="1"
          />

          {/* Green Top App Header Bar on Monitor */}
          <path d="M214 48 L394 125 L394 137 L214 60 Z" fill="#16A34A" />
          <circle cx="222" cy="58" r="2.2" fill="#FFFFFF" fillOpacity="0.85" />
          <circle cx="229" cy="61" r="2.2" fill="#BBF7D0" />
          <circle cx="236" cy="64" r="2.2" fill="#86EFAC" />

          {/* Left Sidebar UI inside Monitor */}
          <path d="M214 60 L254 77 L254 151 L214 134 Z" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="0.8" />
          <path d="M220 74 L246 85" stroke="#16A34A" strokeWidth="3" strokeLinecap="round" />
          <path d="M220 86 L242 95" stroke="#CBD5E1" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M220 96 L244 106" stroke="#CBD5E1" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M220 108 L238 116" stroke="#86EFAC" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M220 120 L244 130" stroke="#E2E8F0" strokeWidth="2.5" strokeLinecap="round" />

          {/* Map Area (Bengaluru Grid Roads + Green Parks) */}
          <path d="M254 77 L394 137 L394 211 L254 151 Z" fill="#F0FDF4" />
          {/* Park Polygons */}
          <path d="M270 96 L305 111 L298 130 L264 115 Z" fill="#DCFCE7" />
          <path d="M335 128 L376 146 L368 176 L326 158 Z" fill="#DCFCE7" />

          {/* Road Grid Lines */}
          <path d="M254 98 L394 158" stroke="#FFFFFF" strokeWidth="3" />
          <path d="M254 124 L394 184" stroke="#FFFFFF" strokeWidth="2.5" />
          <path d="M286 91 L276 160" stroke="#FFFFFF" strokeWidth="2.5" />
          <path d="M326 108 L316 177" stroke="#FFFFFF" strokeWidth="3" />
          <path d="M362 124 L352 193" stroke="#FFFFFF" strokeWidth="2.5" />

          {/* Emerald Live GPS Route Path */}
          <path
            d="M282 114 L322 131 L318 156 L364 176"
            stroke="#16A34A"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray="5 3"
          />

          {/* Pulsing Radar Circle on Map */}
          <ellipse cx="364" cy="176" rx="18" ry="11" fill="#22C55E" fillOpacity="0.18" />
          <ellipse cx="364" cy="176" rx="10" ry="6" fill="#22C55E" fillOpacity="0.32" />

          {/* Location Pin 1 (Left-Center on Map) */}
          <g transform="translate(274, 92)">
            <path
              d="M8 0 C3.6 0 0 3.6 0 8 C0 13.8 8 22 8 22 C8 22 16 13.8 16 8 C16 3.6 12.4 0 8 0 Z"
              fill="#16A34A"
            />
            <circle cx="8" cy="8" r="3" fill="#FFFFFF" />
          </g>

          {/* Location Pin 2 (Right on Map) */}
          <g transform="translate(356, 148)">
            <path
              d="M9 0 C4 0 0 4 0 9 C0 15.5 9 24 9 24 C9 24 18 15.5 18 9 C18 4 14 0 9 0 Z"
              fill="#15803D"
            />
            <circle cx="9" cy="9" r="3.5" fill="#FFFFFF" />
          </g>

          {/* Floating Mini Keyboard & Mouse on Desk */}
          <path
            d="M174 222 L248 254 L276 240 L202 208 Z"
            fill="#FFFFFF"
            stroke="#94A3B8"
            strokeWidth="1.2"
          />
          <path d="M188 222 L246 247" stroke="#CBD5E1" strokeWidth="2" strokeDasharray="5 3" />
          <path d="M196 218 L254 243" stroke="#CBD5E1" strokeWidth="2" strokeDasharray="5 3" />
          <path d="M204 214 L262 239" stroke="#CBD5E1" strokeWidth="2" strokeDasharray="5 3" />
          {/* Mouse */}
          <ellipse cx="292" cy="256" rx="10" ry="6" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="1.2" />
        </g>

        {/* ============================================================== */}
        {/* LEFT CHARACTER: SEATED WORKER / DEV ON STOOL WITH LAPTOP       */}
        {/* ============================================================== */}
        <g>
          {/* Green Upward Trend Arrow Floating Above */}
          <path
            d="M148 154 L162 138 L170 144 L186 124"
            stroke="#16A34A"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path d="M178 123 L188 122 L187 132" stroke="#16A34A" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />

          {/* Isometric Cube Stool */}
          <path d="M100 182 L134 166 L166 180 L132 196 Z" fill="#F1F5F9" stroke="#64748B" strokeWidth="1.2" />
          <path d="M100 182 L132 196 L132 234 L100 220 Z" fill="#E2E8F0" stroke="#64748B" strokeWidth="1.2" />
          <path d="M132 196 L166 180 L166 218 L132 234 Z" fill="#CBD5E1" stroke="#64748B" strokeWidth="1.2" />

          {/* Person Seated */}
          <circle cx="136" cy="140" r="8" fill="#1E293B" />
          <circle cx="137" cy="142" r="6.5" fill="#FDE68A" />
          <path d="M130 139 C130 134 143 134 143 139 C140 137 133 137 130 139 Z" fill="#1E293B" />
          {/* Green Shirt */}
          <path d="M124 152 C124 148 148 148 148 155 L146 180 L122 178 Z" fill="#16A34A" />
          {/* Dark Pants */}
          <path d="M122 178 L146 180 L164 196 L156 226 L146 224 L151 200 L134 194 Z" fill="#1E293B" />
          {/* Laptop */}
          <path d="M142 176 L164 168 L174 174 L152 182 Z" fill="#FFFFFF" stroke="#475569" strokeWidth="1.2" />
          <path d="M164 168 L169 152 L177 156 L172 173 Z" fill="#E2E8F0" stroke="#475569" strokeWidth="1.2" />
        </g>

        {/* ============================================================== */}
        {/* CENTER-LEFT CHARACTER: STANDING USER WITH SMARTPHONE           */}
        {/* ============================================================== */}
        <g>
          {/* Legs */}
          <path d="M174 222 L172 254 L179 256 L181 224 Z" fill="#1E293B" />
          <path d="M183 224 L185 256 L192 254 L189 222 Z" fill="#334155" />
          {/* Tunic / Shirt */}
          <path d="M168 186 C168 181 190 181 191 188 L194 224 L168 224 Z" fill="#22C55E" />
          {/* Head & Hair */}
          <circle cx="179" cy="174" r="7" fill="#FDE68A" />
          <path d="M172 174 C172 165 186 165 186 174 C186 178 184 182 182 184 L172 182 Z" fill="#1E293B" />
          {/* Arm & Phone */}
          <path d="M186 192 L198 198" stroke="#15803D" strokeWidth="4" strokeLinecap="round" />
          <rect x="196" y="188" width="8" height="14" rx="2" fill="#1E293B" transform="rotate(14 196 188)" />
          <rect x="197.5" y="190" width="5" height="9" rx="1" fill="#DCFCE7" transform="rotate(14 196 188)" />
        </g>

        {/* ============================================================== */}
        {/* RIGHT CHARACTER: COORDINATOR GESTURING TOWARD LIVE MAP         */}
        {/* ============================================================== */}
        <g>
          {/* Legs */}
          <path d="M394 222 L391 260 L398 262 L402 224 Z" fill="#1E293B" />
          <path d="M405 224 L409 262 L416 260 L413 222 Z" fill="#0F172A" />
          {/* Emerald Shirt */}
          <path d="M390 184 C390 179 415 179 417 186 L418 224 L390 224 Z" fill="#16A34A" />
          {/* Gesture Arm pointing to Map */}
          <path d="M391 190 L372 178" stroke="#16A34A" strokeWidth="4.5" strokeLinecap="round" />
          {/* Clipboard in other hand */}
          <rect x="404" y="198" width="16" height="20" rx="2" fill="#FFFFFF" stroke="#475569" strokeWidth="1.2" transform="rotate(-12 404 198)" />
          <path d="M408 204 L416 202 M409 209 L417 207" stroke="#22C55E" strokeWidth="1.5" strokeLinecap="round" />
          {/* Head */}
          <circle cx="403" cy="171" r="7.5" fill="#FDE68A" />
          <path d="M395.5 169 C396 162 411 162 411 170 C407 167 399 167 395.5 169 Z" fill="#1E293B" />
        </g>

        {/* ============================================================== */}
        {/* OFFICE POTTED PLANTS (LEFT & RIGHT)                            */}
        {/* ============================================================== */}
        {/* Left Potted Plant */}
        <g transform="translate(76, 198)">
          <path d="M6 28 L26 28 L23 44 L9 44 Z" fill="#FFFFFF" stroke="#64748B" strokeWidth="1.2" />
          <path d="M16 28 C12 18 4 14 4 6 C12 8 16 16 16 28 Z" fill="#16A34A" />
          <path d="M16 28 C16 16 18 6 24 2 C26 10 22 20 16 28 Z" fill="#22C55E" />
          <path d="M16 28 C20 20 28 16 32 10 C30 20 24 26 16 28 Z" fill="#15803D" />
        </g>

        {/* Right Potted Plant */}
        <g transform="translate(432, 194)">
          <path d="M8 38 L32 38 L28 58 L12 58 Z" fill="#FFFFFF" stroke="#64748B" strokeWidth="1.2" />
          <path d="M20 38 C14 24 4 18 2 8 C12 10 18 22 20 38 Z" fill="#16A34A" />
          <path d="M20 38 C19 20 22 6 30 0 C32 12 27 26 20 38 Z" fill="#22C55E" />
          <path d="M20 38 C26 26 36 22 42 14 C38 26 30 34 20 38 Z" fill="#15803D" />
        </g>
      </svg>

      {/* ── Floating Pill 1: Top-Left Active Dispatch ─────────────────────── */}
      <div className="pointer-events-none absolute top-[9%] left-[2%] animate-float-slow bg-white/95 backdrop-blur-md border border-slate-200/80 shadow-[0_8px_24px_rgba(15,23,42,0.08)] rounded-xl px-3 py-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-slate-700">
        <Zap className="h-3.5 w-3.5 text-[#16A34A] fill-[#16A34A]" />
        <span>{t('auth.activeDispatch', 'Active Dispatch • Bengaluru Metro')}</span>
      </div>

      {/* ── Floating Pill 2: Mid-Left Instant Verification ────────────────── */}
      <div className="pointer-events-none absolute top-[35%] -left-[1%] animate-float-slow-delayed bg-white/95 backdrop-blur-md border border-slate-200/80 shadow-[0_8px_24px_rgba(15,23,42,0.08)] rounded-xl px-3 py-2 flex items-center gap-2">
        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#22C55E] text-white shadow-xs">
          <Check className="h-3 w-3 stroke-[3]" />
        </span>
        <div className="leading-tight">
          <div className="text-[11px] font-bold text-slate-800">{t('auth.heroInstant10Digit', 'Instant 10-Digit')}</div>
          <div className="text-[11px] font-bold text-slate-800">{t('auth.heroVerification', 'Verification')}</div>
        </div>
      </div>

      {/* ── Floating Pill 3: Bottom-Left Live Status ────────────────────── */}
      <div className="pointer-events-none absolute bottom-[3%] left-[10%] animate-float-slow-alt bg-white/95 backdrop-blur-md border border-slate-200/80 shadow-[0_8px_24px_rgba(15,23,42,0.08)] rounded-xl px-3 py-1.5 flex items-start gap-2">
        <span className="relative mt-1 flex h-2 w-2 shrink-0">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
          <span className="relative inline-flex rounded-full h-2 w-2 bg-[#22C55E]" />
        </span>
        <div className="leading-tight">
          <div className="text-[10.5px] font-semibold text-slate-600">{t('auth.heroStatusLabel', 'Live Status:')}</div>
          <div className="text-[11px] font-bold text-[#16A34A]">{t('auth.heroOnlineWord', 'Online')}</div>
        </div>
      </div>
    </div>
  );
}
