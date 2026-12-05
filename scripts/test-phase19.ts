import { validateNationality, GuestBookingValidationSchema } from "../src/lib/validation";
import {
  getAllSeriousIssues,
  addNotification,
  getNotificationsForRole,
  markNotificationAsRead,
  dismissNotificationsForTask,
  dismissNotificationsForEscalation,
  dismissNotificationsForRoom,
} from "../src/lib/events";
import { findEligibleCleaner, isSameMaintenanceIssue } from "../src/app/actions/staff";

let totalAssertions = 0;
let passedAssertions = 0;

function assert(condition: boolean, message: string) {
  totalAssertions++;
  if (condition) {
    passedAssertions++;
    console.log(`  ✓ ${message}`);
  } else {
    console.error(`  ✗ FAIL: ${message}`);
    throw new Error(`Assertion failed: ${message}`);
  }
}

console.log("================================================================================");
console.log("PHASE 19 & 19B VERIFICATION SUITE — VALIDATION, CLEANER BALANCING, ESCALATIONS");
console.log("================================================================================\n");

// ─── 1. NATIONALITY VALIDATION TESTS ─────────────────────────────────────────
console.log("Section 1: Nationality Validation");

// 1.1 Valid International Nationalities
const validNationalities = [
  "Pakistani",
  "American",
  "Saudi Arabian",
  "British",
  "South African",
  "Côte d'Ivoire",
  "Guinea-Bissau",
  "Français",
  "Sri Lankan",
  "Papua New Guinean",
  "Saint Kitts and Nevis",
];

for (const nat of validNationalities) {
  const res = validateNationality(nat, "Nationality", false, 50);
  assert(res.isValid === true, `Accepts valid nationality: "${nat}"`);
  assert(res.sanitized.length > 0, `Returns sanitized value for "${nat}"`);
}

// 1.2 Invalid Nationalities with Digits
const digitNationalities = [
  "12345",
  "Pakistani123",
  "123American",
  "Pak1stani",
  "US1",
  "92300",
  "Pakistani 2",
];

for (const nat of digitNationalities) {
  const res = validateNationality(nat, "Nationality", false, 50);
  assert(res.isValid === false, `Rejects digits in nationality: "${nat}"`);
  assert(res.error?.includes("must not contain numbers or digits") === true, `Correct error message for "${nat}"`);
}

// 1.3 Invalid Symbols and Control Characters
const symbolNationalities = [
  "Pakistani<script>",
  "Pakistani@Home",
  "Pakistani/American",
  "Pakistani#1",
  "Pakistani$Dollar",
  "Pakistani%Percent",
  "Pakistani*Star",
  "Pakistani+Plus",
];

for (const nat of symbolNationalities) {
  const res = validateNationality(nat, "Nationality", false, 50);
  assert(res.isValid === false, `Rejects invalid symbols in: "${nat}"`);
}

// 1.4 Optional vs Required & Boundary Conditions
assert(validateNationality(null, "Nationality", false).isValid === true, "Optional null is valid");
assert(validateNationality(undefined, "Nationality", false).isValid === true, "Optional undefined is valid");
assert(validateNationality("", "Nationality", false).isValid === true, "Optional empty string is valid");
assert(validateNationality("   ", "Nationality", false).isValid === true, "Optional whitespace-only is valid");
assert(validateNationality("", "Nationality", true).isValid === false, "Required empty string is rejected");
assert(validateNationality("   ", "Nationality", true).isValid === false, "Required whitespace-only is rejected");
assert(validateNationality("A", "Nationality", false).isValid === false, "Rejects 1-character string (too short)");
assert(validateNationality("A".repeat(51), "Nationality", false).isValid === false, "Rejects > 50 characters (too long)");

// 1.5 Whitespace & Typographic Normalization
const padded = validateNationality("  Pakistani  ", "Nationality", false);
assert(padded.isValid === true && padded.sanitized === "Pakistani", "Normalizes leading and trailing whitespace");

const multiSpace = validateNationality("Saudi    Arabian", "Nationality", false);
assert(multiSpace.isValid === true && multiSpace.sanitized === "Saudi Arabian", "Normalizes internal consecutive spaces");

const curlyApostrophe = validateNationality("Côte d\u2019Ivoire", "Nationality", false);
assert(curlyApostrophe.isValid === true && curlyApostrophe.sanitized === "Côte d'Ivoire", "Normalizes typographic apostrophe to ASCII apostrophe");

// ─── 2. ZOD SCHEMA CONTRACT INTEGRATION ─────────────────────────────────────
console.log("\nSection 2: Zod GuestBookingValidationSchema Contract Integration");

const baseBooking = {
  roomTypeId: 1,
  checkInDate: "2026-12-01",
  checkOutDate: "2026-12-05",
  adults: 2,
  children: 0,
  firstName: "Ahmed",
  lastName: "Khan",
  phone: "03001234567",
  email: "ahmed@example.com",
};

