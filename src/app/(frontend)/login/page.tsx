import Link from 'next/link'

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams
  return (
    <main className="auth-shell">
      <section className="auth-story">
        <Link className="brand brand-light" href="/">Scribe<span>Space</span></Link>
        <div>
          <p className="eyebrow eyebrow-light">Your lectures, made usable</p>
          <h1>Keep up in the room.<br />Understand it later.</h1>
          <p>Record lectures, shape transcripts into notes, and learn alongside your class—without losing your place.</p>
        </div>
        <p className="auth-quote">Designed with disabled and neurodivergent students in mind.</p>
      </section>
      <section className="auth-panel">
        <div className="auth-card">
          <p className="eyebrow">Welcome back</p>
          <h2>Sign in to your space</h2>
          <p className="muted">Your session stays saved securely on this device.</p>
          {error && <p className="form-error" role="alert">{error}</p>}
          <form action="/auth/login" method="post">
            <label>Username or email<input name="identifier" autoComplete="username" required placeholder="username or you@university.edu" /></label>
            <label>Password<input name="password" type="password" autoComplete="current-password" minLength={8} required placeholder="At least 8 characters" /></label>
            <Link className="forgot-link" href="/forgot-password">Forgot your password?</Link>
            <button className="primary-button" type="submit">Sign in</button>
          </form>
          <p className="auth-switch">New to ScribeSpace? <Link href="/signup">Create an account</Link></p>
        </div>
      </section>
    </main>
  )
}
