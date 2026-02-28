"use client"

import { use, useState, useMemo } from "react"
import { notFound } from "next/navigation"
import Link from "next/link"
import type { SessionType } from "@/lib/mock-data"
import { TypeBadge } from "@/components/status-badge"
import { ArrowLeft, User, CalendarDays, ChevronDown, ChevronRight } from "lucide-react"
import { useMockSessions } from "@/hooks/use-mock-sessions"
import { listDebateEvents, listStudents } from "@/lib/application/roster-service"

export default function StudentProfilePage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = use(params)
  const allStudents = listStudents()
  const student = allStudents.find((s) => s.id === id)

  if (!student) {
    notFound()
  }

  return (
    <div className="flex flex-col gap-6">
      <Link
        href="/teacher/students"
        className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors w-fit"
      >
        <ArrowLeft className="h-4 w-4" />
        학생 목록으로
      </Link>

      <div className="flex items-center gap-4">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted">
          <User className="h-5 w-5 text-muted-foreground" />
        </div>
        <div>
          <h1 className="text-xl font-semibold text-foreground">{student.name}</h1>
          <p className="text-sm text-muted-foreground">{student.className}</p>
        </div>
      </div>

      <StudentSessions studentId={student.id} />
    </div>
  )
}

function StudentSessions({ studentId }: { studentId: string }) {
  const allStudents = listStudents()
  const debateEvents = listDebateEvents()
  const { sessions } = useMockSessions()
  const [typeFilter, setTypeFilter] = useState<SessionType | "all">("all")
  const [openSessions, setOpenSessions] = useState<Set<string>>(new Set())

  const studentSessions = useMemo(() => {
    return sessions.filter((s) => {
      if (typeFilter !== "all" && s.type !== typeFilter) return false
      if (s.teams) {
        return (
          s.teams.team1.some((t) => t.id === studentId) ||
          s.teams.team2.some((t) => t.id === studentId)
        )
      }
      return allStudents.find((st) => st.id === studentId)?.classId === s.classId
    })
  }, [studentId, typeFilter])

  const toggleSession = (sessionId: string) => {
    setOpenSessions((prev) => {
      const next = new Set(prev)
      if (next.has(sessionId)) next.delete(sessionId)
      else next.add(sessionId)
      return next
    })
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-2">
        {(["all", "Debate", "Presentation"] as const).map((type) => (
          <button
            key={type}
            onClick={() => setTypeFilter(type)}
            className={`rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
              typeFilter === type
                ? "bg-primary text-primary-foreground"
                : "bg-muted text-muted-foreground hover:bg-accent"
            }`}
          >
            {type === "all" ? "전체" : type === "Debate" ? "토론" : "발표"}
          </button>
        ))}
      </div>

      {studentSessions.length > 0 ? (
        <div className="flex flex-col gap-2">
          {studentSessions.map((session) => {
            const isOpen = openSessions.has(session.id)
            const events = debateEvents.filter(
              (e) => e.sessionId === session.id && e.studentId === studentId
            )

            return (
              <div
                key={session.id}
                className="rounded-lg border border-border bg-card overflow-hidden"
              >
                <button
                  onClick={() => toggleSession(session.id)}
                  className="flex w-full items-center justify-between px-4 py-3 text-left hover:bg-accent/50 transition-colors"
                >
                  <div className="flex flex-col gap-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-card-foreground">
                        {session.title}
                      </span>
                      <TypeBadge type={session.type} />
                    </div>
                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <CalendarDays className="h-3 w-3" />
                      {new Date(session.date).toLocaleDateString("ko-KR", {
                        year: "numeric",
                        month: "short",
                        day: "numeric",
                      })}
                    </div>
                  </div>
                  {isOpen ? (
                    <ChevronDown className="h-4 w-4 text-muted-foreground" />
                  ) : (
                    <ChevronRight className="h-4 w-4 text-muted-foreground" />
                  )}
                </button>

                {isOpen && (
                  <div className="border-t border-border px-4 py-3">
                    {events.length > 0 ? (
                      <div className="flex flex-col gap-2">
                        {events.map((evt) => (
                          <div
                            key={evt.id}
                            className="flex items-start gap-3 rounded-md bg-muted/50 px-3 py-2"
                          >
                            <span className="inline-flex rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                              {evt.speechType === "Claim"
                                ? "주장"
                                : evt.speechType === "Rebuttal"
                                  ? "반박"
                                  : "질문"}
                            </span>
                            <div className="flex-1">
                              <p className="text-sm text-card-foreground">
                                {evt.note || "기록된 메모가 없습니다."}
                              </p>
                              <p className="mt-0.5 text-xs text-muted-foreground">
                                {evt.round}라운드 - {evt.team === "Team 1" ? "1팀" : "2팀"}
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-sm text-muted-foreground">
                        이 세션에 기록된 이벤트가 없습니다.
                      </p>
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      ) : (
        <div className="rounded-lg border border-dashed border-border py-12 text-center">
          <p className="text-sm text-muted-foreground">
            이 학생의 세션 기록이 없습니다.
          </p>
        </div>
      )}
    </div>
  )
}
