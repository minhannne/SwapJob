import { useEffect, useState } from 'react'
import { useLanguage } from './i18n'
import './DashboardPage.css'

type DashboardSession = {
  session_id: number
  session_status: string
  skill_name: string | null
  counterpart_name: string | null
  is_learner: boolean
  starts_at: string
}

type DashboardBooking = {
  id: number
  status: string
  skill_name: string | null
  learner_name: string | null
  teacher_name: string | null
}

type DashboardSlot = {
  id: number
  starts_at: string
  ends_at: string
  slot_status: 'AVAILABLE' | 'PENDING' | 'BOOKED'
}
const skillLevelLabels = {
  BEGINNER: 'beginner',
  INTERMEDIATE: 'intermediate',
  ADVANCED: 'advanced',
} as const

type DashboardSkill = {
  skill_id: number
  name: string
  experience_level: keyof typeof skillLevelLabels
}
type Props = {
  token: string
  onSessionExpired: () => void
}

type LoadStatus = 'loading' | 'ready' | 'error'

export default function DashboardPage({ token, onSessionExpired }: Props) {
  const { t, locale } = useLanguage()
  const sessionDate = new Intl.DateTimeFormat(locale, {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: 'Asia/Ho_Chi_Minh',
  })
  const [sessions, setSessions] = useState<DashboardSession[]>([])
  const [sessionStatus, setSessionStatus] = useState<LoadStatus>('loading')
  const [sessionFilter, setSessionFilter] =
    useState<'all' | 'learner' | 'mentor'>('all')
  const [receivedBookings, setReceivedBookings] = useState<DashboardBooking[]>([])
  const [sentBookings, setSentBookings] = useState<DashboardBooking[]>([])
  const [bookingStatus, setBookingStatus] = useState<LoadStatus>('loading')

  const [openSlots, setOpenSlots] = useState<DashboardSlot[]>([])
  const [slotStatus, setSlotStatus] = useState<LoadStatus>('loading')
  const [skills, setSkills] = useState<DashboardSkill[]>([])
  const [skillStatus, setSkillStatus] = useState<LoadStatus>('loading')

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller

    async function loadSessions() {
      try {
        const response = await fetch('/api/sessions/me', {
          headers: { Authorization: `Bearer ${token}` },
          signal,
        })

        if (signal.aborted) return

        if (response.status === 401) {
          onSessionExpired()
          return
        }

        if (!response.ok) throw new Error('Could not load sessions')

        const data: DashboardSession[] = await response.json()
        if (!Array.isArray(data)) throw new Error('Invalid session list')
        if (signal.aborted) return

        const now = Date.now()
        const upcoming = data
          .filter(session =>
            session.session_status === 'SCHEDULED'
            && Date.parse(session.starts_at) > now,
          )
          .sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at))

        setSessions(upcoming)
        setSessionStatus('ready')
      } catch {
        if (!signal.aborted) setSessionStatus('error')
      }
    }

    void loadSessions()
    return () => controller.abort()
  }, [token, onSessionExpired])

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller

    async function loadList(path: string): Promise<DashboardBooking[]> {
      const response = await fetch(path, {
        headers: { Authorization: `Bearer ${token}` },
        signal,
      })

      if (response.status === 401 && !signal.aborted) {
        controller.abort()
        onSessionExpired()
      }

      if (!response.ok) throw new Error('Could not load bookings')

      const data: DashboardBooking[] = await response.json()
      if (!Array.isArray(data)) throw new Error('Invalid booking list')

      return data.filter(booking => booking.status === 'PENDING')
    }

    async function loadBookings() {
      try {
        const [received, sent] = await Promise.all([
          loadList('/api/bookings/received'),
          loadList('/api/bookings/sent'),
        ])

        if (signal.aborted) return

        setReceivedBookings(received)
        setSentBookings(sent)
        setBookingStatus('ready')
      } catch {
        if (!signal.aborted) setBookingStatus('error')
      }
    }

    void loadBookings()
    return () => controller.abort()
  }, [token, onSessionExpired])

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller

    async function loadSlots() {
      try {
        const response = await fetch('/api/availability/me', {
          headers: { Authorization: `Bearer ${token}` },
          signal,
        })

        if (signal.aborted) return

        if (response.status === 401) {
          onSessionExpired()
          return
        }

        if (!response.ok) throw new Error('Could not load availability')

        const data: DashboardSlot[] = await response.json()
        if (!Array.isArray(data)) throw new Error('Invalid availability list')
        if (signal.aborted) return

        const now = Date.now()
        const upcoming = data
          .filter(slot =>
            (slot.slot_status === 'AVAILABLE' || slot.slot_status === 'PENDING')
            && Date.parse(slot.starts_at) > now
            && Date.parse(slot.ends_at) > Date.parse(slot.starts_at),
          )
          .sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at))

        setOpenSlots(upcoming)
        setSlotStatus('ready')
      } catch {
        if (!signal.aborted) setSlotStatus('error')
      }
    }

    void loadSlots()
    return () => controller.abort()
  }, [token, onSessionExpired])
