import { bookingRepository, prisma } from "@ahoy/database";
import { isSampleListing, readCaptainStory, summarizeRatings, summarizeReplies, type CaptainStats, type CaptainStory, type ReplyRow } from "@ahoy/shared";

const DAY_MS = 86_400_000;
/** How far back answers count, and how many conversations are looked at. */
const REPLY_WINDOW_DAYS = 180;
const REPLY_ROWS = 100;

/** What the captain wrote for guests. The listing never fails because of it. */
export async function getCaptainStory(captainId: string): Promise<CaptainStory> {
  try {
    const row = await prisma.profile.findUnique({ where: { id: captainId }, select: { publicProfile: true } });
    return readCaptainStory(row?.publicProfile);
  } catch (err) {
    console.error("captain story:", err);
    return readCaptainStory(null);
  }
}

/** Boats, reviews and answer times of one captain; null when they cannot be read. */
export async function getCaptainStats(captainId: string): Promise<CaptainStats | null> {
  try {
    const now = new Date();
    const since = new Date(now.getTime() - REPLY_WINDOW_DAYS * DAY_MS);
    const [boats, rows] = await Promise.all([
      prisma.boat.findMany({ where: { ownerId: captainId }, select: { id: true, status: true, structuredRules: true } }),
      prisma.$queryRaw<ReplyRow[]>`
        select min(m."createdAt") filter (where m."senderType" = 'GUEST') as "guestAt",
               min(m."createdAt") filter (where m."senderType" = 'CAPTAIN') as "captainAt",
               b.status::text as "bookingStatus"
        from guest_conversations c
        join guest_messages m on m."conversationId" = c.id
        left join bookings b on b.id = c."bookingId"
        where c."captainId" = ${captainId}::uuid and c."createdAt" >= ${since}
        group by c.id, c."createdAt", b.status
        order by c."createdAt" desc
        limit ${REPLY_ROWS}`,
    ]);
    const real = boats.filter((b) => !isSampleListing(b.structuredRules));
    const reviews = real.length > 0 ? await bookingRepository.listPublicReviews(real.map((b) => b.id), now) : [];
    const { rating, reviewCount } = summarizeRatings(reviews.map((r) => r.rating));
    return { boats: real.filter((b) => b.status === "ACTIVE").length, rating, reviewCount, replies: summarizeReplies(rows, now) };
  } catch (err) {
    console.error("captain stats:", err);
    return null;
  }
}
