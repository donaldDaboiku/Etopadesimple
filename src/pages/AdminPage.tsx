import { useEffect, useState, type FormEvent } from 'react'
import { isChurchAdmin, roleLabels } from '../auth'
import { Field } from '../Field'
import { createStaff, listOrganisations, listStaff, setStaffStatus, type DirectoryMember, type OrganisationSummary } from '../churchApi'
import { initials } from '../format'
import { AppLink } from '../AppLink'
import { openOrganisation, useStaffSession } from '../useStaffSession'
import { validateStaffInvite, type StaffInvite } from '../staff'

const emptyInvite = (): StaffInvite => ({ name: '', email: '', role: 'pastor', password: '' })

export function AdminPage() {
  const { ready, account, organisationId } = useStaffSession()
  const [staff, setStaff] = useState<DirectoryMember[]>([])
  const [churches, setChurches] = useState<OrganisationSummary[]>([])
  const [churchError, setChurchError] = useState('')
  const [invite, setInvite] = useState<StaffInvite>(emptyInvite)
  const [errors, setErrors] = useState<Partial<Record<'name' | 'email' | 'password' | 'form', string>>>({})
  const [notice, setNotice] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [saving, setSaving] = useState(false)
  const [updatingEmail, setUpdatingEmail] = useState('')

  useEffect(() => {
    if (!account || !isChurchAdmin(account.role)) return
    listStaff(organisationId)
      .then(setStaff)
      .catch(() => setErrors({ form: 'The staff list could not be loaded.' }))
  }, [account, organisationId])

  useEffect(() => {
    if (account?.role !== 'super_admin') return
    listOrganisations()
      .then(setChurches)
      .catch(() => setChurchError('Churches could not be loaded.'))
  }, [account])

  if (!ready) return <p className="auth-copy">Checking sign-in...</p>
  if (!account || !isChurchAdmin(account.role)) {
    return (
      <section className="card login-card">
        <p className="eyebrow">Administrator only</p>
        <h1>Church admin</h1>
        <p className="auth-copy">Sign in as a church administrator or the super admin, then add the people who manage the church.</p>
        <AppLink className="primary-button" to="/login">
          Log in
        </AppLink>
      </section>
    )
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const nextErrors = validateStaffInvite(invite)
    setErrors(nextErrors)
    setNotice('')
    if (nextErrors.name || nextErrors.email || nextErrors.role || nextErrors.password) return
    setSaving(true)
    try {
      const saved = await createStaff(organisationId, invite)
      if ('error' in saved) {
        setErrors({
          email: saved.error === 'exists' ? 'That email is already on the church directory.' : 'Check the name, email, and password.',
        })
        return
      }
      const name = invite.name.trim()
      setInvite(emptyInvite())
      setShowPassword(false)
      setNotice(`${name} can sign in with ${saved.email}.`)
      setStaff(await listStaff(organisationId))
    } finally {
      setSaving(false)
    }
  }

  async function toggleStatus(person: DirectoryMember) {
    setErrors({})
    setNotice('')
    setUpdatingEmail(person.email)
    const nextStatus = person.status === 'disabled' ? 'active' : 'disabled'
    try {
      await setStaffStatus(organisationId, person.email, nextStatus, person.pastorId)
      setStaff(await listStaff(organisationId))
      setNotice(nextStatus === 'disabled' ? `${person.name} was disabled.` : `${person.name} is active again.`)
    } catch {
      setErrors({ form: 'That staff status could not be updated.' })
    } finally {
      setUpdatingEmail('')
    }
  }

  return (
    <>
      <header className="page-heading">
        <p className="eyebrow">{roleLabels[account.role]}</p>
        <h1>Church directory</h1>
        <p className="auth-copy">
          {account.role === 'super_admin'
            ? 'Add a pastor, a secretary, or a church administrator. They sign in with the email and password you set here.'
            : 'Add a pastor or a secretary. They sign in with the email and password you set here.'}
        </p>
      </header>
      {account.role === 'super_admin' ? (
        <section className="card report-list">
          <h2>Churches</h2>
          {churchError ? (
            <p className="form-banner error" role="alert">
              {churchError}
            </p>
          ) : null}
          {churches.length === 0 ? (
            <p className="auth-copy">No churches have been registered yet.</p>
          ) : (
            <ul className="data-list">
              {churches.map((church) => (
                <li key={church.id}>
                  <div className="data-main">
                    <strong>{church.name}</strong>
                    <span>{church.id === organisationId ? 'Open now' : 'Church'}</span>
                  </div>
                  <button type="button" className="secondary-button btn-sm" onClick={() => openOrganisation(church.id)}>
                    Open
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}
      <section className="content-grid">
        <form className="card stack-form" onSubmit={(event) => void submit(event)} noValidate>
          <h2>Add a person</h2>
          {errors.form ? (
            <p className="form-banner error" role="alert">
              {errors.form}
            </p>
          ) : null}
          {notice ? (
            <p className="form-banner success" role="status">
              {notice}
            </p>
          ) : null}
          <Field id="staff-name" label="Full name" error={errors.name}>
            <input value={invite.name} onChange={(event) => setInvite({ ...invite, name: event.target.value })} />
          </Field>
          <Field id="staff-email" label="Email address" error={errors.email}>
            <input type="email" value={invite.email} onChange={(event) => setInvite({ ...invite, email: event.target.value })} />
          </Field>
          <label htmlFor="staff-password">
            <span>Password</span>
            <span className="password-row">
              <input
                id="staff-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={invite.password}
                aria-invalid={errors.password ? true : undefined}
                aria-describedby={errors.password ? 'staff-password-error' : undefined}
                className={errors.password ? 'input-invalid' : undefined}
                onChange={(event) => setInvite({ ...invite, password: event.target.value })}
              />
              <button
                type="button"
                className="secondary-button btn-sm"
                aria-pressed={showPassword}
                aria-controls="staff-password"
                onClick={() => setShowPassword((current) => !current)}
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </span>
            {errors.password ? (
              <small id="staff-password-error" className="field-error">
                {errors.password}
              </small>
            ) : null}
          </label>
          <Field id="staff-role" label="Role">
            <select value={invite.role} onChange={(event) => setInvite({ ...invite, role: event.target.value as StaffInvite['role'] })}>
              <option value="pastor">Pastor</option>
              <option value="secretary">Secretary</option>
              {account.role === 'super_admin' ? <option value="church_admin">Church admin</option> : null}
            </select>
          </Field>
          <button type="submit" className="primary-button" disabled={saving}>
            {saving ? 'Saving...' : 'Add to the church'}
          </button>
        </form>
        <section className="card report-list">
          <h2>People who can sign in</h2>
          {staff.length === 0 ? (
            <p className="auth-copy">No one has been added yet.</p>
          ) : (
            <ul className="data-list">
              {staff.map((person) => {
                const canToggle = account.email !== person.email && person.role !== 'super_admin' && person.status !== 'invited'
                return (
                  <li key={person.email}>
                    <span className="avatar" aria-hidden="true">
                      {initials(person.name)}
                    </span>
                    <div className="data-main">
                      <strong>{person.name}</strong>
                      <span>{person.email}</span>
                    </div>
                    <span className="badge badge-role">{roleLabels[person.role]}</span>
                    <span className="badge">{person.status}</span>
                    {canToggle ? (
                      <button
                        type="button"
                        className="secondary-button btn-sm"
                        disabled={updatingEmail === person.email}
                        onClick={() => void toggleStatus(person)}
                      >
                        {person.status === 'disabled' ? 'Activate' : 'Disable'}
                      </button>
                    ) : null}
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      </section>
    </>
  )
}