useEffect(() => {
  const controller = new AbortController()
  const { signal } = controller

  async function loadSkills() {
    try {
      const response = await fetch('/api/users/me/skills', {
        headers: { Authorization: `Bearer ${token}` },
        signal,
      })

      if (signal.aborted) return

      if (response.status === 401) {
        onSessionExpired()
        return
      }

      if (!response.ok) throw new Error('Could not load teaching skills')

      const data: DashboardSkill[] = await response.json()
      if (!Array.isArray(data)) throw new Error('Invalid skill list')
      if (signal.aborted) return

      setSkills(data)
      setSkillStatus('ready')
    } catch {
      if (!signal.aborted) setSkillStatus('error')
    }
  }

  void loadSkills()
  return () => controller.abort()
}, [token, onSessionExpired])
  const latestReceived = receivedBookings[0]
  const latestSent = sentBookings[0]
  const visibleSessions = sessions.filter(session =>
    sessionFilter === 'all'
    || session.is_learner === (sessionFilter === 'learner'),
  )

  return (
    <section className="sj-dashboard" aria-labelledby="dashboard-title">
      <h1 id="dashboard-title">{t('dashboardTitle')}</h1>

      <div className="sj-dashboard-stats">
        <a className="panel sj-dashboard-blue" href="#/sessions">
          <strong>{sessionStatus === 'ready' ? sessions.length : '—'}</strong>
          {t('dashboardUpcoming')}
        </a>

        <a className="panel sj-dashboard-amber" href="#/bookings?tab=received">
          <strong>{bookingStatus === 'ready' ? receivedBookings.length : '—'}</strong>
          {t('dashboardIncoming')}
        </a>

        <a className="panel sj-dashboard-green" href="#/availability">
          <strong>{slotStatus === 'ready' ? openSlots.length : '—'}</strong>
          {t('dashboardOpenSlots')}
        </a>
      </div>

      <div className="sj-dashboard-grid">
        <section className="panel">
          <h2>{t('dashboardUpcoming')}</h2>
          <div className="sj-dashboard-filters" role="group" aria-label={t('dashboardFilter')}>
            {([
              ['all', 'all'],
              ['learner', 'dashboardLearning'],
              ['mentor', 'dashboardMentoring'],
            ] as const).map(([value, label]) => (
              <button
                key={value}
                type="button"
                className={`button ${sessionFilter === value ? 'primary' : 'secondary'}`}
                aria-pressed={sessionFilter === value}
                onClick={() => setSessionFilter(value)}
              >
                {t(label)}
              </button>
            ))}
          </div>
          {sessionStatus === 'loading' && <p role="status">{t('loading')}</p>}

          {sessionStatus === 'error' && (
            <p role="alert">{t('sessionsLoadFailed')}</p>
          )}

          {sessionStatus === 'ready' && visibleSessions.length === 0 && (
            <p className="muted">
              {t(sessionFilter === 'all' ? 'noUpcomingSessions' : 'dashboardNoFilteredSessions')}
            </p>
          )}

          {sessionStatus === 'ready' && visibleSessions.length > 0 && (
            <ul>
              {visibleSessions.slice(0, 3).map(session => (
                <li key={session.session_id}>
                  <strong>{session.skill_name ?? t('unknownSkill')}</strong>
                  <div className="muted">
                    {sessionDate.format(new Date(session.starts_at))}
                    {' · '}
                    {t(session.is_learner ? 'dashboardLearning' : 'dashboardMentoring')}
                    {session.counterpart_name
                      ? ` · ${t('withPerson')} ${session.counterpart_name}`
                      : ''}
                  </div>
                </li>
              ))}
            </ul>
          )}

          <a href="#/sessions">{t('dashboardViewSessions')} →</a>
        </section>

        <section className="panel">
          <h2>{t('dashboardRequests')}</h2>

          {bookingStatus === 'loading' && <p role="status">{t('loading')}</p>}

          {bookingStatus === 'error' && (
            <p role="alert">{t('requestsLoadFailed')}</p>
          )}

          {bookingStatus === 'ready' && !latestReceived && !latestSent && (
            <p className="muted">{t('noPendingRequests')}</p>
          )}

          {latestReceived && (
            <p>
              <strong>{t('dashboardAwaitingYou')}</strong>
              <br />
              <a href={`#/bookings?tab=received&focus=${latestReceived.id}`}>
                {latestReceived.skill_name ?? t('dashboardRequests')}
              </a>
              {latestReceived.learner_name
                ? ` · ${t('dashboardFrom')} ${latestReceived.learner_name}`
                : ''}
            </p>
          )}

          {latestSent && (
            <p>
              <strong>{t('dashboardAwaitingMentor')}</strong>
              <br />
              <a href={`#/bookings?tab=sent&focus=${latestSent.id}`}>
                {latestSent.skill_name ?? t('dashboardRequests')}
              </a>
              {latestSent.teacher_name
                ? ` · ${t('withPerson')} ${latestSent.teacher_name}`
                : ''}
            </p>
          )}

          <a href="#/bookings?tab=received">{t('dashboardViewRequests')} →</a>
        </section>

        <section className="panel">
          <h2>{t('dashboardOpenSlots')}</h2>

          {slotStatus === 'loading' && <p role="status">{t('loading')}</p>}

          {slotStatus === 'error' && (
            <p role="alert">{t('availabilityLoadFailed')}</p>
          )}

          {slotStatus === 'ready' && openSlots.length === 0 && (
            <p className="muted">{t('dashboardNoOpenSlots')}</p>
          )}

          {slotStatus === 'ready' && openSlots.length > 0 && (
            <ul>
              {openSlots.slice(0, 3).map(slot => (
                <li key={slot.id}>
                  <strong>
                    {sessionDate.formatRange(
                      new Date(slot.starts_at),
                      new Date(slot.ends_at),
                    )}
                  </strong>
                  <div className="muted">
                    {t(slot.slot_status === 'PENDING' ? 'pending' : 'slotAvailable')}
                  </div>
                </li>
              ))}
            </ul>
          )}

          <a href="#/availability">{t('dashboardViewAvailability')} →</a>
        </section>

        <section className="panel">
          <h2>{t('dashboardTeaching')}</h2>

          {skillStatus === 'loading' && <p role="status">{t('loading')}</p>}

          {skillStatus === 'error' && (
            <p role="alert">{t('dashboardSkillsLoadFailed')}</p>
          )}

          {skillStatus === 'ready' && skills.length === 0 && (
            <p className="muted">{t('noTeachingSkills')}</p>
          )}

          {skillStatus === 'ready' && skills.length > 0 && (
            <ul>
              {skills.slice(0, 3).map(skill => (
                <li key={skill.skill_id}>
                  <strong>{skill.name}</strong>
                  <span className="muted">
                    {' · '}
                    {t(skillLevelLabels[skill.experience_level])}
                  </span>
                </li>
              ))}
            </ul>
          )}

          <a href="#/account/skills">{t('dashboardManageSkills')} →</a>
        </section>
      </div>
    </section>
  )
}
