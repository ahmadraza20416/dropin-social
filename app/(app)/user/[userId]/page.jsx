"use client"

import { useEffect, useState } from "react"
import { useParams, useRouter } from "next/navigation"
import { SkeletonLoader } from "@/components/SkeletonLoader"
import { VibeIcon } from "@/components/VibeIcon"
import { vibeMatchScore } from "@/lib/vibe"

const REPORT_REASONS = [
  { value: "harassment", label: "Harassment or abusive behavior" },
  { value: "fake_location", label: "Fake location" },
  { value: "fake_profile", label: "Fake profile" },
  { value: "spam", label: "Spam or scam" },
  { value: "other", label: "Something else" },
]

export default function PublicProfilePage() {
  const params = useParams()
  const router = useRouter()
  const userId = params?.userId

  const [user, setUser] = useState(null)
  const [me, setMe] = useState(null)
  const [myPos, setMyPos] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [waving, setWaving] = useState(false)

  // Friend state
  const [friendState, setFriendState] = useState("none") // none | outgoing | friends
  const [friendBusy, setFriendBusy] = useState(false)

  // Report modal
  const [showReport, setShowReport] = useState(false)
  const [reportReason, setReportReason] = useState("harassment")
  const [reportDesc, setReportDesc] = useState("")
  const [reportBusy, setReportBusy] = useState(false)
  const [reportDone, setReportDone] = useState(false)

  useEffect(() => {
    fetch("/api/auth/me")
      .then(r => r.json())
      .then(d => { if (d.ok) setMe(d.user) })
      .catch(() => {})

    navigator.geolocation?.getCurrentPosition(
      (pos) => setMyPos({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => {},
      { enableHighAccuracy: true, timeout: 8000 }
    )
  }, [])

  useEffect(() => {
    if (!userId) return
    async function load() {
      try {
        const qs = myPos ? `?lat=${myPos.lat}&lng=${myPos.lng}` : ""
        const res = await fetch(`/api/user/${userId}${qs}`)
        const data = await res.json()
        if (res.ok) setUser(data.user)
        else setError(data.error)
      } catch (err) {
        setError("Failed to load profile")
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [userId, myPos])

  // Load friendship state with this user
  useEffect(() => {
    if (!me?._id || !userId || String(me._id) === String(userId)) return
    fetch(`/api/friends?userId=${me._id}`)
      .then(r => r.ok ? r.json() : null)
      .then(d => {
        if (!d) return
        if (d.friends?.some(f => String(f._id) === String(userId) || String(f.userId) === String(userId))) setFriendState("friends")
        else if (d.outgoing?.some(f => String(f._id) === String(userId) || String(f.userId) === String(userId))) setFriendState("outgoing")
        else setFriendState("none")
      })
      .catch(() => {})
  }, [me, userId])

  const isSelf = me && String(me._id) === String(userId)

  const handleSendWave = async () => {
    if (!me || waving) return
    setWaving(true)
    try {
      const res = await fetch("/api/chat/dm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: me._id, otherUserId: userId })
      })
      const data = await res.json()
      if (res.ok) {
        router.push(`/chat/${data.roomId}`)
      }
    } catch (err) {
      console.error(err)
    } finally {
      setWaving(false)
    }
  }

  const handleFriendAction = async () => {
    if (!me || friendBusy) return
    if (friendState === "friends") {
      if (!confirm("Remove this friend?")) return
      setFriendBusy(true)
      try {
        await fetch(`/api/friends?userId=${me._id}&friendId=${userId}`, { method: "DELETE" })
        setFriendState("none")
      } finally { setFriendBusy(false) }
      return
    }
    if (friendState === "outgoing") return
    setFriendBusy(true)
    try {
      const res = await fetch("/api/friends/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: me._id, targetId: userId })
      })
      if (res.ok) setFriendState("outgoing")
    } finally { setFriendBusy(false) }
  }

  const handleBlock = async () => {
    if (!confirm("Block this user? You won't see each other in discovery anymore.")) return
    try {
      const res = await fetch(`/api/user/${userId}/block`, { method: "POST" })
      if (res.ok) {
        alert("User blocked.")
        router.push("/discover")
      }
    } catch (err) { console.error(err) }
  }

  const handleReport = async () => {
    if (!me || reportBusy) return
    setReportBusy(true)
    try {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reporterId: me._id,
          reportedId: userId,
          reason: reportReason,
          description: reportDesc,
        })
      })
      if (res.ok) {
        setReportDone(true)
        setTimeout(() => {
          setShowReport(false)
          setReportDone(false)
          setReportDesc("")
        }, 1500)
      }
    } catch (err) {
      console.error(err)
    } finally {
      setReportBusy(false)
    }
  }

  if (loading) return <div className="p-8 max-w-2xl mx-auto"><SkeletonLoader variant="card" count={2} /></div>
  if (error) return <div className="p-8 text-center text-surface-500">{error}</div>
  if (!user) return null

  const matchScore = vibeMatchScore(me?.currentVibe || 'anything', user.currentVibe || 'anything')

  return (
    <div className="mx-auto max-w-2xl px-6 py-10 animate-fade-in">
      {/* Header / Avatar */}
      <div className="flex flex-col items-center text-center mb-10">
        <div className="relative mb-6">
          <div className="h-32 w-32 rounded-[3rem] bg-gradient-to-br from-brand-500 to-teal-400 shadow-brand flex items-center justify-center text-5xl font-black text-white rotate-3 overflow-hidden">
            {user.avatarUrl ? <img src={user.avatarUrl} alt="" className="h-full w-full object-cover rounded-[3rem]" /> : user.displayName?.charAt(0)}
          </div>
          {user.isIdVerified && (
            <div className="absolute -bottom-2 -right-2 h-10 w-10 bg-emerald-500 rounded-full border-4 border-white flex items-center justify-center text-white shadow-lg" title="Verified Member">
              <svg className="h-6 w-6" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M6.267 3.455a3.066 3.066 0 001.745-.723 3.066 3.066 0 013.976 0 3.066 3.066 0 001.745.723 3.066 3.066 0 012.812 2.812c.051.643.304 1.254.723 1.745a3.066 3.066 0 010 3.976 3.066 3.066 0 00-.723 1.745 3.066 3.066 0 01-2.812 2.812 3.066 3.066 0 00-1.745.723 3.066 3.066 0 01-3.976 0 3.066 3.066 0 00-1.745-.723 3.066 3.066 0 01-2.812-2.812 3.066 3.066 0 00-.723-1.745 3.066 3.066 0 010-3.976 3.066 3.066 0 00.723-1.745 3.066 3.066 0 012.812-2.812zm7.44 5.252a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" /></svg>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 mb-1">
          <h1 className="text-3xl font-black text-surface-900">{user.displayName?.split(' ')[0]}</h1>
          {user.distanceKm !== null && user.distanceKm !== undefined && (
            <>
              <span className="text-surface-300 font-bold">·</span>
              <span className="text-brand-600 font-bold">{user.distanceKm} km away</span>
            </>
          )}
        </div>

        {user.isActive ? (
          <div className="flex items-center gap-2 mb-6">
            <span className="h-2 w-2 rounded-full bg-emerald-500 shadow-glow-teal animate-pulse" />
            <span className="text-[10px] font-bold text-emerald-600 uppercase tracking-widest">Active Now</span>
          </div>
        ) : (
          <div className="flex items-center gap-2 mb-6">
            <span className="h-2 w-2 rounded-full bg-surface-300" />
            <span className="text-[10px] font-bold text-surface-400 uppercase tracking-widest">Offline</span>
          </div>
        )}

        {/* Vibe Match Badge */}
        <div className="px-4 py-2 bg-indigo-50 border border-indigo-200 rounded-2xl flex items-center gap-3">
          <div className="flex items-center gap-1.5">
            <VibeIcon vibe={user.currentVibe} size="sm" />
            <span className="text-xs font-bold text-surface-800 uppercase tracking-wider">{user.currentVibe}</span>
          </div>
          <div className="h-4 w-px bg-surface-200" />
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] font-bold text-surface-400 uppercase tracking-widest">Match Score</span>
            <span className="text-sm font-black text-indigo-600">{matchScore}%</span>
          </div>
        </div>
      </div>

      {/* Bio / Quote */}
      <div className="glass-card p-6 mb-8 relative overflow-hidden">
        <div className="absolute top-0 right-0 p-4 opacity-5 text-4xl text-surface-900">&quot;</div>
        <p className="text-lg text-surface-700 font-medium leading-relaxed italic">
          {user.bio || "Just joined DropIn! Let's find a cool spot to hangout."}
        </p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 gap-4 mb-10">
        <div className="glass-card p-4 text-center">
          <p className="text-2xl font-black text-surface-900">{user.totalPublicHangouts || 0}</p>
          <p className="text-[9px] font-bold text-surface-400 uppercase tracking-[0.2em] mt-1">Public Hangouts</p>
        </div>
        <div className="glass-card p-4 text-center">
          <div className="flex items-center justify-center gap-1">
            <p className="text-2xl font-black text-surface-900">{user.communityRating?.toFixed(1) || "5.0"}</p>
            <span className="text-amber-400 text-lg">★</span>
          </div>
          <p className="text-[9px] font-bold text-surface-400 uppercase tracking-[0.2em] mt-1">Community Rating</p>
        </div>
      </div>

      {/* Actions */}
      {!isSelf && (
        <div className="flex flex-col gap-4">
          <button
            onClick={handleSendWave}
            disabled={waving}
            className="w-full btn-primary !py-5 !rounded-3xl flex items-center justify-center gap-3 group"
          >
            <span className="text-2xl group-hover:animate-bounce">👋</span>
            <span className="text-sm font-black uppercase tracking-widest">{waving ? "Waving..." : "Send a Wave"}</span>
          </button>

          <button
            onClick={handleFriendAction}
            disabled={friendBusy || friendState === "outgoing"}
            className={`w-full !py-4 !rounded-3xl flex items-center justify-center gap-3 text-sm font-black uppercase tracking-widest transition-all border ${
              friendState === "friends"
                ? "bg-surface-50 border-surface-200 text-surface-500 hover:bg-red-50 hover:border-red-200 hover:text-red-600"
                : friendState === "outgoing"
                ? "bg-amber-50 border-amber-200 text-amber-700 cursor-default"
                : "bg-white border-brand-200 text-brand-700 hover:bg-brand-50"
            }`}
          >
            <span>{friendState === "friends" ? "✓" : friendState === "outgoing" ? "⏳" : "＋"}</span>
            <span>{friendState === "friends" ? "Friends — tap to remove" : friendState === "outgoing" ? "Request pending" : "Add Friend"}</span>
          </button>

          <div className="flex gap-4">
            <button
              onClick={handleBlock}
              className="flex-1 bg-surface-50 hover:bg-red-50 border border-surface-200 hover:border-red-200 text-surface-500 hover:text-red-600 py-4 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all"
            >
              Block User
            </button>
            <button
              onClick={() => setShowReport(true)}
              className="flex-1 bg-surface-50 hover:bg-surface-100 border border-surface-200 text-surface-500 hover:text-surface-800 py-4 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all"
            >
              Report Profile
            </button>
          </div>
        </div>
      )}

      {/* Report Modal */}
      {showReport && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-surface-900/40 backdrop-blur-sm p-4 animate-fade-in" onClick={() => !reportBusy && setShowReport(false)}>
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-soft-lg animate-scale-in" onClick={(e) => e.stopPropagation()}>
            {reportDone ? (
              <div className="py-8 text-center">
                <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 text-2xl">✓</div>
                <h3 className="font-display text-lg font-bold text-surface-900">Report submitted</h3>
                <p className="mt-2 text-sm text-surface-500">Our safety team will review it. Thank you for keeping DropIn safe.</p>
              </div>
            ) : (
              <>
                <h3 className="font-display text-lg font-bold text-surface-900">Report this profile</h3>
                <p className="mt-1 text-xs text-surface-500">Reports are anonymous and reviewed by the safety team.</p>

                <div className="mt-5 space-y-2">
                  {REPORT_REASONS.map((r) => (
                    <button
                      key={r.value}
                      onClick={() => setReportReason(r.value)}
                      className={`w-full rounded-xl border px-4 py-3 text-left text-sm font-medium transition-all ${
                        reportReason === r.value
                          ? "border-brand-400 bg-brand-50 text-brand-700"
                          : "border-surface-200 bg-white text-surface-600 hover:bg-surface-50"
                      }`}
                    >
                      {r.label}
                    </button>
                  ))}
                </div>

                <textarea
                  value={reportDesc}
                  onChange={(e) => setReportDesc(e.target.value.slice(0, 500))}
                  placeholder="Add details (optional)"
                  rows={2}
                  className="input-glow mt-4 w-full resize-none text-surface-900"
                />

                <div className="mt-5 flex gap-3">
                  <button onClick={() => setShowReport(false)} className="btn-secondary flex-1">Cancel</button>
                  <button onClick={handleReport} disabled={reportBusy} className="btn-danger flex-1">
                    {reportBusy ? "Sending..." : "Submit report"}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
