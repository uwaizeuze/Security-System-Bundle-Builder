import { BundleBuilder } from '../components/builder/BundleBuilder'
import { ReviewPanel } from '../components/review/ReviewPanel'

export default function App() {
  function focusReview() {
    const panel = document.getElementById('review')
    panel?.focus({ preventScroll: true })
    panel?.scrollIntoView({ block: 'start' })
  }
  return (
    <main className="bundle-page">
      <a className="skip-link" href="#review">
        Skip to your security system
      </a>
      <h1 className="page-heading">Let’s get started!</h1>
      <div className="bundle-layout">
        <BundleBuilder onReview={focusReview} />
        <ReviewPanel />
      </div>
    </main>
  )
}
