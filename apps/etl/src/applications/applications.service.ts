import { Inject, Injectable, NotFoundException } from "@nestjs/common";

import { and, asc, desc, eq, sql } from "drizzle-orm";

import { DRIZZLE, schema } from "@metahunt/database";
import type { DrizzleDB } from "@metahunt/database";

import type {
  ApplicationDetail,
  ApplicationEventView,
  ApplicationStatus,
  ApplicationView,
  InterviewRoundView,
} from "./applications.contract";
import type {
  ChangeStatusDto,
  CreateApplicationDto,
  CreateEventDto,
  CreateRoundDto,
  UpdateApplicationDto,
  UpdateRoundDto,
} from "./applications.dto";

const { applications, interviewRounds, applicationEvents } = schema;

type Application = typeof schema.applications.$inferSelect;
type InterviewRound = typeof schema.interviewRounds.$inferSelect;
type ApplicationEvent = typeof schema.applicationEvents.$inferSelect;

// Everything the logged-in user's application tracker needs. Every query is
// scoped to userId; nested rounds/events verify parent ownership first, so one
// user can never read or mutate another's rows (single-user today, correct for
// multi-user for free). Modeled on account/me.service.ts.
@Injectable()
export class ApplicationsService {
  constructor(@Inject(DRIZZLE) private readonly db: DrizzleDB) {}

  async list(userId: string, status?: ApplicationStatus): Promise<ApplicationView[]> {
    const where = status
      ? and(eq(applications.userId, userId), eq(applications.status, status))
      : eq(applications.userId, userId);
    const rows = await this.db
      .select()
      .from(applications)
      .where(where)
      .orderBy(desc(applications.updatedAt));
    return rows.map(mapApplication);
  }

  async getDetail(userId: string, id: string): Promise<ApplicationDetail> {
    const [row] = await this.db
      .select()
      .from(applications)
      .where(and(eq(applications.id, id), eq(applications.userId, userId)));
    if (!row) throw new NotFoundException();

    const [rounds, events] = await Promise.all([
      this.db
        .select()
        .from(interviewRounds)
        .where(eq(interviewRounds.applicationId, id))
        .orderBy(asc(interviewRounds.seq)),
      this.db
        .select()
        .from(applicationEvents)
        .where(eq(applicationEvents.applicationId, id))
        .orderBy(asc(applicationEvents.occurredAt)),
    ]);

    return {
      ...mapApplication(row),
      rounds: rounds.map(mapRound),
      events: events.map(mapEvent),
    };
  }

  async create(userId: string, dto: CreateApplicationDto): Promise<ApplicationView> {
    const status = dto.status ?? "saved";
    const row = await this.db.transaction(async (tx) => {
      const [created] = await tx
        .insert(applications)
        .values({
          userId,
          origin: dto.origin,
          channel: dto.channel ?? "MANUAL",
          vacancyId: dto.vacancyId ?? null,
          companyName: dto.companyName,
          roleTitle: dto.roleTitle,
          jobUrl: dto.jobUrl ?? null,
          sourceCode: dto.sourceCode ?? null,
          status,
          ...(dto.appliedAt ? { appliedAt: new Date(dto.appliedAt) } : {}),
          nextAction: dto.nextAction ?? null,
          nextActionAt: toDate(dto.nextActionAt),
          reminderAt: toDate(dto.reminderAt),
          recruiterName: dto.recruiterName ?? null,
          recruiterContact: dto.recruiterContact ?? null,
          salaryExpectation: dto.salaryExpectation ?? null,
          salaryOffered: dto.salaryOffered ?? null,
          salaryCurrency: dto.salaryCurrency ?? null,
          rejectionReason: dto.rejectionReason ?? null,
          notes: dto.notes ?? null,
        })
        .returning();

      await tx.insert(applicationEvents).values({
        applicationId: created.id,
        type: "STATUS_CHANGE",
        payload: { from: null, to: status },
      });

      return created;
    });

    return mapApplication(row);
  }

