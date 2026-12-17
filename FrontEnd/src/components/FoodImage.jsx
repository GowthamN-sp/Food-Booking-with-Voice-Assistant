import { useState } from 'react'
import PropTypes from 'prop-types'
import { foodImageSrc } from '../utils/currency'

export default function FoodImage({ src, alt, fetchPriority, ...props }) {
  const [failedSrc, setFailedSrc] = useState(null)
  const resolved = foodImageSrc(src)
  // React 18 forwards the standard lowercase attribute without an unknown-prop warning.
  const priority = fetchPriority ? { fetchpriority: fetchPriority } : {}
  return <img {...props} {...priority} src={failedSrc === resolved ? '/food/default-food.svg' : resolved} alt={alt} onError={() => setFailedSrc(resolved)} />
}

FoodImage.propTypes = { src: PropTypes.string, fetchPriority: PropTypes.string, alt: PropTypes.string.isRequired }
