"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  markNotificationRead,
  markAllStaffNotificationsRead,
} from "@/app/actions/staff";
import type { NotificationItem } from "@/lib/events";

export default function NotificationBell({
  notifications: initialNotifications,
  role,
}: {
  notifications: NotificationItem[];
  role: string;
}) {
  const [notifications, setNotifications] = useState(initialNotifications);
  const [isOpen, setIsOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  const unreadCount = notifications.filter((n) => !n.read).length;

  const handleNotificationClick = (item: NotificationItem) => {
    startTransition(async () => {
      await markNotificationRead(item.id);
      setNotifications((prev) =>
        prev.map((n) => (n.id === item.id ? { ...n, read: true } : n))
      );
    });

    setIsOpen(false);
    if (item.link) {
      router.push(item.link);
    }
  };

  const handleMarkAllRead = () => {
    startTransition(async () => {
      await markAllStaffNotificationsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    });
  };

  const getTag = (type: NotificationItem["type"]) => {
    switch (type) {
      case "checkout":
      case "cleaning":
        return "HK";
      case "maintenance":
      case "serious_issue":
        return "MT";
      case "online_booking":
      case "checkin":
        return "FD";
      default:
        return "OP";
    }
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-label="Live Department Notifications"
        aria-expanded={isOpen}
        className="relative px-3 py-1.5 rounded-[4px] bg-[#EFEAE0] border border-[#D6CEC0] hover:bg-[#E6DFD1] text-[#1E1D1B] text-xs uppercase tracking-[0.1em] font-medium transition-colors cursor-pointer flex items-center gap-2"
      >
        <span>Alerts</span>
        {unreadCount > 0 && (
          <span className="min-w-[18px] h-[18px] px-1 rounded-[2px] bg-[#8C3B2B] text-[#F7F4EE] text-[10px] font-medium flex items-center justify-center ah-tabular">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={() => setIsOpen(false)}
          />
          <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-[4px] bg-[#F7F4EE] border border-[#D6CEC0] z-50 overflow-hidden">
            <div className="px-4 py-3 border-b border-[#D6CEC0] bg-[#EFEAE0] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium uppercase tracking-[0.12em] text-[#1E1D1B]">
                  Notifications
                </span>
                <span className="px-2 py-0.5 rounded-[2px] text-[10px] uppercase tracking-[0.08em] bg-[#14213D]/10 text-[#14213D] border border-[#14213D]/20">
                  {role}
                </span>
              </div>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAllRead}
                  disabled={isPending}
                  className="text-[11px] text-[#745A36] hover:text-[#1E1D1B] underline underline-offset-2 cursor-pointer"
                >
                  Mark all read
                </button>
              )}
            </div>

            <div className="max-h-80 overflow-y-auto divide-y divide-[#D6CEC0]">
              {notifications.length === 0 ? (
                <div className="py-8 text-center text-xs text-[#5C574F]">
                  No notifications for {role}.
                </div>
              ) : (
                notifications.slice(0, 15).map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => handleNotificationClick(n)}
                    className={`w-full text-left p-3.5 hover:bg-[#EFEAE0] transition-colors cursor-pointer flex items-start gap-3 ${
                      !n.read ? "bg-[#EFEAE0]/60" : ""
                    }`}
                  >
                    <span className="mt-0.5 px-1.5 py-0.5 rounded-[2px] bg-[#14213D] text-[#F7F4EE] text-[10px] font-medium shrink-0 ah-tabular">
                      {getTag(n.type)}
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-medium text-[#1E1D1B] truncate">
                          {n.title}
                        </span>
                        {!n.read && (
                          <span className="w-2 h-2 rounded-[2px] bg-[#9A7B4F] shrink-0" />
                        )}
                      </div>
                      <p className="text-[11px] text-[#5C574F] mt-0.5 line-clamp-2">
                        {n.message}
                      </p>
                      <div className="mt-1 flex items-center justify-between text-[10px] text-[#5C574F] ah-tabular">
                        <span>
                          {new Date(n.timestamp).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                        {n.roomNumber && (
                          <span className="text-[#745A36] font-medium">
                            Room {n.roomNumber}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
