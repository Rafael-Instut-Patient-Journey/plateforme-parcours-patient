/** A message as the thread shows it (dates serialised for the polling API). */
export type ThreadMessage = {
  id: string;
  body: string;
  createdAt: string;
  authorName: string;
  fromPatient: boolean;
  mine: boolean;
};

/**
 * Unread messages of each thread for a reader: messages written by someone
 * else after the reader's last visit of the thread (all of them if never read).
 */
export function unreadCounts(
  messages: readonly { patientId: string; authorId: string; createdAt: Date }[],
  lastReads: ReadonlyMap<string, Date>,
  readerId: string,
): Map<string, number> {
  const counts = new Map<string, number>();
  for (const message of messages) {
    if (message.authorId === readerId) continue;
    const lastRead = lastReads.get(message.patientId);
    if (lastRead && message.createdAt <= lastRead) continue;
    counts.set(message.patientId, (counts.get(message.patientId) ?? 0) + 1);
  }
  return counts;
}