  async update(userId: string, id: string, dto: UpdateApplicationDto): Promise<ApplicationView> {
    const set: Partial<typeof applications.$inferInsert> = { updatedAt: new Date() };
    if (dto.channel !== undefined) set.channel = dto.channel;
    if (dto.vacancyId !== undefined) set.vacancyId = dto.vacancyId;
    if (dto.companyName !== undefined) set.companyName = dto.companyName;
    if (dto.roleTitle !== undefined) set.roleTitle = dto.roleTitle;
    if (dto.jobUrl !== undefined) set.jobUrl = dto.jobUrl;
    if (dto.sourceCode !== undefined) set.sourceCode = dto.sourceCode;
    if (dto.appliedAt !== undefined) set.appliedAt = new Date(dto.appliedAt);
    if (dto.nextAction !== undefined) set.nextAction = dto.nextAction;
    if (dto.nextActionAt !== undefined) set.nextActionAt = toDate(dto.nextActionAt) ?? null;
    if (dto.reminderAt !== undefined) set.reminderAt = toDate(dto.reminderAt) ?? null;
    if (dto.recruiterName !== undefined) set.recruiterName = dto.recruiterName;
    if (dto.recruiterContact !== undefined) set.recruiterContact = dto.recruiterContact;
    if (dto.salaryExpectation !== undefined) set.salaryExpectation = dto.salaryExpectation;
    if (dto.salaryOffered !== undefined) set.salaryOffered = dto.salaryOffered;
    if (dto.salaryCurrency !== undefined) set.salaryCurrency = dto.salaryCurrency;
    if (dto.rejectionReason !== undefined) set.rejectionReason = dto.rejectionReason;
    if (dto.notes !== undefined) set.notes = dto.notes;

    const [row] = await this.db
      .update(applications)
      .set(set)
      .where(and(eq(applications.id, id), eq(applications.userId, userId)))
      .returning();
    if (!row) throw new NotFoundException();
    return mapApplication(row);
  }

  async remove(userId: string, id: string): Promise<boolean> {
    const deleted = await this.db
      .delete(applications)
      .where(and(eq(applications.id, id), eq(applications.userId, userId)))
      .returning({ id: applications.id });
    return deleted.length > 0;
  }

  // Change status AND record it on the append-only timeline in one shot — the
  // single path through which status ever moves, so history is never lost.
  async changeStatus(userId: string, id: string, dto: ChangeStatusDto): Promise<ApplicationView> {
    const row = await this.db.transaction(async (tx) => {
      const [current] = await tx
        .select({ status: applications.status })
        .from(applications)
        .where(and(eq(applications.id, id), eq(applications.userId, userId)));
      if (!current) throw new NotFoundException();

      const [updated] = await tx
        .update(applications)
        .set({ status: dto.status, updatedAt: new Date() })
        .where(and(eq(applications.id, id), eq(applications.userId, userId)))
        .returning();

      await tx.insert(applicationEvents).values({
        applicationId: id,
        type: "STATUS_CHANGE",
        payload: { from: current.status, to: dto.status, note: dto.note ?? null },
      });

      return updated;
    });

    return mapApplication(row);
  }

  async listRounds(userId: string, appId: string): Promise<InterviewRoundView[]> {
    await this.assertOwned(userId, appId);
    const rows = await this.db
      .select()
      .from(interviewRounds)
      .where(eq(interviewRounds.applicationId, appId))
      .orderBy(asc(interviewRounds.seq));
    return rows.map(mapRound);
  }

  async addRound(userId: string, appId: string, dto: CreateRoundDto): Promise<InterviewRoundView> {
    const row = await this.db.transaction(async (tx) => {
      await this.assertOwned(userId, appId, tx);
      const seq = dto.seq ?? (await this.nextSeq(appId, tx));
      const [created] = await tx
        .insert(interviewRounds)
        .values({
          applicationId: appId,
          seq,
          type: dto.type ?? "other",
          outcome: dto.outcome ?? "pending",
          scheduledAt: toDate(dto.scheduledAt),
          completedAt: toDate(dto.completedAt),
          interviewers: dto.interviewers ?? null,
          notes: dto.notes ?? null,
        })
        .returning();

      await tx.insert(applicationEvents).values({
        applicationId: appId,
        type: "STAGE",
        payload: { roundId: created.id, seq: created.seq, roundType: created.type },
      });

      return created;
    });

    return mapRound(row);
  }

