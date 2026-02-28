"use client"

import Link from "next/link"
import { useEffect, useMemo, useState } from "react"
import { useParams, useRouter } from "next/navigation"
import { ArrowLeft, Pause, Play, Square } from "lucide-react"
import type { Session } from "@/lib/mock-data"
import { LiveDebateScreen } from "@/components/station/live-debate-screen"
import { QuickAddScreen } from "@/components/station/quick-add-screen"
import { PresentationView } from "@/components/session/presentation-view"
import { DebateGroupPanel } from "@/components/session/debate-group-panel"
import { StatusBadge, TypeBadge } from "@/components/status-badge"
import { Button } from "@/components/ui/button"
import { useMockSessions } from "@/hooks/use-mock-sessions"
import { useSessionFlow } from "@/hooks/use-session-flow"
import {
  buildDebateGroups,
  buildFreeModeImaginedLogs,
  buildReportPayload,
  collectUniqueMembers,
  mergeGroupMembers,
  reorderSpeakers,
  type DebateGroup,
  type PhaseKey,
} from "@/lib/domain/session"
import { getDebateStatusLabel, getPhaseLabel, getSpeakerBoundaryState } from "@/lib/domain/session/view-model"

export function SessionDetailPageContent() {
  const params = useParams<{ id: string }>()
  const router = useRouter()
  const { sessions, hydrated, setStatus, setDebateGroups } = useMockSessions()
  const session = sessions.find((item) => item.id === params.id)

  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({})
  const [endedByDebateClose, setEndedByDebateClose] = useState(false)
  const [viewMode, setViewMode] = useState<"progress" | "manage">("progress")
  const flow = useSessionFlow()

  const debateGroups = useMemo(() => {
    if (!session || session.type !== "Debate") return [] as DebateGroup[]
    const storedGroups = session.debate?.groups ?? []
    const targetCount = Math.max(1, storedGroups.length || 0)
    const fallbackGroups = buildDebateGroups(session, targetCount)

    return Array.from({ length: targetCount }, (_, index) => {
      const found = storedGroups[index]
      if (found && (found.affirmative.length > 0 || found.negative.length > 0 || found.moderator)) {
        return found
      }
      return fallbackGroups[index]
    })
  }, [session])

  const isTeacherGuided = session?.type === "Debate" && session.debate?.teacherGuided === true
  const debateMode = session?.type === "Debate" ? session.debate?.mode ?? "Ordered" : "Ordered"

  useEffect(() => {
    if (!session || session.type !== "Debate") return
    setViewMode(session.debate?.teacherGuided === true ? "progress" : "manage")
    debateGroups.forEach((group) => flow.resetGroup(group.id))
  }, [session?.id, session?.type, session?.debate?.teacherGuided])

  const updateGroup = (groupIndex: number, updater: (group: DebateGroup) => DebateGroup) => {
    if (!session || session.type !== "Debate") return
    const next = [...debateGroups]

    next[groupIndex] = updater(next[groupIndex])
    setDebateGroups(session.id, next)
  }

  const buildGroupLayoutForReport = () =>
    JSON.stringify(
      debateGroups.map((group) => ({
        affirmative: group.affirmative.map((student) => student.name),
        negative: group.negative.map((student) => student.name),
      }))
    )

  const syncSpeakerIndexAfterReorder = (groupId: string, from: number, to: number) => {
    const current = flow.getGroupState(groupId).currentSpeakerIndex
    if (current === from) {
      flow.setGroupSpeakerIndex(groupId, to)
      return
    }
    if (current === to) {
      flow.setGroupSpeakerIndex(groupId, from)
    }
  }

  const finishDebateAndOpenReport = () => {
    if (!session) return
    const members = collectUniqueMembers(debateGroups)
    const logs = debateMode === "Free" ? buildFreeModeImaginedLogs(members) : []
    const groupLayout = buildGroupLayoutForReport()
    setEndedByDebateClose(true)
    setOpenGroups({})
    setStatus(session.id, "Ended")
    const reportPath = buildReportPayload({
      names: members.map((m) => m.name),
      round: 1,
      phase: debateMode === "Free" ? "자유토론" : "마무리",
      logs,
      sessionId: session.id,
      teacherGuided: isTeacherGuided,
      sessionTitle: session.title,
      sessionStatus: "Ended",
      groupCount: Math.max(1, debateGroups.length),
      groupLayout,
    })
    router.push(reportPath)
  }

  if (!hydrated) {
    return (
      <div className="rounded-lg border border-border p-6 text-sm text-muted-foreground">
        세션 불러오는 중...
      </div>
    )
  }

  if (!session) {
    return (
      <div className="flex flex-col gap-4 rounded-lg border border-border p-6">
        <p className="text-sm text-muted-foreground">세션을 찾을 수 없습니다.</p>
        <Link href="/teacher/sessions" className="text-sm font-medium text-primary hover:underline">
          세션 목록으로 돌아가기
        </Link>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4">
        <Link href="/teacher/sessions" className="w-fit text-sm text-muted-foreground transition-colors hover:text-foreground">
          <span className="inline-flex items-center gap-2">
            <ArrowLeft className="h-4 w-4" />
            세션 목록으로 돌아가기
          </span>
        </Link>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col gap-1">
            <h1 className="text-xl font-semibold text-foreground">{session.title}</h1>
            {session.topic && <p className="text-sm text-muted-foreground">{session.topic}</p>}
          </div>
	          {isTeacherGuided ? (
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1 rounded-md border border-border p-1">
                  <Button size="sm" variant={viewMode === "progress" ? "default" : "ghost"} onClick={() => setViewMode("progress")}>
                    진행 화면
                  </Button>
                  <Button size="sm" variant={viewMode === "manage" ? "default" : "ghost"} onClick={() => setViewMode("manage")}>
                    관리 화면
                  </Button>
                </div>
                <TypeBadge type={session.type} />
                <StatusBadge status={session.status} />
              </div>
            ) : null}
	        </div>
	      </div>

	      {session.type === "Debate" ? (
	        isTeacherGuided && viewMode === "progress" ? (
          <div className="rounded-lg border border-border bg-card p-4">
            {(() => {
              const group = debateGroups[0]
              if (!group) {
                return <p className="text-sm text-muted-foreground">1조 데이터가 없습니다.</p>
              }

	              const teamMembers = mergeGroupMembers(group)
	              const groupState = flow.getGroupState(group.id)
	              const phase = groupState.phase
	              const currentIndexRaw = groupState.currentSpeakerIndex
	              const currentIndex = Math.min(currentIndexRaw, Math.max(0, teamMembers.length - 1))
	              const isRunning = groupState.isSpeechRunning
	              const isDebateFinished = flow.isDebateFinished(group.id, teamMembers.length, debateMode)
	              const { hasPrevSpeaker, hasNextSpeaker } = getSpeakerBoundaryState(phase, currentIndex, teamMembers.length)
              const isSessionEnded = session.status === "Ended"

              return (
                <div className="flex flex-col gap-3">
                  <LiveDebateScreen
                    round={1}
                    phase={phase}
                    durationSeconds={120}
                    isSpeechRunning={isRunning}
                    debateMode={debateMode}
                    teamMembers={teamMembers}
                    currentSpeakerIndex={currentIndex}
                    onEndDebate={() => {
                      finishDebateAndOpenReport()
                    }}
	                    onSelectSpeaker={(idx) => {
	                      flow.setGroupSpeakerIndex(group.id, idx)
	                    }}
	                    onPhaseChange={(next) => {
	                      flow.setGroupPhase(group.id, next as PhaseKey)
	                    }}
	                    onMoveOrderTo={(from, to) => {
	                      updateGroup(0, (prev) => reorderSpeakers(prev, from, to))
	                      syncSpeakerIndexAfterReorder(group.id, from, to)
	                    }}
	                  />
                  {viewMode === "progress" ? (
                    <QuickAddScreen
                      round={1}
                      phase={phase}
                      durationSeconds={120}
                      recordLimitPerRound={6}
                      debateMode={debateMode}
                      sessionId={session.id}
                      teacherGuided={isTeacherGuided}
                      sessionTitle={session.title}
                      sessionStatus={session.status}
                      groupCount={Math.max(1, debateGroups.length)}
                      groupLayout={buildGroupLayoutForReport()}
                      argumentCards={session.debate?.argumentCards}
                      teamMembers={teamMembers}
                      currentSpeaker={teamMembers[currentIndex]}
	                      onStartSpeech={() => {
	                        flow.setSpeechRunning(group.id, true)
	                        setEndedByDebateClose(false)
	                        if (session.status !== "Live") setStatus(session.id, "Live")
	                      }}
	                      onEndSpeech={() => {
	                        flow.handleEndSpeech(group.id, teamMembers.length, debateMode)
	                      }}
	                      debateFinished={isDebateFinished}
	                      compact
                    />
                  ) : (
                    <div className="mt-1 flex flex-wrap items-center gap-2 rounded-lg border border-border/60 bg-muted/30 p-3">
                      {isSessionEnded ? (
                        <div className="flex w-full flex-wrap items-center justify-between gap-2">
                          <p className="text-sm text-muted-foreground">토론이 종료된 세션입니다. 관리 화면은 읽기 전용입니다.</p>
                          <Button asChild size="sm" variant="outline">
                            <Link href="/teacher/sessions">세션 목록으로</Link>
                          </Button>
                        </div>
                      ) : null}
                      {!isSessionEnded && session.status === "Pending" ? (
                        <Button
                          size="sm"
                          onClick={() => {
                            setEndedByDebateClose(false)
                            setStatus(session.id, "Live")
	                          }}
	                        >
	                          토론 시작
                        </Button>
                      ) : null}
                      {!isSessionEnded ? (
                      <Button
                        variant="outline"
                        size="sm"
                        className="gap-2"
	                        onClick={() => {
	                          const nextRunning = !isRunning
	                          flow.setSpeechRunning(group.id, nextRunning)
	                          if (nextRunning) {
	                            setEndedByDebateClose(false)
	                            if (session.status !== "Live") {
                              setStatus(session.id, "Live")
                            }
                          }
                        }}
                      >
                        {isRunning ? (
                          <>
                            <Pause className="h-4 w-4" />
                            일시정지
                          </>
                        ) : (
                          <>
                            <Play className="h-4 w-4" />
                            재개
                          </>
                        )}
                      </Button>
                      ) : null}
                      {!isSessionEnded && hasPrevSpeaker ? (
                        <Button
                          variant="outline"
                          size="sm"
	                          onClick={() => {
	                            flow.goPrev(group.id, teamMembers.length)
	                          }}
	                        >
                          이전 발언자
                        </Button>
                      ) : null}
                      {!isSessionEnded && hasNextSpeaker ? (
                        <Button
                          variant="outline"
                          size="sm"
	                          onClick={() => {
	                            flow.goNext(group.id, teamMembers.length)
	                          }}
	                        >
                          다음 발언자
                        </Button>
                      ) : null}
                      {!isSessionEnded ? (
                      <Button
                        size="sm"
                        variant="destructive"
                        className="gap-2"
                        onClick={() => {
	                          finishDebateAndOpenReport()
                        }}
                      >
                        <Square className="h-4 w-4" />
                        토론 종료
                      </Button>
                      ) : null}
                    </div>
                  )}
                </div>
              )
            })()}
          </div>
        ) : (
        <>
	          <div className="grid gap-2 sm:grid-cols-2">
	            {debateGroups.map((group, groupIndex) => {
	              const firstSpeaker = group.affirmative[0]?.name ?? group.negative[0]?.name ?? "-"
	              const isOpen = Boolean(openGroups[group.id])
	              const teamMembers = mergeGroupMembers(group)
	              const groupState = flow.getGroupState(group.id)
	              const phase = groupState.phase
	              const currentIndexRaw = groupState.currentSpeakerIndex
	              const currentIndex = Math.min(currentIndexRaw, Math.max(0, teamMembers.length - 1))
	              const isRunning = groupState.isSpeechRunning
	              const { hasPrevSpeaker, hasNextSpeaker } = getSpeakerBoundaryState(phase, currentIndex, teamMembers.length)
	              const isDebateFinished = flow.isDebateFinished(group.id, teamMembers.length, debateMode)
	              const phaseLabel = getPhaseLabel(phase)
	              const statusLabel = getDebateStatusLabel({
	                endedByDebateClose,
	                sessionEnded: session.status === "Ended",
	                isRunning,
	              })

	              return (
	                <DebateGroupPanel
	                  key={group.id}
	                  group={group}
	                  groupIndex={groupIndex}
	                  isOpen={isOpen}
	                  phase={phase}
	                  phaseLabel={phaseLabel}
	                  statusLabel={statusLabel}
	                  isRunning={isRunning}
	                  isDebateFinished={isDebateFinished}
	                  hasPrevSpeaker={hasPrevSpeaker}
	                  hasNextSpeaker={hasNextSpeaker}
	                  firstSpeaker={firstSpeaker}
	                  teamMembers={teamMembers}
	                  currentIndex={currentIndex}
	                  debateMode={debateMode}
	                  session={session}
	                  isTeacherGuided={isTeacherGuided}
	                  viewMode={viewMode}
	                  isSessionEnded={session.status === "Ended"}
	                  groupCount={Math.max(1, debateGroups.length)}
	                  groupLayout={buildGroupLayoutForReport()}
	                  onToggleOpen={() => setOpenGroups((prev) => ({ ...prev, [group.id]: !prev[group.id] }))}
	                  onEndDebate={finishDebateAndOpenReport}
	                  onSelectSpeaker={(idx) => flow.setGroupSpeakerIndex(group.id, idx)}
	                  onPhaseChange={(next) => flow.setGroupPhase(group.id, next as PhaseKey)}
	                  onMoveOrderTo={(from, to) => {
	                    updateGroup(groupIndex, (prev) => reorderSpeakers(prev, from, to))
	                    syncSpeakerIndexAfterReorder(group.id, from, to)
	                  }}
	                  onStartSpeech={() => {
	                    flow.setSpeechRunning(group.id, true)
	                    setEndedByDebateClose(false)
	                    if (session.status !== "Live") setStatus(session.id, "Live")
	                  }}
	                  onEndSpeech={() => flow.handleEndSpeech(group.id, teamMembers.length, debateMode)}
		                  onStartDebate={() => {
		                    setEndedByDebateClose(false)
		                    setStatus(session.id, "Live")
		                    if (isTeacherGuided) setViewMode("progress")
		                  }}
	                  onToggleRunning={() => {
	                    const nextRunning = !isRunning
	                    flow.setSpeechRunning(group.id, nextRunning)
	                    if (nextRunning) {
	                      setEndedByDebateClose(false)
	                      if (session.status !== "Live") setStatus(session.id, "Live")
	                    }
	                  }}
	                  onPrevSpeaker={() => flow.goPrev(group.id, teamMembers.length)}
	                  onNextSpeaker={() => flow.goNext(group.id, teamMembers.length)}
	                />
	              )
	            })}
	          </div>
        </>
        )
      ) : (
        <PresentationView
          session={session}
          onStart={() => setStatus(session.id, "Live")}
          onEnd={() => setStatus(session.id, "Ended")}
        />
      )}
    </div>
  )
}
