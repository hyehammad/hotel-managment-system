import { E2ERunTracker, executeSafeCleanup } from './fixtures/safe-cleanup';
import { getStagingPrismaClient, closeStagingPrismaClient } from './fixtures/staging-db';

async function runCleanupAudit() {
  console.log('==================================================================');
  console.log('STAGE C: SAFE CLEANUP GUARDRAILS & LIFECYCLE AUDIT');
  console.log('==================================================================\n');

  const prisma = getStagingPrismaClient();

  let passed = 0;
  let total = 0;

  function assert(description: string, condition: boolean, extra?: string) {
    total++;
    if (condition) {
      passed++;
      console.log(`  [PASS] ${description}`);
    } else {
      console.error(`  [FAIL] ${description} ${extra ? `(${extra})` : ''}`);
    }
  }

  // Test 1: Tracker Isolation & Empty Set Safety
  const tracker = new E2ERunTracker('E2E-AUDIT-SAFE-001');
  assert('Tracker initializes with unique runId', tracker.runId === 'E2E-AUDIT-SAFE-001');

  // Test 2: Dry Run Execution on Empty Tracker
  const drySummary = await executeSafeCleanup(prisma, tracker, { dryRun: true });
  assert('Dry-run cleanup succeeds without deleting records', drySummary.success && drySummary.recordsDeleted.reservations === 0);

  // Test 3: Dependency Guardrail Blocks Room Restoration When Active Reservations/Dependencies Exist (Room 103)
  const room103 = await prisma.rooms.findUnique({ where: { room_number: '103' } });
  if (room103) {
    tracker.recordRoomBaseline({
      room_id: room103.room_id,
      room_number: room103.room_number,
      status: 'occupied',
      notes: room103.notes,
    });

    const guardrailSummary = await executeSafeCleanup(prisma, tracker, { dryRun: true });
    const skipped = guardrailSummary.roomsSkippedDueToDependencies.find(s => s.roomNumber === '103');
    assert(
      'Cleanup guardrail strictly blocks room restoration when active reservations are detected',
      !!skipped && skipped.reason.includes('active/confirmed booking reservation'),
      skipped?.reason
    );
  }

  // Test 4: Safe Restoration Permitted on Clean Designated Test Room (Room 105 has 0 dependencies)
  const room105 = await prisma.rooms.findUnique({ where: { room_number: '105' } });
  if (room105) {
    const tracker105 = new E2ERunTracker('E2E-AUDIT-CLEAN-105');
    tracker105.recordRoomBaseline({
      room_id: room105.room_id,
      room_number: room105.room_number,
      status: room105.status,
      notes: room105.notes,
    });

    const summary105 = await executeSafeCleanup(prisma, tracker105, { dryRun: true });
    const restored = summary105.roomsRestored.includes('105');
    const notSkipped = !summary105.roomsSkippedDueToDependencies.some(s => s.roomNumber === '105');
    assert(
      'Cleanup guardrail allows clean designated test room (105) restoration when zero dependencies exist',
      restored && notSkipped,
      `Restored: ${restored}, Skipped: ${JSON.stringify(summary105.roomsSkippedDueToDependencies)}`
    );
  }

  // Test 5: Verify pre-existing staging data remains untouched
  const currentRoomCount = await prisma.rooms.count();
  assert('Pre-existing staging inventory count preserved intact (20 rooms)', currentRoomCount === 20);

  await closeStagingPrismaClient();

  console.log(`\n==================================================================`);
  console.log(`CLEANUP AUDIT RESULT: ${passed} / ${total} tests passed.`);
  console.log(`==================================================================\n`);

  if (passed !== total) process.exit(1);
}

runCleanupAudit().catch(err => {
  console.error('Fatal cleanup audit error:', err);
  process.exit(1);
});
