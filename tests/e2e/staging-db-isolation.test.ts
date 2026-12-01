import {
  validateStagingDatabaseUrl,
  ALLOWED_STAGING_HOST,
  ALLOWED_STAGING_PORT,
  FORBIDDEN_PRODUCTION_PORT,
  getStagingPrismaClient,
  closeStagingPrismaClient,
} from './fixtures/staging-db';

async function runIsolationSuite() {
  console.log('==================================================================');
  console.log('STAGE B: FAIL-CLOSED DATABASE ISOLATION VERIFICATION SUITE');
  console.log('==================================================================\n');

  let passed = 0;
  let total = 0;

  function assert(description: string, condition: boolean, extraInfo?: string) {
    total++;
    if (condition) {
      passed++;
      console.log(`  [PASS] ${description}`);
    } else {
      console.error(`  [FAIL] ${description} ${extraInfo ? `(${extraInfo})` : ''}`);
    }
  }

  // 1. Negative Test: Production Port 53744 Rejection
  const prodUrl = `mysql://root:secret@${ALLOWED_STAGING_HOST}:${FORBIDDEN_PRODUCTION_PORT}/hotel_db`;
  const prodResult = validateStagingDatabaseUrl(prodUrl);
  assert(
    'Rejects Production Port 53744 with critical safety block',
    !prodResult.valid && prodResult.error!.includes('CRITICAL PRODUCTION SAFETY BLOCK'),
    prodResult.error
  );

  // 2. Negative Test: Missing / Empty URL Rejection
  const emptyResult = validateStagingDatabaseUrl('');
  assert(
    'Rejects empty URL string with fail-closed error',
    !emptyResult.valid && emptyResult.error!.includes('missing or empty'),
    emptyResult.error
  );

  const undefinedResult = validateStagingDatabaseUrl(undefined);
  assert(
    'Rejects undefined URL with fail-closed error',
    !undefinedResult.valid && undefinedResult.error!.includes('missing or empty'),
    undefinedResult.error
  );

  // 3. Negative Test: Malformed Connection String Rejection
  const malformedResult = validateStagingDatabaseUrl('not-a-valid-url:::1234');
  assert(
    'Rejects malformed URL string',
    !malformedResult.valid && malformedResult.error!.includes('Malformed database connection string'),
    malformedResult.error
  );

  // 4. Negative Test: Wrong Host Rejection
  const wrongHostUrl = `mysql://root:secret@unauthorized.proxy.rlwy.net:${ALLOWED_STAGING_PORT}/hotel_db`;
  const wrongHostResult = validateStagingDatabaseUrl(wrongHostUrl);
  assert(
    'Rejects unverified hostname even with valid staging port',
    !wrongHostResult.valid && wrongHostResult.error!.includes('does not match verified Railway Staging endpoint'),
    wrongHostResult.error
  );

  // 5. Negative Test: Localhost / Arbitrary Port Rejection
  const localhostUrl = 'mysql://root:secret@localhost:3306/hotel_db';
  const localhostResult = validateStagingDatabaseUrl(localhostUrl);
  assert(
    'Rejects localhost / default 3306 port',
    !localhostResult.valid && localhostResult.error!.includes('does not match verified Railway Staging endpoint'),
    localhostResult.error
  );

  // 6. Negative Test: Non-MySQL Protocol Rejection
  const postgresUrl = `postgres://root:secret@${ALLOWED_STAGING_HOST}:${ALLOWED_STAGING_PORT}/hotel_db`;
  const postgresResult = validateStagingDatabaseUrl(postgresUrl);
  assert(
    'Rejects non-mysql protocol (postgres:)',
    !postgresResult.valid && postgresResult.error!.includes('invalid protocol: postgres:'),
    postgresResult.error
  );

  // 7. Positive Test: Valid Staging Endpoint Acceptance
  const validStagingUrl = `mysql://root:staging_pass@${ALLOWED_STAGING_HOST}:${ALLOWED_STAGING_PORT}/hotel_db`;
  const validResult = validateStagingDatabaseUrl(validStagingUrl);
  assert(
    'Accepts exact verified Railway Staging endpoint (port 45488)',
    validResult.valid && validResult.sanitizedTarget!.includes(`${ALLOWED_STAGING_HOST}:${ALLOWED_STAGING_PORT}`),
    validResult.error
  );

  assert(
    'Sanitizes target string by masking password',
    validResult.valid && validResult.sanitizedTarget!.includes('root:***@') && !validResult.sanitizedTarget!.includes('staging_pass'),
    validResult.sanitizedTarget
  );

  // 8. Live Client Connection Test to Verified Staging Endpoint
  try {
    const prisma = getStagingPrismaClient();
    const roomCount = await prisma.rooms.count();
    assert(
      'Live Staging PrismaClient connects successfully to port 45488 and verifies 20 staging rooms',
      roomCount === 20,
      `Expected 20 rooms, received: ${roomCount}`
    );
  } catch (err: any) {
    assert('Live Staging PrismaClient connection', false, err.message);
  } finally {
    await closeStagingPrismaClient();
  }

  console.log(`\n==================================================================`);
  console.log(`ISOLATION SUITE RESULT: ${passed} / ${total} tests passed.`);
  console.log(`==================================================================\n`);

  if (passed !== total) {
    process.exit(1);
  }
}

runIsolationSuite().catch((err) => {
  console.error('Fatal isolation suite error:', err);
  process.exit(1);
});
