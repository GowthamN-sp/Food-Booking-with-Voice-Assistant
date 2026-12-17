import { useEffect, useRef } from 'react'
import PropTypes from 'prop-types'
export default function PaymentDialog({ children, locked, onDismiss }) {
  const dialog = useRef(null)
  useEffect(() => {
    const previous = document.activeElement
    dialog.current.showModal()
    return () => previous?.focus()
  }, [])
  return <dialog ref={dialog} className="payment-modal savora-payment-modal" id="payment-modal" aria-labelledby="payment-title" onCancel={event => { event.preventDefault(); if (!locked) onDismiss() }}>{children}</dialog>
}
PaymentDialog.propTypes = { children: PropTypes.node.isRequired, locked: PropTypes.bool, onDismiss: PropTypes.func.isRequired }