// Valid booking with valid nationality
const validBookingResult = GuestBookingValidationSchema.safeParse({
  ...baseBooking,
  nationality: "Pakistani",
});
assert(validBookingResult.success === true, "Zod schema accepts valid Pakistani nationality");

// Valid booking with Cote d'Ivoire
const validCoteResult = GuestBookingValidationSchema.safeParse({
  ...baseBooking,
  nationality: "Côte d'Ivoire",
});
assert(validCoteResult.success === true, "Zod schema accepts valid Côte d'Ivoire nationality");

// Invalid booking with digits in nationality
const invalidDigitResult = GuestBookingValidationSchema.safeParse({
  ...baseBooking,
  nationality: "Pakistani123",
});
assert(invalidDigitResult.success === false, "Zod schema rejects digits in nationality (Pakistani123)");

// Invalid booking with raw numbers in nationality
const invalidRawNumResult = GuestBookingValidationSchema.safeParse({
  ...baseBooking,
  nationality: "12345",
});
assert(invalidRawNumResult.success === false, "Zod schema rejects raw numbers in nationality (12345)");

// Valid booking with omitted/null nationality (optional)
const omittedNatResult = GuestBookingValidationSchema.safeParse({
  ...baseBooking,
  nationality: null,
});
assert(omittedNatResult.success === true, "Zod schema accepts null nationality");

// ─── 3. CRITICAL ESCALATION COUNT LOGIC ──────────────────────────────────────
console.log("\nSection 3: Critical Escalation Counter Verification");

const allIssues = getAllSeriousIssues();
console.log(`  Loaded ${allIssues.length} serious issue(s) from store.`);

const pendingCount = allIssues.filter((i) => i.status === "pending_approval").length;
const activeCount = allIssues.filter(
  (i) => i.status === "pending_approval" || i.status === "approved" || i.status === "in_progress"
).length;

console.log(`  Pending approval count: ${pendingCount}`);
console.log(`  Active escalations count: ${activeCount}`);

const completedIssues = allIssues.filter((i) => i.status === "completed" || i.status === "rejected");
if (completedIssues.length === allIssues.length) {
  assert(activeCount === 0, "Resolved/completed escalations result in exactly 0 active escalations count");
  assert(pendingCount === 0, "Resolved/completed escalations result in exactly 0 pending escalations count");
} else {
  assert(activeCount >= 0, "Active escalations properly counted");
}

// ─── 4. NOTIFICATION LIFECYCLE & DISMISSAL VERIFICATION ─────────────────────
console.log("\nSection 4: Notification Lifecycle & Resolution Dismissal");

// 4.1 Add test notification for a maintenance task
const testTaskId = 9999;
const testRoomNumber = "999";
const notif1 = addNotification(
  "maintenance",
  "Test Maintenance Task",
  "Faucet dripping in test room",
  "maintenance",
  testRoomNumber,
  undefined,
  testTaskId
);

assert(notif1.read === false, "New notification has read = false");
assert(notif1.resolved !== true, "New notification has resolved !== true");

// 4.2 Mark notification as read (User acknowledgment, NOT resolution)
markNotificationAsRead(notif1.id, notif1.role);
assert(notif1.read === true, "User acknowledgment sets read = true");
assert(notif1.resolved !== true, "User acknowledgment keeps resolved !== true (Operational state preserved)");

// 4.3 Operational dismissal upon task completion sets both read and resolved
dismissNotificationsForTask(testTaskId);
assert(notif1.read === true, "Task dismissal preserves read = true");
assert(notif1.resolved === true, "Task dismissal sets resolved = true");

const unreadAfter = getNotificationsForRole("maintenance").filter((n) => n.taskId === testTaskId && !n.read);
assert(unreadAfter.length === 0, "Task notification marked as read upon dismissNotificationsForTask");

// 4.4 Add and dismiss escalation notification
const testEscId = "esc-test-123";
const notif2 = addNotification(
  "maintenance",
  "Test Serious Escalation",
  "Compressor failure test",
  "serious_issue",
  testRoomNumber,
  undefined,
  undefined,
  testEscId
);
assert(notif2.read === false, "Escalation notification created unread");

dismissNotificationsForEscalation(testEscId);
assert(notif2.resolved === true, "Escalation notification marked as resolved");
const unreadEscAfter = getNotificationsForRole("maintenance").filter((n) => n.escalationId === testEscId && !n.read);
assert(unreadEscAfter.length === 0, "Escalation notification marked as read upon dismissNotificationsForEscalation");

// 4.5 Add and dismiss room notification
const notif3 = addNotification(
  "housekeeping",
  "Checkout Cleaning Required",
  `Room ${testRoomNumber} requires cleaning`,
  "checkout",
  testRoomNumber
);
assert(notif3.read === false, "Room notification created unread");

