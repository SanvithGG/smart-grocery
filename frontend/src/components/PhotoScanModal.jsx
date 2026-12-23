import { useEffect, useId, useRef, useState } from 'react'
import { Camera, ImagePlus, Loader2, ScanBarcode, Sparkles, Upload, VideoOff, X } from 'lucide-react'
import { scanGroceryPhoto } from '../services/groceryService'
import { getApiErrorMessage } from '../api/client'

const MAX_DIMENSION = 1600
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024

async function prepareImageForUpload(file) {
  if (!file || file.size <= 1.5 * 1024 * 1024) {
    return file
  }

  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      try {
        const scale = Math.min(1, MAX_DIMENSION / Math.max(img.width, img.height))
        if (scale >= 1) {
          URL.revokeObjectURL(objectUrl)
          resolve(file)
          return
        }

        const canvas = document.createElement('canvas')
        canvas.width = Math.round(img.width * scale)
        canvas.height = Math.round(img.height * scale)
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          URL.revokeObjectURL(objectUrl)
          resolve(file)
          return
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
        canvas.toBlob(
          (blob) => {
            URL.revokeObjectURL(objectUrl)
            if (!blob) {
              resolve(file)
              return
            }
            const baseName = (file.name || 'scan').replace(/\.[^.]+$/, '')
            resolve(new File([blob], `${baseName}.jpg`, { type: 'image/jpeg' }))
          },
          'image/jpeg',
          0.88,
        )
      } catch {
        URL.revokeObjectURL(objectUrl)
        resolve(file)
      }
    }
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl)
      resolve(file)
    }
    img.src = objectUrl
  })
}

