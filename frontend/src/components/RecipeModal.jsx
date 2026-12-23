import { useState } from 'react'
import { Loader2, Check } from 'lucide-react'
import { parseRecipe, createGrocery } from '../services/groceryService'
import Button from './ui/Button'
import Modal from './ui/Modal'
import { useToast } from './ui/toast'
import { useNavigate } from 'react-router-dom'
import { getSession } from '../utils/session'

export default function RecipeModal({ isOpen, onClose }) {
  const toast = useToast()
  const navigate = useNavigate()

  const { token } = getSession()
  const isLoggedIn = !!token

  const [recipeText, setRecipeText] = useState('')
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [ingredients, setIngredients] = useState([])
  const [selectedIndices, setSelectedIndices] = useState(new Set())
  const [step, setStep] = useState(0)

  const resetForm = () => {
    setRecipeText('')
    setIngredients([])
    setSelectedIndices(new Set())
    setStep(0)
    onClose()
  }

  const requireLogin = () => {
    if (!isLoggedIn) {
      toast.error('Please log in to use Smart Grocery features.')
      resetForm()
      navigate('/login')
      return false
    }
    return true
  }

  const handleParse = async () => {
    if (!requireLogin()) return
    if (!recipeText.trim()) return
    setLoading(true)

    try {
      const data = await parseRecipe(recipeText)
      if (data && data.length > 0) {
        setIngredients(data)
        setSelectedIndices(new Set(data.map((_, i) => i)))
        setStep(1)
      } else {
        toast.error('Could not extract any ingredients from that text.')
      }
    } catch {
      toast.error('Failed to parse recipe. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const handleDirectCompare = () => {
    if (!requireLogin()) return
    if (!recipeText.trim()) return
    resetForm()
    navigate('/price-compare', { state: { queryText: recipeText } })
  }

  const handleCompareSelected = () => {
    if (!requireLogin()) return
    const selectedItems = ingredients
      .filter((_, i) => selectedIndices.has(i))
      .map(item => item.name)
    if (selectedItems.length === 0) return
    resetForm()
    navigate('/price-compare', { state: { products: selectedItems } })
  }

  const toggleSelection = (index) => {
    setSelectedIndices((prev) => {
      const next = new Set(prev)
      if (next.has(index)) {
        next.delete(index)
      } else {
        next.add(index)
      }
      return next
    })
  }

  const handleBuyAll = async () => {
    if (!requireLogin()) return
    if (selectedIndices.size === 0) return
    setSaving(true)

    try {
      const itemsToBuy = ingredients.filter((_, i) => selectedIndices.has(i))

      await Promise.all(itemsToBuy.map(item =>
        createGrocery({
          name: item.name,
          category: item.category || 'PRODUCE',
          quantity: 1,
          purchased: false,
          expiryDate: null
        })
      ))

      toast.success(`Added ${itemsToBuy.length} items to Buy Queue.`)
      resetForm()
      navigate('/shopping-list')
    } catch {
      toast.error('Failed to add some items. Please check your Buy Queue.')
    } finally {
      setSaving(false)
    }
  }

  const footer = step === 0 ? (
    <div className="flex w-full flex-wrap items-center justify-between gap-2">
      <Button variant="secondary" onClick={resetForm}>Cancel</Button>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onClick={handleParse} disabled={loading || !recipeText.trim()}>
          {loading ? <><Loader2 className="animate-spin w-4 h-4" aria-hidden="true" /> Parsing...</> : 'Extract Only'}
        </Button>
        <Button variant="primary" onClick={handleDirectCompare} disabled={!recipeText.trim()}>
          Compare Store Prices
        </Button>
      </div>
    </div>
  ) : (
    <div className="flex w-full flex-wrap items-center justify-between gap-2">
      <Button variant="secondary" onClick={() => setStep(0)}>Back</Button>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onClick={handleCompareSelected} disabled={selectedIndices.size === 0}>
          Compare Prices
        </Button>
        <Button variant="primary" onClick={handleBuyAll} disabled={saving || selectedIndices.size === 0}>
          {saving ? <><Loader2 className="animate-spin w-4 h-4" aria-hidden="true" /> Saving...</> : `Add ${selectedIndices.size} to Buy Queue`}
        </Button>
      </div>
    </div>
  )

  return (
    <Modal
      open={isOpen}
      onClose={resetForm}
      title={step === 0 ? 'Parse Recipe & Compare Prices' : 'Review Ingredients'}
      description={
        step === 0
          ? 'Paste a recipe or grocery list to compare live prices across Blinkit, Instamart, Zepto, Amazon & Flipkart.'
          : 'Select ingredients to compare store prices or add directly to your Buy Queue.'
      }
      footer={footer}
    >
      {step === 0 && (
        <textarea
          aria-label="Recipe or grocery list"
          className="w-full h-40 p-4 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:outline-none focus:border-slate-900 focus:bg-white resize-none transition-[border-color,background-color] duration-150"
          placeholder="E.g., 2 L Amul Taaza Milk, 1 kg Whole Wheat Atta, 500g Paneer..."
          value={recipeText}
          onChange={(e) => setRecipeText(e.target.value)}
        />
      )}

      {step === 1 && (
        <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
          {ingredients.map((item, index) => {
            const isSelected = selectedIndices.has(index)
            return (
              <button
                key={`${item.name}-${index}`}
                type="button"
                aria-pressed={isSelected}
                onClick={() => toggleSelection(index)}
                className={`w-full text-left flex items-center justify-between p-3 rounded-xl border transition-[transform,background-color,border-color] duration-150 ease-[var(--ease-out)] active:scale-[0.98] ${
                  isSelected ? 'border-slate-900 bg-slate-50' : 'border-slate-200 bg-white hover:bg-slate-50'
                }`}
              >
                <div>
                  <p className="text-sm font-semibold text-slate-900">{item.name}</p>
                  <p className="text-xs text-slate-600 mt-0.5 capitalize">{String(item.category || 'Produce').toLowerCase()}</p>
                </div>
                <span
                  aria-hidden="true"
                  className={`flex items-center justify-center w-6 h-6 rounded-full border transition-[background-color,border-color] duration-150 ${
                    isSelected ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-300 bg-white'
                  }`}
                >
                  {isSelected && <Check size={14} />}
                </span>
              </button>
            )
          })}
        </div>
      )}
    </Modal>
  )
}
