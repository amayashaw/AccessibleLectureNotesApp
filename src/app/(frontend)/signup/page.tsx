import Link from 'next/link'

const colleges = [
  'Arizona State University',
  'Boston University',
  'California Institute of Technology',
  'Carnegie Mellon University',
  'Columbia University',
  'Cornell University',
  'Duke University',
  'Georgia Institute of Technology',
  'Harvard University',
  'Howard University',
  'Johns Hopkins University',
  'Massachusetts Institute of Technology',
  'New York University',
  'Northeastern University',
  'Pennsylvania State University',
  'Princeton University',
  'Purdue University',
  'Stanford University',
  'Temple University',
  'The Ohio State University',
  'University of California, Berkeley',
  'University of California, Los Angeles',
  'University of Chicago',
  'University of Florida',
  'University of Maryland, Baltimore County',
  'University of Maryland, College Park',
  'University of Michigan',
  'University of North Carolina at Chapel Hill',
  'University of Pennsylvania',
  'University of Southern California',
  'University of Texas at Austin',
  'University of Virginia',
  'University of Washington',
  'Vanderbilt University',
  'Virginia Tech',
  'Yale University',
]

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams
  return (
    <main className="auth-shell">
      <section className="auth-story">
        <Link className="brand brand-light" href="/">Scribe<span>Space</span></Link>
        <div>
          <p className="eyebrow eyebrow-light">Built around how you learn</p>
          <h1>Turn every lecture into a notebook you can navigate.</h1>
          <p>Audio, slides, transcripts, and peer explanations—organized your way.</p>
        </div>
        <p className="auth-quote">Private by default. Shared only when you choose.</p>
      </section>
      <section className="auth-panel">
        <div className="auth-card">
          <p className="eyebrow">Get started</p>
          <h2>Create your student space</h2>
          {error && <p className="form-error" role="alert">{error}</p>}
          <form action="/auth/signup" method="post">
            <label>Your name<input name="name" autoComplete="name" required maxLength={80} placeholder="Alex Morgan" /></label>
            <label>Username<input name="username" autoComplete="username" required minLength={3} maxLength={24} pattern="[a-zA-Z0-9_]+" placeholder="alex_morgan" /><small className="field-hint">3–24 letters, numbers, or underscores. You can change this later.</small></label>
            <label>
              School or organization
              <input
                name="organization"
                autoComplete="organization"
                list="college-options"
                maxLength={120}
                placeholder="Search or type your school"
              />
              <small className="field-hint">Choose a suggestion or enter a school that is not listed.</small>
            </label>
            <datalist id="college-options">
              {colleges.map((college) => <option key={college} value={college} />)}
            </datalist>
            <label>Email address<input name="email" type="email" autoComplete="email" required maxLength={254} placeholder="you@university.edu" /></label>
            <label>Password<input name="password" type="password" autoComplete="new-password" minLength={8} required placeholder="At least 8 characters" /></label>
            <button className="primary-button" type="submit">Create account</button>
          </form>
          <p className="auth-switch">Already have an account? <Link href="/login">Sign in</Link></p>
        </div>
      </section>
    </main>
  )
}
