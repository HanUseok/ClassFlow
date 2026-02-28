"use client"

import { useEffect, useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { WaitingScreen } from "@/components/station/waiting-screen"
import { LiveDebateScreen } from "@/components/station/live-debate-screen"
import { QuickAddScreen } from "@/components/station/quick-add-screen"
import { useMockSessions } from "@/hooks/use-mock-sessions"
import { useSessionFlow } from "@/hooks/use-session-flow"
import { buildReportPayload, buildFreeModeImaginedLogs } from "@/lib/domain/session"

type StationState = "waiting" | "live"
const PHASE_KEYS = ["Opening", "Rebuttal", "Rerebuttal", "FinalSummary"] as const
type PhaseKey = (typeof PHASE_KEYS)[number]
const STATION_FLOW_ID = "station-default-flow"

export default function StationPage() {
  const router = useRouter()
  const [state, setState] = useState<StationState>("waiting")
  const { sessions, hydrated, setStatus } = useMockSessions()
  const [orderedMembers, setOrderedMembers] = useState<{ id: string; name: string; roleLabel: string }[]>([])
  const flow = useSessionFlow()

  const activeDebate = useMemo(
    () => {
      const debateSessions = sessions.filter((session) => session.type === "Debate")
      if (debateSessions.length === 0) return undefined

      const live = debateSessions.find((session) => session.status === "Live")
      if (live) return live

      const pending = debateSessions.find((session) => session.status === "Pending")
      if (pending) return pending

      // Mock/demo fallback: allow station to open with the most recent debate even if ended.
      return [...debateSessions].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())[0]
    },
    [sessions]
  )

  const teamMembers = useMemo(() => {
    const affirmative = activeDebate?.teams?.team1 ?? []
    const negative = activeDebate?.teams?.team2 ?? []
    const maxLength = Math.max(affirmative.length, negative.length)
    const merged: { id: string; name: string; roleLabel: string }[] = []

    for (let i = 0; i < maxLength; i += 1) {
      const a = affirmative[i]
      if (a) merged.push({ id: a.id, name: a.name, roleLabel: `찬성 ${i + 1}` })
      const n = negative[i]
      if (n) merged.push({ id: n.id, name: n.name, roleLabel: `반대 ${i + 1}` })
    }
    return merged
  }, [activeDebate?.teams?.team1, activeDebate?.teams?.team2])

  useEffect(() => {
    setOrderedMembers(teamMembers)
    flow.resetGroup(STATION_FLOW_ID)
  }, [activeDebate?.id, teamMembers])

  const groupState = flow.getGroupState(STATION_FLOW_ID)
  const currentPhase: PhaseKey = groupState.phase
  const currentSpeakerIndex = groupState.currentSpeakerIndex
  const isSpeechRunning = groupState.isSpeechRunning
  const debateMode = activeDebate?.debate?.mode ?? "Ordered"
  const isDebateFinished = flow.isDebateFinished(STATION_FLOW_ID, orderedMembers.length, debateMode)

  const moveOrderTo = (from: number, to: number) => {
    setOrderedMembers((prev) => {
      if (from === to || from < 0 || to < 0 || from >= prev.length || to >= prev.length) return prev
      const next = [...prev]
      const [picked] = next.splice(from, 1)
      next.splice(to, 0, picked)
      return next
    })
  }

  const handlePhaseChange = (nextPhase: string) => {
    const nextIndex = PHASE_KEYS.indexOf(nextPhase as PhaseKey)
    if (nextIndex < 0) return
    flow.setGroupPhase(STATION_FLOW_ID, PHASE_KEYS[nextIndex])
  }

  const handleSelectSpeaker = (index: number) => {
    if (index < 0 || index >= orderedMembers.length) return
    flow.setGroupSpeakerIndex(STATION_FLOW_ID, index)
  }

  const handleEndDebate = () => {
    if (!activeDebate) return
    flow.setSpeechRunning(STATION_FLOW_ID, false)
    setStatus(activeDebate.id, "Ended")

    const logs = debateMode === "Free" ? buildFreeModeImaginedLogs(orderedMembers) : []
    const reportPath = buildReportPayload({
      names: orderedMembers.map((member) => member.name),
      round: 1,
      phase: debateMode === "Free" ? "자유토론" : "마무리",
      logs,
      sessionId: activeDebate.id,
      teacherGuided: activeDebate.debate?.teacherGuided ?? false,
      sessionTitle: activeDebate.title,
      sessionStatus: "Ended",
      groupCount: 1,
      groupLayout: JSON.stringify([
        {
          affirmative: (activeDebate.teams?.team1 ?? []).map((student) => student.name),
          negative: (activeDebate.teams?.team2 ?? []).map((student) => student.name),
        },
      ]),
    })
    router.push(`${reportPath}&source=station`)
  }

  if (!hydrated) {
    return (
      <div className="w-full max-w-6xl rounded-lg border border-border p-6 text-sm text-muted-foreground">
        스테이션 불러오는 중...
      </div>
    )
  }

  if (!activeDebate) {
    return (
      <div className="w-full max-w-6xl rounded-lg border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
        진행 가능한 토론 세션이 없습니다. Teacher에서 먼저 생성해 주세요.
      </div>
    )
  }

  return (
    <div className="w-full max-w-6xl">
      {state === "waiting" && (
        <WaitingScreen
          onJoin={() => setState("live")}
          sessionInfo={{
            topic: activeDebate.topic ?? "No topic",
            teacherName: "Teacher",
            createdAt: `${activeDebate.date}T09:00:00`,
            memberCount: orderedMembers.length,
            hasSpeakingOrder: orderedMembers.length > 0,
          }}
        />
      )}
      {state === "live" && (
        <div className="flex flex-col gap-4">
	          <LiveDebateScreen
            round={1}
            phase={currentPhase}
            durationSeconds={120}
            isSpeechRunning={isSpeechRunning}
            debateMode={debateMode}
            teamMembers={orderedMembers}
            currentSpeakerIndex={currentSpeakerIndex}
	            onEndDebate={handleEndDebate}
            onMoveOrderTo={moveOrderTo}
            onSelectSpeaker={handleSelectSpeaker}
            onPhaseChange={handlePhaseChange}
          />
          <QuickAddScreen
            round={1}
            phase={currentPhase}
            durationSeconds={120}
            recordLimitPerRound={6}
            debateMode={debateMode}
            teamMembers={orderedMembers}
            currentSpeaker={orderedMembers[currentSpeakerIndex]}
            onStartSpeech={() => {
              flow.setSpeechRunning(STATION_FLOW_ID, true)
            }}
            onEndSpeech={() => flow.handleEndSpeech(STATION_FLOW_ID, orderedMembers.length, debateMode)}
            debateFinished={isDebateFinished}
            compact
          />
        </div>
      )}
    </div>
  )
}