export default function PhotoScanModal({ isOpen, onClose, onScanApplied }) {
  const dialogRef = useRef(null)
  const fileInputRef = useRef(null)
  const cameraInputRef = useRef(null)
  const videoRef = useRef(null)
  const streamRef = useRef(null)

  const titleId = useId()
  const uploadInputId = useId()
  const cameraInputId = useId()

  const [mode, setMode] = useState('upload') // 'upload' | 'webcam'
  const [previewUrl, setPreviewUrl] = useState('')
  const [selectedFileName, setSelectedFileName] = useState('')
  const [scanning, setScanning] = useState(false)
  const [webcamActive, setWebcamActive] = useState(false)
  const [webcamError, setWebcamError] = useState('')
  const [statusMessage, setStatusMessage] = useState('')
  const [dragActive, setDragActive] = useState(false)

  const stopWebcam = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop())
      streamRef.current = null
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null
    }
    setWebcamActive(false)
  }

  const clearPreview = () => {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl)
    }
    setPreviewUrl('')
    setSelectedFileName('')
  }

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return

    if (isOpen) {
      if (!dialog.open) {
        dialog.showModal()
      }
    } else {
      stopWebcam()
      if (dialog.open) {
        dialog.close()
      }
    }
  }, [isOpen])

  // Fallback for browsers without native `closedby="any"` support (e.g., Safari)
  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog || 'closedBy' in HTMLDialogElement.prototype) return

    const isOutside = (e) => {
      const rect = dialog.getBoundingClientRect()
      return (
        e.clientX < rect.left ||
        e.clientX > rect.right ||
        e.clientY < rect.top ||
        e.clientY > rect.bottom
      )
    }

    let pressedOutside = false
    const onPointerDown = (e) => {
      pressedOutside = isOutside(e)
    }
    const onPointerUp = (e) => {
      if (pressedOutside && isOutside(e)) {
        dialog.close()
      }
      pressedOutside = false
    }

    dialog.addEventListener('pointerdown', onPointerDown)
    dialog.addEventListener('pointerup', onPointerUp)
    return () => {
      dialog.removeEventListener('pointerdown', onPointerDown)
      dialog.removeEventListener('pointerup', onPointerUp)
    }
  }, [])

  useEffect(() => {
    return () => {
      stopWebcam()
    }
  }, [])

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl)
      }
    }
  }, [previewUrl])

  const handleDialogClose = () => {
    stopWebcam()
    setStatusMessage('')
    setWebcamError('')
    setMode('upload')
    clearPreview()
    onClose()
  }

  const processSelectedFile = async (rawFile) => {
    if (!rawFile) return
    if (!rawFile.type.startsWith('image/') && !/\.(jpe?g|png|webp|heic|heif|gif)$/i.test(rawFile.name || '')) {
      setStatusMessage('Please select a valid image file (JPEG, PNG, or WEBP).')
      return
    }
    if (rawFile.size > MAX_UPLOAD_BYTES) {
      setStatusMessage('Photo exceeds 10 MB limit. Please choose a smaller image.')
      return
    }

    stopWebcam()
    clearPreview()
    const nextPreview = URL.createObjectURL(rawFile)
    setPreviewUrl(nextPreview)
    setSelectedFileName(rawFile.name || 'Captured photo')
    setStatusMessage('')
    setScanning(true)

    try {
      const prepared = await prepareImageForUpload(rawFile)
      const result = await scanGroceryPhoto(prepared)
      const detectedItems = Array.isArray(result?.items) ? result.items : []

      if (detectedItems.length > 0 && result?.suggestedQuery) {
        onScanApplied(result)
        dialogRef.current?.close()
      } else {
        setStatusMessage(
          result?.note ||
            'Could not identify a grocery product or barcode from this photo. Try a clearer angle or better lighting.',
        )
      }
    } catch (error) {
      setStatusMessage(getApiErrorMessage(error, 'Failed to scan photo with Gemini Vision. Please try again.'))
    } finally {
      setScanning(false)
    }
  }

  const startWebcam = async () => {
    setMode('webcam')
    setWebcamError('')
    setStatusMessage('')

    if (!navigator.mediaDevices?.getUserMedia) {
      setWebcamError('Live camera streaming is unavailable in this browser. Use Upload Photo or Take Photo instead.')
      return
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      })
      streamRef.current = stream
      setWebcamActive(true)
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream
        }
      })
    } catch {
      setWebcamError('Camera permission was denied or no camera device was found. You can still upload an image file.')
    }
  }

  const captureWebcamFrame = () => {
    const video = videoRef.current
    if (!video || !video.videoWidth || !video.videoHeight) {
      setWebcamError('Camera feed is still initializing. Please wait a moment.')
      return
    }

    const canvas = document.createElement('canvas')
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    const ctx = canvas.getContext('2d')
    if (!ctx) {
      setWebcamError('Could not capture frame from camera.')
      return
    }

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          setWebcamError('Failed to encode captured frame.')
          return
        }
        const capturedFile = new File([blob], `kitchen-scan-${Date.now()}.jpg`, { type: 'image/jpeg' })
        setMode('upload')
        processSelectedFile(capturedFile)
      },
      'image/jpeg',
      0.9,
    )
  }

  const handleDrop = (e) => {
    e.preventDefault()
    setDragActive(false)
    const droppedFile = e.dataTransfer?.files?.[0]
    if (droppedFile) {
      processSelectedFile(droppedFile)
    }
  }

  return (
    <dialog
      ref={dialogRef}
      closedby="any"
      aria-labelledby={titleId}
      onClose={handleDialogClose}
      className="m-auto w-[min(100%-2rem,36rem)] max-h-[90vh] rounded-3xl border border-slate-200 bg-white p-0 text-slate-900 shadow-2xl overflow-hidden"
    >
      <div className="flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="bg-slate-900 text-white px-6 py-5 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-sky-500/20 text-sky-400 border border-sky-400/30">
              <ScanBarcode size={20} aria-hidden="true" />
            </div>
            <div>
              <h2 id={titleId} className="text-lg font-bold leading-snug">
                Scan Product, Barcode or Kitchen Photo
              </h2>
              <p className="text-xs text-slate-300">
                Gemini Vision identifies grocery items & brands and compares prices automatically
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            aria-label="Close photo scanner"
            className="p-2 rounded-full text-slate-300 hover:text-white hover:bg-slate-800 transition cursor-pointer"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5 overflow-y-auto">
          {/* Mode Switcher */}
          <div role="tablist" aria-label="Scanner input mode" className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100 border border-slate-200">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'upload'}
              onClick={() => {
                stopWebcam()
                setWebcamError('')
                setMode('upload')
              }}
              className={`py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-[transform,background-color,color] duration-150 ease-[var(--ease-out)] active:scale-[0.97] cursor-pointer ${
                mode === 'upload'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Upload size={14} aria-hidden="true" />
              Upload / Phone Photo
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'webcam'}
              onClick={startWebcam}
              className={`py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-[transform,background-color,color] duration-150 ease-[var(--ease-out)] active:scale-[0.97] cursor-pointer ${
                mode === 'webcam'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Camera size={14} aria-hidden="true" />
              Live Camera
            </button>
          </div>

          {/* Hidden File Inputs with accessible labels */}
          <input
            ref={fileInputRef}
            id={uploadInputId}
            name="groceryPhotoUpload"
            type="file"
            accept="image/*"
            className="sr-only"
            onChange={(e) => {
              const file = e.target.files?.[0]
              e.target.value = ''
              if (file) processSelectedFile(file)
            }}
          />
          <input
            ref={cameraInputRef}
            id={cameraInputId}
            name="groceryPhotoCapture"
            type="file"
            accept="image/*"
            capture="environment"
            className="sr-only"
            onChange={(e) => {
              const file = e.target.files?.[0]
              e.target.value = ''
              if (file) processSelectedFile(file)
            }}
          />

          {mode === 'webcam' ? (
            <div className="space-y-3">
              <div className="relative rounded-2xl overflow-hidden bg-slate-950 aspect-video flex items-center justify-center border border-slate-200">
                {webcamError ? (
                  <div className="p-6 text-center space-y-2 text-slate-300">
                    <VideoOff className="w-8 h-8 mx-auto text-rose-400" aria-hidden="true" />
                    <p className="text-xs leading-relaxed max-w-xs mx-auto">{webcamError}</p>
                  </div>
                ) : (
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full h-full object-cover"
                  />
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={captureWebcamFrame}
                  disabled={!webcamActive || scanning}
                  className="flex-1 bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-white font-bold py-2.5 px-4 rounded-xl text-sm flex items-center justify-center gap-2 transition cursor-pointer"
                >
                  <Camera size={16} aria-hidden="true" />
                  Capture &amp; Identify Item
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Dropzone / Preview */}
              <div
                onDragOver={(e) => {
                  e.preventDefault()
                  setDragActive(true)
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={handleDrop}
                className={`relative rounded-2xl border-2 border-dashed p-5 text-center transition ${
                  dragActive
                    ? 'border-sky-500 bg-sky-50'
                    : 'border-slate-300 bg-slate-50/70 hover:border-sky-400'
                }`}
              >
                {previewUrl ? (
                  <div className="space-y-3">
                    <img
                      src={previewUrl}
                      alt={`Preview of ${selectedFileName}`}
                      className="max-h-56 w-full object-contain rounded-xl mx-auto bg-white border border-slate-200"
                    />
                    <p className="text-xs text-slate-600 font-medium truncate">{selectedFileName}</p>
                  </div>
                ) : (
                  <div className="py-4 space-y-2">
                    <div className="w-12 h-12 rounded-2xl bg-sky-100 text-sky-600 flex items-center justify-center mx-auto">
                      <ImagePlus size={22} aria-hidden="true" />
                    </div>
                    <p className="text-sm font-semibold text-slate-800">
                      Drop a grocery package, barcode, or kitchen shelf photo
                    </p>
                    <p className="text-xs text-slate-500">
                      Supports JPEG, PNG, WEBP up to 10 MB. Works with packaged brands &amp; pantry shelves.
                    </p>
                  </div>
                )}

                {scanning && (
                  <div className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-full bg-sky-600 text-white text-xs font-bold shadow-sm">
                    <Loader2 size={14} className="animate-spin" aria-hidden="true" />
                    Analyzing photo with Gemini Vision...
                  </div>
                )}
              </div>

              {/* Primary Action Controls */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <label
                  htmlFor={uploadInputId}
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      fileInputRef.current?.click()
                    }
                  }}
                  className="bg-slate-900 hover:bg-slate-800 text-white font-bold py-3 px-4 rounded-xl text-xs flex items-center justify-center gap-2 transition cursor-pointer shadow-xs min-h-11"
                >
                  <Upload size={15} aria-hidden="true" />
                  Choose Image File
                </label>

                <label
                  htmlFor={cameraInputId}
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      cameraInputRef.current?.click()
                    }
                  }}
                  className="bg-sky-600 hover:bg-sky-500 text-white font-bold py-3 px-4 rounded-xl text-xs flex items-center justify-center gap-2 transition cursor-pointer shadow-xs min-h-11"
                >
                  <Camera size={15} aria-hidden="true" />
                  Take Photo (Camera)
                </label>
              </div>
            </div>
          )}

          {/* Status / Error Announcement */}
          {statusMessage && (
            <div
              role="status"
              aria-live="polite"
              className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900 font-medium"
            >
              {statusMessage}
            </div>
          )}

          <p className="text-[11px] text-slate-500 flex items-center gap-1.5">
            <Sparkles size={12} className="text-sky-600 shrink-0" aria-hidden="true" />
            Tip: Make sure the brand label or barcode is well-lit and in focus for fastest detection.
          </p>
        </div>
      </div>
    </dialog>
  )
}
