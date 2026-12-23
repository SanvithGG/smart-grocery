const fallbackImages = {
  // Specific items (each distinct & accurate)
  'milk': 'https://images.unsplash.com/photo-1563636619-e9143da7973b?w=400&auto=format&fit=crop&q=80',
  'bread': 'https://images.unsplash.com/photo-1509440159596-0249088772ff?w=400&auto=format&fit=crop&q=80',
  'eggs': 'https://images.unsplash.com/photo-1582722872445-44dc5f7e3c8f?w=400&auto=format&fit=crop&q=80',
  'rice': 'https://images.unsplash.com/photo-1586201375761-83865001e31c?w=400&auto=format&fit=crop&q=80',
  'wheat flour': 'https://images.unsplash.com/photo-1574316071802-0d684efa7bf5?w=400&auto=format&fit=crop&q=80',
  'apples': 'https://images.unsplash.com/photo-1560806887-1e4cd0b6cbd6?w=400&auto=format&fit=crop&q=80',
  'bananas': 'https://images.unsplash.com/photo-1571771894821-ce9b6c11b08e?w=400&auto=format&fit=crop&q=80',
  'tomatoes': 'https://images.unsplash.com/photo-1595855759920-86582396756a?w=400&auto=format&fit=crop&q=80',
  'onions': 'https://images.unsplash.com/photo-1508747703725-719777637510?w=400&auto=format&fit=crop&q=80',
  'potatoes': 'https://images.unsplash.com/photo-1518977676601-b53f82aba655?w=400&auto=format&fit=crop&q=80',
  'cooking oil': 'https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?w=400&auto=format&fit=crop&q=80',
  'salt': 'https://images.unsplash.com/photo-1518110925495-5fe2fda0442c?w=400&auto=format&fit=crop&q=80',
  'sugar': 'https://images.unsplash.com/photo-1581798459219-318e76aecc7b?w=400&auto=format&fit=crop&q=80',
  'tea': 'https://images.unsplash.com/photo-1576092768241-dec231879fc3?w=400&auto=format&fit=crop&q=80',
  'coffee': 'https://images.unsplash.com/photo-1509042239860-f550ce710b93?w=400&auto=format&fit=crop&q=80',
  'biscuits': 'https://images.unsplash.com/photo-1558961363-fa8fdf82db35?w=400&auto=format&fit=crop&q=80',
  'soap': 'https://images.unsplash.com/photo-1607006342456-ba275cd3a7b6?w=400&auto=format&fit=crop&q=80',
  'detergent': 'https://images.unsplash.com/photo-1610557892470-76d747e49536?w=400&auto=format&fit=crop&q=80',
  'paneer': 'https://images.unsplash.com/photo-1631452180519-c014fe946bc7?w=400&auto=format&fit=crop&q=80',
  'yogurt': 'https://images.unsplash.com/photo-1488477181946-6428a0291777?w=400&auto=format&fit=crop&q=80',
  'spinach': 'https://images.unsplash.com/photo-1576045057995-568f588f82fb?w=400&auto=format&fit=crop&q=80',
  'butter': 'https://images.unsplash.com/photo-1589985270826-4b7bb135bc9d?w=400&auto=format&fit=crop&q=80',
  'cheese': 'https://images.unsplash.com/photo-1486887396153-fa416526c13b?w=400&auto=format&fit=crop&q=80',
  'garlic': 'https://images.unsplash.com/photo-1540148426945-6cf22a6b2383?w=400&auto=format&fit=crop&q=80',
  'ginger': 'https://images.unsplash.com/photo-1599940824399-b87987ceb72a?w=400&auto=format&fit=crop&q=80',
  'chicken': 'https://images.unsplash.com/photo-1604503468506-a8da13d82791?w=400&auto=format&fit=crop&q=80',
  'meat': 'https://images.unsplash.com/photo-1603048588665-791ca8aea617?w=400&auto=format&fit=crop&q=80',
  'carrot': 'https://images.unsplash.com/photo-1598170845058-32b996a68f1f?w=400&auto=format&fit=crop&q=80',
  'lemon': 'https://images.unsplash.com/photo-1590502593747-42a996133562?w=400&auto=format&fit=crop&q=80',

  // Category fallbacks
  'dairy': 'https://images.unsplash.com/photo-1563636619-e9143da7973b?w=400&auto=format&fit=crop&q=80',
  'bakery': 'https://images.unsplash.com/photo-1509440159596-0249088772ff?w=400&auto=format&fit=crop&q=80',
  'fruits': 'https://images.unsplash.com/photo-1619546813926-a78fa6372cd2?w=400&auto=format&fit=crop&q=80',
  'vegetables': 'https://images.unsplash.com/photo-1566385101042-1a0aa0c1268c?w=400&auto=format&fit=crop&q=80',
  'grains': 'https://images.unsplash.com/photo-1574323347407-f5e1ad6d020b?w=400&auto=format&fit=crop&q=80',
  'essentials': 'https://images.unsplash.com/photo-1596040033229-a9821ebd058d?w=400&auto=format&fit=crop&q=80',
  'beverages': 'https://images.unsplash.com/photo-1534353436294-0dbd4bdac845?w=400&auto=format&fit=crop&q=80',
  'snacks': 'https://images.unsplash.com/photo-1599490659213-e2b9527b0876?w=400&auto=format&fit=crop&q=80',
  'household': 'https://images.unsplash.com/photo-1581578731548-c64695cc6952?w=400&auto=format&fit=crop&q=80',
}

