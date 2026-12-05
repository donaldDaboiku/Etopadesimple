import { useEffect, useState } from 'react'
import { AppLink } from '../AppLink'
import { listPastors } from '../churchApi'
import { initials } from '../format'
import { useStaffSession } from '../useStaffSession'
import { pastors as fallbackPastors } from '../validation'

export function PastorsPage() {
  const { ready, organisationId } = useStaffSession()
  const [pastors, setPastors] = useState<{ id: string; name: string }[]>([])
  const [loaded, setLoaded] = useState(false)
  useEffect(() => {
    if (!ready) return
    let active = true
    listPastors(organisationId)
      .then((rows) => {
        if (!active) return
        setPastors(rows.length === 0 && organisationId === 'grace' ? fallbackPastors : rows)
        setLoaded(true)
      })
      .catch(() => {
        if (!active) return
        if (organisationId === 'grace') setPastors(fallbackPastors)
        setLoaded(true)
      })
    return () => {
      active = false
    }
  }, [ready, organisationId])

  return (
    <>
      <header className="page-heading">
        <p className="eyebrow">Ministry team</p>
        <h1>Pastors</h1>
        <p className="auth-copy">Choose someone to meet, then request a time that is still open.</p>
      </header>
      {!loaded ? (
        <p className="auth-copy">Loading pastors...</p>
      ) : pastors.length === 0 ? (
        <section className="card login-card">
          <p className="auth-copy">No pastors are listed for this church yet.</p>
        </section>
      ) : (
        <div className="pastor-grid">
          {pastors.map((pastor) => (
            <article key={pastor.id} className="pastor-card card">
              <span className="avatar" aria-hidden="true">
                {initials(pastor.name)}
              </span>
              <h2>{pastor.name}</h2>
              <p>Prayer, counselling, and pastoral visits.</p>
              <AppLink
                className="secondary-button"
                to={
                  organisationId === 'grace'
                    ? `/booking?pastor=${pastor.id}`
                    : `/booking?pastor=${pastor.id}&org=${organisationId}`
                }
              >
                Request a time
              </AppLink>
            </article>
          ))}
        </div>
      )}
    </>
  )
}