  async updateRound(
    userId: string,
    appId: string,
    roundId: string,
    dto: UpdateRoundDto,
  ): Promise<InterviewRoundView> {
    await this.assertOwned(userId, appId);
    const set: Partial<typeof interviewRounds.$inferInsert> = { updatedAt: new Date() };
    if (dto.seq !== undefined) set.seq = dto.seq;
    if (dto.type !== undefined) set.type = dto.type;
    if (dto.outcome !== undefined) set.outcome = dto.outcome;
    if (dto.scheduledAt !== undefined) set.scheduledAt = toDate(dto.scheduledAt) ?? null;
    if (dto.completedAt !== undefined) set.completedAt = toDate(dto.completedAt) ?? null;
    if (dto.interviewers !== undefined) set.interviewers = dto.interviewers;
    if (dto.notes !== undefined) set.notes = dto.notes;

    const [row] = await this.db
      .update(interviewRounds)
      .set(set)
      .where(and(eq(interviewRounds.id, roundId), eq(interviewRounds.applicationId, appId)))
      .returning();
    if (!row) throw new NotFoundException();
    return mapRound(row);
  }

  async listEvents(userId: string, appId: string): Promise<ApplicationEventView[]> {
    await this.assertOwned(userId, appId);
    const rows = await this.db
      .select()
      .from(applicationEvents)
      .where(eq(applicationEvents.applicationId, appId))
      .orderBy(asc(applicationEvents.occurredAt));
    return rows.map(mapEvent);
  }

  async addEvent(
    userId: string,
    appId: string,
    dto: CreateEventDto,
  ): Promise<ApplicationEventView> {
    await this.assertOwned(userId, appId);
    const [row] = await this.db
      .insert(applicationEvents)
      .values({
        applicationId: appId,
        type: dto.type,
        payload: dto.payload ?? null,
        ...(dto.occurredAt ? { occurredAt: new Date(dto.occurredAt) } : {}),
      })
      .returning();
    return mapEvent(row);
  }

  private async assertOwned(
    userId: string,
    appId: string,
    db: Pick<DrizzleDB, "select"> = this.db,
  ): Promise<void> {
    const [row] = await db
      .select({ id: applications.id })
      .from(applications)
      .where(and(eq(applications.id, appId), eq(applications.userId, userId)));
    if (!row) throw new NotFoundException();
  }

  private async nextSeq(appId: string, db: Pick<DrizzleDB, "select"> = this.db): Promise<number> {
    const [row] = await db
      .select({ max: sql<number>`coalesce(max(${interviewRounds.seq}), 0)` })
      .from(interviewRounds)
      .where(eq(interviewRounds.applicationId, appId));
    return (row?.max ?? 0) + 1;
  }
}

function iso(d: Date | null): string | null {
  return d ? d.toISOString() : null;
}

function toDate(v?: string): Date | undefined {
  return v ? new Date(v) : undefined;
}

function mapApplication(r: Application): ApplicationView {
  return {
    id: r.id,
    origin: r.origin,
    channel: r.channel,
    vacancyId: r.vacancyId,
    companyName: r.companyName,
    roleTitle: r.roleTitle,
    jobUrl: r.jobUrl,
    sourceCode: r.sourceCode,
    status: r.status,
    appliedAt: r.appliedAt.toISOString(),
    nextAction: r.nextAction,
    nextActionAt: iso(r.nextActionAt),
    reminderAt: iso(r.reminderAt),
    recruiterName: r.recruiterName,
    recruiterContact: r.recruiterContact,
    salaryExpectation: r.salaryExpectation,
    salaryOffered: r.salaryOffered,
    salaryCurrency: r.salaryCurrency,
    rejectionReason: r.rejectionReason,
    notes: r.notes,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  };
}

function mapRound(r: InterviewRound): InterviewRoundView {
  return {
    id: r.id,
    applicationId: r.applicationId,
    seq: r.seq,
    type: r.type,
    outcome: r.outcome,
    scheduledAt: iso(r.scheduledAt),
    completedAt: iso(r.completedAt),
    interviewers: r.interviewers ?? null,
    notes: r.notes,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  };
}

function mapEvent(r: ApplicationEvent): ApplicationEventView {
  return {
    id: r.id,
    applicationId: r.applicationId,
    type: r.type,
    payload: r.payload ?? null,
    occurredAt: r.occurredAt.toISOString(),
  };
}