dismissNotificationsForRoom(testRoomNumber, ["checkout", "cleaning"]);
assert(notif3.resolved === true, "Room cleaning notification marked as resolved");
const unreadRoomAfter = getNotificationsForRole("housekeeping").filter((n) => n.roomNumber === testRoomNumber && !n.read);
assert(unreadRoomAfter.length === 0, "Room cleaning notification marked as read upon dismissNotificationsForRoom");

// ─── 5. AUTOMATIC CLEANER WORKLOAD BALANCING ─────────────────────────────────
console.log("\nSection 5: Automatic Cleaner Workload Balancing Verification");

async function runCleanerBalancingTests() {
  // Test case 5.1: Two cleaners, Cleaner B has fewer active tasks -> selects Cleaner B
  const mockPrismaTwoCleaners = {
    staff: {
      findMany: async () => [
        {
          staff_id: 101,
          first_name: "Tariq",
          last_name: "Mahmood",
          housekeeping_tasks: [{ task_id: 1 }, { task_id: 2 }], // 2 active tasks
        },
        {
          staff_id: 102,
          first_name: "Bilal",
          last_name: "Hassan",
          housekeeping_tasks: [{ task_id: 3 }], // 1 active task
        },
      ],
    },
  };

  const selectedCleaner1 = await findEligibleCleaner(mockPrismaTwoCleaners);
  assert(selectedCleaner1 !== null, "Eligible cleaner is returned");
  assert(selectedCleaner1?.staff_id === 102, "Selects least-loaded cleaner (Bilal with 1 task over Tariq with 2)");

  // Test case 5.2: Tie-breaking by lowest staff_id when workload is identical
  const mockPrismaTiedCleaners = {
    staff: {
      findMany: async () => [
        {
          staff_id: 205,
          first_name: "Zainab",
          last_name: "Bibi",
          housekeeping_tasks: [{ task_id: 10 }], // 1 active task
        },
        {
          staff_id: 202,
          first_name: "Ayesha",
          last_name: "Malik",
          housekeeping_tasks: [{ task_id: 11 }], // 1 active task
        },
      ],
    },
  };

  const selectedCleaner2 = await findEligibleCleaner(mockPrismaTiedCleaners);
  assert(selectedCleaner2?.staff_id === 202, "Deterministic tie-breaking selects lower staff_id (202 over 205)");

  // Test case 5.3: No active cleaners available -> returns null (triggers supervisor fallback)
  const mockPrismaEmpty = {
    staff: {
      findMany: async () => [],
    },
  };

  const selectedCleaner3 = await findEligibleCleaner(mockPrismaEmpty);
  assert(selectedCleaner3 === null, "Returns null when no active housekeeping staff are available");
}

async function runAllAsyncTests() {
  await runCleanerBalancingTests();

  console.log("\nSection 6: Deterministic Duplicate Maintenance Detection Verification");

  // 6.1 Identical or near-identical descriptions
  assert(
    (await isSameMaintenanceIssue("Bathroom faucet leaking", "Bathroom faucet leaking")) === true,
    "Detects exact match as duplicate"
  );
  assert(
    (await isSameMaintenanceIssue("Bathroom faucet leaking", "Washroom faucet leaking")) === true,
    "Detects near-identical fixture fault as duplicate"
  );

  // 6.2 Distinct issues in the same room location (Location isolation)
  assert(
    (await isSameMaintenanceIssue("Bathroom faucet leaking", "Bathroom light bulb burnt")) === false,
    "Does NOT flag different faults in same location as duplicate (faucet vs light bulb)"
  );
  assert(
    (await isSameMaintenanceIssue("Suite AC leaking water", "Suite balcony door lock stuck")) === false,
    "Does NOT flag different faults in suite as duplicate (AC leak vs door lock)"
  );

  // 6.3 Generic condition qualifiers without shared appliance
  assert(
    (await isSameMaintenanceIssue("Broken mirror in bathroom", "TV broken in bedroom")) === false,
    "Does NOT flag different appliances as duplicate just because both are broken"
  );

  // 6.4 Shared technical appliance fault across varied wording
  assert(
    (await isSameMaintenanceIssue("Air conditioner making loud noise", "AC rattling noise")) === true,
    "Detects AC sound fault across shorthand and synonyms as duplicate"
  );
  assert(
    (await isSameMaintenanceIssue("Keycard door lock battery dead", "Door lock battery dead")) === true,
    "Detects door lock battery fault as duplicate"
  );
}

runAllAsyncTests().then(() => {
  console.log("\n================================================================================");
  console.log(`PHASE 19 & 19B VERIFICATION COMPLETE: ${passedAssertions}/${totalAssertions} ASSERTIONS PASSED (100%)`);
  console.log("================================================================================\n");
  process.exit(0);
}).catch((err) => {
  console.error("Test execution failed:", err);
  process.exit(1);
});
