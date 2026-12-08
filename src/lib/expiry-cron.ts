import { prisma } from "@/lib/prisma";
import { logActivity } from "@/lib/events";
import { getPktDateString } from "@/lib/reservation-rules";

export async function expireOverdueReservations(now: Date = new Date()) {
  const todayPktStr = getPktDateString(now);
  const todayStartUtc = new Date(`${todayPktStr}T00:00:00.000Z`);

  // Find all pending or confirmed reservations whose entire booked period has passed
  // (check_out_date < today) and which have no active/completed stay
  const overdueReservations = await prisma.reservations.findMany({
    where: {
      status: { in: ["pending", "confirmed"] },
      check_out_date: {
        lt: todayStartUtc,
      },
      reservation_rooms: {
        every: {
          stays: {
            is: null,
          },
        },
      },
    },
    include: {
      reservation_rooms: true,
      guests: true,
    },
  });

  if (overdueReservations.length === 0) {
    return { expiredCount: 0, cancelledCount: 0, expiredIds: [], roomIdsReleased: [] };
  }

  const expiredIds = overdueReservations.map((r) => r.reservation_id);
  const roomIdsToRelease: number[] = [];

  for (const r of overdueReservations) {
    for (const rr of r.reservation_rooms) {
      roomIdsToRelease.push(rr.room_id);
    }
  }

  // Mark reservations as no_show (Expired / No-Show); payment remains recorded & retained
  await prisma.reservations.updateMany({
    where: {
      reservation_id: { in: expiredIds },
      status: { in: ["pending", "confirmed"] },
    },
    data: {
      status: "no_show",
      cancel_reason:
        "Automatically expired (No-Show): entire booked reservation period passed without check-in. Payment retained per hotel policy.",
    },
  });

  // Release any rooms that were marked occupied without a stay (preserving cleaning/maintenance)
  if (roomIdsToRelease.length > 0) {
    await prisma.rooms.updateMany({
      where: {
        room_id: { in: roomIdsToRelease },
        status: "occupied",
      },
      data: {
        status: "available",
      },
    });
  }

  for (const r of overdueReservations) {
    logActivity(
      "System Cron",
      "System",
      "Reservation Expired (No-Show)",
      `RES-${String(r.reservation_id).padStart(4, "0")} (${r.guests.first_name} ${r.guests.last_name}) expired to 'no_show' after check-out date ${r.check_out_date.toISOString().slice(0, 10)} passed without check-in. Payment retained.`
    );
  }

  return {
    expiredCount: expiredIds.length,
    cancelledCount: expiredIds.length,
    expiredIds,
    cancelledIds: expiredIds,
    roomIdsReleased: roomIdsToRelease,
  };
}
