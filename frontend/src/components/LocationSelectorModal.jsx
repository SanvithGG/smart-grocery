import { useId, useState } from 'react'
import { MapPin, Navigation, Check, Building2, Loader2 } from 'lucide-react'
import Modal from './ui/Modal'

const POPULAR_LOCATIONS = [
  { pincode: '560038', city: 'Indiranagar, Bangalore', state: 'Karnataka' },
  { pincode: '560034', city: 'Koramangala, Bangalore', state: 'Karnataka' },
  { pincode: '560100', city: 'Electronic City, Bangalore', state: 'Karnataka' },
  { pincode: '400050', city: 'Bandra West, Mumbai', state: 'Maharashtra' },
  { pincode: '400058', city: 'Andheri West, Mumbai', state: 'Maharashtra' },
  { pincode: '110001', city: 'Connaught Place, New Delhi', state: 'Delhi NCR' },
  { pincode: '122002', city: 'Cyber City, Gurgaon', state: 'Haryana' },
  { pincode: '500081', city: 'Hitec City, Hyderabad', state: 'Telangana' },
  { pincode: '411038', city: 'Kothrud, Pune', state: 'Maharashtra' },
  { pincode: '600017', city: 'T. Nagar, Chennai', state: 'Tamil Nadu' },
  { pincode: '700091', city: 'Salt Lake, Kolkata', state: 'West Bengal' },
]

