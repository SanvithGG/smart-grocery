import { Store, Zap } from 'lucide-react'

export default function StoreLogoBadge({ storeName, className = '' }) {
  const s = (storeName || '').toLowerCase()

  if (s.includes('blinkit')) {
    return (
      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#f7c500] text-slate-950 font-extrabold text-xs tracking-tight ${className}`}>
        <span className="bg-slate-950 text-[#f7c500] w-4 h-4 rounded-full flex items-center justify-center text-[10px] font-black" aria-hidden="true">b</span>
        Blinkit
      </span>
    )
  }
  if (s.includes('instamart') || s.includes('swiggy')) {
    return (
      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#c2410c] text-white font-extrabold text-xs tracking-tight ${className}`}>
        <span className="bg-white text-[#c2410c] w-4 h-4 rounded-full flex items-center justify-center text-[10px] font-black" aria-hidden="true">i</span>
        Swiggy Instamart
      </span>
    )
  }
  if (s.includes('zepto')) {
    return (
      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#3b0066] text-white font-extrabold text-xs tracking-tight ${className}`}>
        <Zap className="w-3.5 h-3.5 fill-amber-300 text-amber-300 shrink-0" aria-hidden="true" />
        Zepto
      </span>
    )
  }
  if (s.includes('amazon')) {
    return (
      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#131921] text-[#ffb347] font-extrabold text-xs tracking-tight ${className}`}>
        <span className="text-white text-xs font-black" aria-hidden="true">a</span>
        Amazon India
      </span>
    )
  }
  if (s.includes('flipkart')) {
    return (
      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#1d4ed8] text-white font-extrabold text-xs tracking-tight ${className}`}>
        <span className="bg-[#ffe500] text-[#1e3a8a] w-4 h-4 rounded-full flex items-center justify-center text-[10px] font-black" aria-hidden="true">f</span>
        Flipkart
      </span>
    )
  }
  if (s.includes('bigbasket')) {
    return (
      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#84c225] text-slate-950 font-extrabold text-xs tracking-tight ${className}`}>
        <span className="bg-slate-950 text-[#84c225] w-4 h-4 rounded-full flex items-center justify-center text-[10px] font-black" aria-hidden="true">bb</span>
        BigBasket
      </span>
    )
  }

  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-800 text-white font-bold text-xs ${className}`}>
      <Store className="w-3.5 h-3.5" aria-hidden="true" />
      {storeName}
    </span>
  )
}
