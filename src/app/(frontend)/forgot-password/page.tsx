import Link from 'next/link'

export default function ForgotPasswordPage() {
  return (
    <main className="auth-shell">
      <section className="auth-story">
        <Link className="brand brand-light" href="/">Scribe<span>Space</span></Link>
        <div>
          <p className="eyebrow eyebrow-light">Account access</p>
          <h1>A safe path back to your notes.</h1>
          <p>ScribeSpace does not send reset links without a secure email service or expose reset codes in the browser.</p>
        </div>
        <p className="auth-quote">Your lecture notes and account details stay protected.</p>
      </section>
      <section className="auth-panel">
        <div className="auth-card recovery-card">
          <p className="eyebrow">Forgot your password?</p>
          <h2>Recover your account safely</h2>
          <p className="muted">Automatic email recovery is not enabled for this ScribeSpace workspace.</p>
          <div className="recovery-steps">
            <div><strong>Still signed in somewhere?</strong><span>Open Account settings on that device and change your password using your current password.</span></div>
            <div><strong>Completely signed out?</strong><span>Ask the person who manages this ScribeSpace workspace for account recovery help. For security, reset tokens are never shown here.</span></div>
          </div>
          <Link className="primary-link" href="/login">Return to sign in</Link>
          <p className="auth-switch">Need a new account? <Link href="/signup">Create one</Link></p>
        </div>
      </section>
    </main>
  )
}