export const GLOBAL_FALLBACK_IMAGE =
  'https://images.unsplash.com/photo-1542838132-92c53300491e?w=400&auto=format&fit=crop&q=80'

const keywordMappings = [
  ['wheat flour', fallbackImages['wheat flour']],
  ['whole wheat', fallbackImages['wheat flour']],
  ['atta', fallbackImages['wheat flour']],
  ['flour', fallbackImages['wheat flour']],
  ['cooking oil', fallbackImages['cooking oil']],
  ['sunflower oil', fallbackImages['cooking oil']],
  ['mustard oil', fallbackImages['cooking oil']],
  ['oil', fallbackImages['cooking oil']],
  ['milk', fallbackImages['milk']],
  ['bread', fallbackImages['bread']],
  ['eggs', fallbackImages['eggs']],
  ['egg', fallbackImages['eggs']],
  ['rice', fallbackImages['rice']],
  ['apples', fallbackImages['apples']],
  ['apple', fallbackImages['apples']],
  ['bananas', fallbackImages['bananas']],
  ['banana', fallbackImages['bananas']],
  ['tomatoes', fallbackImages['tomatoes']],
  ['tomato', fallbackImages['tomatoes']],
  ['onions', fallbackImages['onions']],
  ['onion', fallbackImages['onions']],
  ['potatoes', fallbackImages['potatoes']],
  ['potato', fallbackImages['potatoes']],
  ['salt', fallbackImages['salt']],
  ['sugar', fallbackImages['sugar']],
  ['chai', fallbackImages['tea']],
  ['tea', fallbackImages['tea']],
  ['coffee', fallbackImages['coffee']],
  ['biscuits', fallbackImages['biscuits']],
  ['biscuit', fallbackImages['biscuits']],
  ['cookies', fallbackImages['biscuits']],
  ['cookie', fallbackImages['biscuits']],
  ['soap', fallbackImages['soap']],
  ['detergent', fallbackImages['detergent']],
  ['paneer', fallbackImages['paneer']],
  ['cheese', fallbackImages['cheese']],
  ['yogurt', fallbackImages['yogurt']],
  ['curd', fallbackImages['yogurt']],
  ['spinach', fallbackImages['spinach']],
  ['butter', fallbackImages['butter']],
  ['garlic', fallbackImages['garlic']],
  ['ginger', fallbackImages['ginger']],
  ['chicken', fallbackImages['chicken']],
  ['mutton', fallbackImages['meat']],
  ['beef', fallbackImages['meat']],
  ['pork', fallbackImages['meat']],
  ['meat', fallbackImages['meat']],
  ['carrots', fallbackImages['carrot']],
  ['carrot', fallbackImages['carrot']],
  ['lemons', fallbackImages['lemon']],
  ['lemon', fallbackImages['lemon']],
].map(([term, img]) => ({
  pattern: new RegExp(`\\b${term.replace(/\s+/g, '\\s+')}\\b`, 'i'),
  img,
}))

const categoryKeywordMappings = [
  ['dairy', fallbackImages['dairy']],
  ['bakery', fallbackImages['bakery']],
  ['fruit', fallbackImages['fruits']],
  ['vegetable', fallbackImages['vegetables']],
  ['grain', fallbackImages['grains']],
  ['essential', fallbackImages['essentials']],
  ['beverage', fallbackImages['beverages']],
  ['snack', fallbackImages['snacks']],
  ['household', fallbackImages['household']],
]

export function getFallbackImage(name, category) {
  const normName = (name || '').trim().toLowerCase()
  const normCategory = (category || '').trim().toLowerCase()

  if (fallbackImages[normName]) {
    return fallbackImages[normName]
  }

  for (const mapping of keywordMappings) {
    if (mapping.pattern.test(normName)) {
      return mapping.img
    }
  }

  if (fallbackImages[normCategory]) {
    return fallbackImages[normCategory]
  }

  for (const [term, img] of categoryKeywordMappings) {
    if (normCategory.includes(term)) {
      return img
    }
  }

  return GLOBAL_FALLBACK_IMAGE
}

export function resolveImageUrl(url, name, category) {
  if (!url) {
    return getFallbackImage(name, category)
  }
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:')) {
    return url
  }
  const baseUrl = import.meta.env.VITE_API_URL || 'http://localhost:8085'
  return `${baseUrl}${url}`
}