export default function LocationSelectorModal({
  isOpen,
  onClose,
  currentLocation,
  onSelectLocation
}) {
  const [customPincode, setCustomPincode] = useState('')
  const [error, setError] = useState('')
  const [detecting, setDetecting] = useState(false)
  const pincodeInputId = useId()

  const handleApplyCustomPincode = (e) => {
    e.preventDefault()
    const cleanPin = customPincode.trim()
    if (!/^[1-9][0-9]{5}$/.test(cleanPin)) {
      setError('Please enter a valid 6-digit Indian PIN code.')
      return
    }

    const match = POPULAR_LOCATIONS.find(l => l.pincode === cleanPin)
    onSelectLocation({
      pincode: cleanPin,
      city: match ? match.city : `Delivery Hub (${cleanPin})`,
      label: match ? `${match.city} (${cleanPin})` : `Pincode ${cleanPin}`
    })
    onClose()
  }

  const handleDetectGPS = () => {
    if (!navigator.geolocation) {
      setError('Geolocation is not supported by your browser.')
      return
    }

    setDetecting(true)
    setError('')

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setDetecting(false)
        const lat = position.coords.latitude
        const lon = position.coords.longitude

        let nearest = null
        if (lat >= 12.8 && lat <= 13.2 && lon >= 77.4 && lon <= 77.8) {
          nearest = POPULAR_LOCATIONS[0] // Bangalore
        } else if (lat >= 18.8 && lat <= 19.3 && lon >= 72.7 && lon <= 73.1) {
          nearest = POPULAR_LOCATIONS[3] // Mumbai
        } else if (lat >= 28.4 && lat <= 28.9 && lon >= 76.9 && lon <= 77.4) {
          nearest = POPULAR_LOCATIONS[5] // Delhi
        } else if (lat >= 17.2 && lat <= 17.6 && lon >= 78.2 && lon <= 78.6) {
          nearest = POPULAR_LOCATIONS[7] // Hyderabad
        } else if (lat >= 12.9 && lat <= 13.3 && lon >= 80.1 && lon <= 80.4) {
          nearest = POPULAR_LOCATIONS[9] // Chennai
        }

        if (!nearest) {
          setError('Your area is outside our quick-detect metro hubs. Please enter your 6-digit PIN code above.')
          return
        }

        onSelectLocation({
          pincode: nearest.pincode,
          city: `${nearest.city} (GPS Detected)`,
          label: `${nearest.city} (${nearest.pincode})`
        })
        onClose()
      },
      () => {
        setDetecting(false)
        setError('Location permission denied or unavailable. Please choose from the list or enter your PIN code.')
      },
      { timeout: 7000 }
    )
  }

  return (
    <Modal
      open={isOpen}
      onClose={onClose}
      title="Select Delivery Location"
      description="Prices and dark-store stock vary by delivery PIN code."
    >
      <div className="space-y-5">
        <form onSubmit={handleApplyCustomPincode} className="space-y-2">
          <label htmlFor={pincodeInputId} className="text-sm font-medium text-slate-700 block">
            Enter Indian PIN code
          </label>
          <div className="flex gap-2">
            <input
              id={pincodeInputId}
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={customPincode}
              onChange={(e) => {
                setCustomPincode(e.target.value.replace(/\D/g, ''))
                setError('')
              }}
              placeholder="e.g. 560038"
              className="flex-1 bg-slate-50 border border-slate-300 rounded-xl px-4 py-2.5 text-sm font-semibold tabular-nums focus:outline-none focus:border-slate-900 focus:bg-white transition-[border-color,background-color] duration-150"
            />
            <button
              type="submit"
              disabled={customPincode.length !== 6}
              className="bg-slate-950 hover:bg-slate-800 disabled:opacity-50 text-white font-semibold px-4 py-2.5 rounded-xl text-sm transition-[transform,background-color] duration-150 ease-[var(--ease-out)] active:scale-[0.97] shrink-0"
            >
              Set PIN
            </button>
          </div>
          {error && (
            <p role="alert" className="text-xs text-rose-700 font-medium">
              {error}
            </p>
          )}
        </form>

        <button
          type="button"
          onClick={handleDetectGPS}
          disabled={detecting}
          className="w-full bg-slate-50 hover:bg-slate-100 border border-slate-200 hover:border-slate-300 text-slate-900 p-3 rounded-xl transition-[transform,background-color,border-color] duration-150 ease-[var(--ease-out)] active:scale-[0.97] flex items-center justify-center gap-2 text-sm font-semibold disabled:opacity-50"
        >
          {detecting ? (
            <>
              <Loader2 size={16} className="animate-spin text-slate-700" aria-hidden="true" />
              <span>Locating nearby delivery hubs...</span>
            </>
          ) : (
            <>
              <Navigation size={16} className="text-slate-700" aria-hidden="true" />
              <span>Use Current Device Location</span>
            </>
          )}
        </button>

        <div className="space-y-2.5">
          <p className="text-sm font-semibold text-slate-700 flex items-center gap-1.5">
            <Building2 size={14} aria-hidden="true" /> Popular metro hubs
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {POPULAR_LOCATIONS.map((loc) => {
              const isSelected = currentLocation?.pincode === loc.pincode
              return (
                <button
                  key={loc.pincode}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => {
                    onSelectLocation({
                      pincode: loc.pincode,
                      city: loc.city,
                      label: `${loc.city} (${loc.pincode})`
                    })
                    onClose()
                  }}
                  className={`text-left p-3 rounded-xl border transition-[transform,background-color,border-color] duration-150 ease-[var(--ease-out)] active:scale-[0.97] flex items-start justify-between gap-2 ${
                    isSelected
                      ? 'border-slate-900 bg-slate-50'
                      : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <div>
                    <p className="text-xs font-bold text-slate-900 flex items-center gap-1">
                      <MapPin size={12} className="text-slate-500 shrink-0" aria-hidden="true" />
                      {loc.city}
                    </p>
                    <p className="text-[11px] text-slate-600 mt-0.5 tabular-nums">
                      {loc.state} · <strong className="text-slate-800">{loc.pincode}</strong>
                    </p>
                  </div>
                  {isSelected && (
                    <span className="text-white bg-slate-900 p-1 rounded-full shrink-0" aria-hidden="true">
                      <Check size={12} />
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        </div>
      </div>
    </Modal>
  )
}
