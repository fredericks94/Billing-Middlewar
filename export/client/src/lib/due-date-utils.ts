import { differenceInDays, parseISO, isValid } from "date-fns";

export type DueDateStatus = "overdue" | "due-soon" | "normal" | "unknown";

export interface DueDateInfo {
  status: DueDateStatus;
  daysUntilDue: number | null;
  label: string;
}

const DUE_SOON_DAYS = 7;

export function getDueDateInfo(dueDate: string | null | undefined): DueDateInfo {
  if (!dueDate) {
    return { status: "unknown", daysUntilDue: null, label: "" };
  }

  try {
    const parsedDate = parseISO(dueDate);
    if (!isValid(parsedDate)) {
      return { status: "unknown", daysUntilDue: null, label: "" };
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const dueDateNormalized = new Date(parsedDate);
    dueDateNormalized.setHours(0, 0, 0, 0);
    
    const daysUntilDue = differenceInDays(dueDateNormalized, today);

    if (daysUntilDue < 0) {
      const overdueDays = Math.abs(daysUntilDue);
      return {
        status: "overdue",
        daysUntilDue,
        label: overdueDays === 1 ? "Overdue by 1 day" : `Overdue by ${overdueDays} days`,
      };
    } else if (daysUntilDue === 0) {
      return {
        status: "due-soon",
        daysUntilDue: 0,
        label: "Due today",
      };
    } else if (daysUntilDue <= DUE_SOON_DAYS) {
      return {
        status: "due-soon",
        daysUntilDue,
        label: daysUntilDue === 1 ? "Due in 1 day" : `Due in ${daysUntilDue} days`,
      };
    } else {
      return {
        status: "normal",
        daysUntilDue,
        label: `Due in ${daysUntilDue} days`,
      };
    }
  } catch {
    return { status: "unknown", daysUntilDue: null, label: "" };
  }
}

export function isDueSoon(dueDate: string | null | undefined): boolean {
  const info = getDueDateInfo(dueDate);
  return info.status === "due-soon";
}

export function isOverdue(dueDate: string | null | undefined): boolean {
  const info = getDueDateInfo(dueDate);
  return info.status === "overdue";
}
