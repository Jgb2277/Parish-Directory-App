import test from 'node:test';
import assert from 'node:assert/strict';

/**
 * Pure authorization evaluation matching hooks/useIsAdmin.ts and app/_layout.tsx
 */
function evaluateAdminStatus(userDocExists, userData, error = null) {
  if (error) {
    return { isAdmin: false, error: true };
  }
  if (!userDocExists || !userData) {
    return { isAdmin: false };
  }
  const hasAdminRole = userData.role === 'admin';
  const isApproved = userData.status === 'approved';
  return { isAdmin: Boolean(hasAdminRole && isApproved) };
}

/**
 * Route authorization evaluator matching app/_layout.tsx
 */
function evaluateRouteAccess({
  user,
  userDocExists,
  userData,
  currentSegment,
  error = null,
  emailVerified = true,
}) {
  const inLogin = currentSegment === 'login';
  const inRegister = currentSegment === 'register';
  const inForgotPassword = currentSegment === 'forgotpassword';
  const inPending = currentSegment === 'pending';
  const inVerifyEmail = currentSegment === 'verifyemail';
  const isAdminRoute = currentSegment === 'admin' || currentSegment === 'adminscreens';

  if (!user) {
    if (!inLogin && !inRegister && !inForgotPassword) return { allowed: false, redirect: '/login' };
    return { allowed: true };
  }

  if (error) {
    if (isAdminRoute) return { allowed: false, redirect: '/(tabs)' };
    return { allowed: true };
  }

  if (!userDocExists || !userData) {
    if (!inLogin && !inRegister && !inForgotPassword && !inVerifyEmail) {
      return { allowed: false, redirect: '/login' };
    }
    return { allowed: true };
  }

  const isAdminRole = userData.role === 'admin';
  const isAdmin = isAdminRole && userData.status === 'approved';
  const status = userData.status;

  if (status === 'pending') {
    const needsEmailVerification = !isAdminRole && !emailVerified;
    if (needsEmailVerification) {
      if (!inVerifyEmail) return { allowed: false, redirect: '/verifyemail' };
      return { allowed: true };
    }
    if (!inPending) return { allowed: false, redirect: '/pending' };
    return { allowed: true };
  }

  if (status === 'rejected') {
    if (inRegister || inLogin || inForgotPassword) return { allowed: true };
    return { allowed: false, redirect: '/login' };
  }

  if (status === 'approved') {
    if (isAdminRoute && !isAdmin) {
      return { allowed: false, redirect: '/(tabs)' };
    }
    if (inLogin || inRegister || inPending || inVerifyEmail || inForgotPassword) {
      return { allowed: false, redirect: '/(tabs)' };
    }
    return { allowed: true };
  }

  if (!inLogin && !inRegister && !inForgotPassword) {
    return { allowed: false, redirect: '/login' };
  }
  return { allowed: true };
}

/**
 * Pure user-document update evaluator matching firestore.rules `users/{userId}` `allow update`
 */
function canOwnerUpdateUserDoc(actorUid, targetUid, resourceData, requestData, tokenEmailVerified = false) {
  if (!actorUid || actorUid !== targetUid) return false;

  const sameFamily = (requestData.familyId ?? null) === (resourceData.familyId ?? null);
  const sameChurch = (requestData.churchId ?? null) === (resourceData.churchId ?? null);
  const sameCreatedAt = (requestData.createdAt ?? null) === (resourceData.createdAt ?? null);
  if (!sameFamily || !sameChurch || !sameCreatedAt) return false;

  const normalProfileUpdate =
    requestData.role === resourceData.role &&
    requestData.status === resourceData.status &&
    ((requestData.emailVerified ?? null) === (resourceData.emailVerified ?? null) ||
      (requestData.emailVerified === true && tokenEmailVerified === true));

  const rejectedReapply =
    resourceData.status === 'rejected' &&
    requestData.status === 'pending' &&
    requestData.role === 'user' &&
    !('familyId' in requestData) &&
    ((requestData.emailVerified ?? false) === false || tokenEmailVerified === true);

  return normalProfileUpdate || rejectedReapply;
}

test('Security Case 1: A user with no Firestore profile is never an admin', () => {
  const adminResult = evaluateAdminStatus(false, null);
  assert.equal(adminResult.isAdmin, false, 'Missing Firestore profile must result in isAdmin === false');

  const routeResult = evaluateRouteAccess({
    user: { uid: 'unlinked-user-123' },
    userDocExists: false,
    userData: null,
    currentSegment: 'admin',
  });
  assert.equal(routeResult.allowed, false);
  assert.equal(routeResult.redirect, '/login');
});

test('Security Case 2: A normal approved user cannot access admin routes', () => {
  const adminResult = evaluateAdminStatus(true, { role: 'user', status: 'approved' });
  assert.equal(adminResult.isAdmin, false, 'Parishioner with role "user" must not be admin');

  const adminRoute = evaluateRouteAccess({
    user: { uid: 'parishioner-1' },
    userDocExists: true,
    userData: { role: 'user', status: 'approved' },
    currentSegment: 'admin',
  });
  assert.equal(adminRoute.allowed, false);
  assert.equal(adminRoute.redirect, '/(tabs)');

  const adminSubScreen = evaluateRouteAccess({
    user: { uid: 'parishioner-1' },
    userDocExists: true,
    userData: { role: 'user', status: 'approved' },
    currentSegment: 'adminscreens',
  });
  assert.equal(adminSubScreen.allowed, false);
  assert.equal(adminSubScreen.redirect, '/(tabs)');

  const regularRoute = evaluateRouteAccess({
    user: { uid: 'parishioner-1' },
    userDocExists: true,
    userData: { role: 'user', status: 'approved' },
    currentSegment: '(tabs)',
  });
  assert.equal(regularRoute.allowed, true);
});

test('Security Case 3: A pending user cannot access protected features', () => {
  const adminResult = evaluateAdminStatus(true, { role: 'user', status: 'pending' });
  assert.equal(adminResult.isAdmin, false);

  const homeAccess = evaluateRouteAccess({
    user: { uid: 'pending-user-1' },
    userDocExists: true,
    userData: { role: 'user', status: 'pending' },
    currentSegment: '(tabs)',
  });
  assert.equal(homeAccess.allowed, false);
  assert.equal(homeAccess.redirect, '/pending');

  const adminAccess = evaluateRouteAccess({
    user: { uid: 'pending-user-1' },
    userDocExists: true,
    userData: { role: 'user', status: 'pending' },
    currentSegment: 'admin',
  });
  assert.equal(adminAccess.allowed, false);
  assert.equal(adminAccess.redirect, '/pending');
});

test('Security Case 4: A legitimate admin retains required permissions', () => {
  const adminResult = evaluateAdminStatus(true, { role: 'admin', status: 'approved' });
  assert.equal(adminResult.isAdmin, true, 'Approved user with role "admin" must have isAdmin === true');

  const adminRoute = evaluateRouteAccess({
    user: { uid: 'admin-1' },
    userDocExists: true,
    userData: { role: 'admin', status: 'approved' },
    currentSegment: 'admin',
  });
  assert.equal(adminRoute.allowed, true);

  const adminScreen = evaluateRouteAccess({
    user: { uid: 'admin-1' },
    userDocExists: true,
    userData: { role: 'admin', status: 'approved' },
    currentSegment: 'adminscreens',
  });
  assert.equal(adminScreen.allowed, true);

  const tabsRoute = evaluateRouteAccess({
    user: { uid: 'admin-1' },
    userDocExists: true,
    userData: { role: 'admin', status: 'approved' },
    currentSegment: '(tabs)',
  });
  assert.equal(tabsRoute.allowed, true);
});

test('Security Case 5: Authentication loading or Firestore errors never grant elevated privileges', () => {
  const errorResult = evaluateAdminStatus(false, null, new Error('Network timeout'));
  assert.equal(errorResult.isAdmin, false, 'Errors must fail-closed with isAdmin === false');

  const routeAccessOnError = evaluateRouteAccess({
    user: { uid: 'admin-attempt' },
    userDocExists: false,
    userData: null,
    currentSegment: 'admin',
    error: new Error('Permission denied / network offline'),
  });
  assert.equal(routeAccessOnError.allowed, false);
  assert.equal(routeAccessOnError.redirect, '/(tabs)');
});

test('Security Case 6: Admin and approved users bypass email verification gating when emailVerified is false', () => {
  const adminRoute = evaluateRouteAccess({
    user: { uid: 'admin-legacy' },
    userDocExists: true,
    userData: { role: 'admin', status: 'approved' },
    currentSegment: 'admin',
    emailVerified: false,
  });
  assert.equal(adminRoute.allowed, true);

  const approvedUserRoute = evaluateRouteAccess({
    user: { uid: 'parishioner-legacy' },
    userDocExists: true,
    userData: { role: 'user', status: 'approved' },
    currentSegment: '(tabs)',
    emailVerified: false,
  });
  assert.equal(approvedUserRoute.allowed, true);
});

test('Security Case 7: Pending non-admin users route to /verifyemail until emailVerified becomes true', () => {
  const unverifiedPending = evaluateRouteAccess({
    user: { uid: 'new-user-1' },
    userDocExists: true,
    userData: { role: 'user', status: 'pending' },
    currentSegment: 'pending',
    emailVerified: false,
  });
  assert.equal(unverifiedPending.allowed, false);
  assert.equal(unverifiedPending.redirect, '/verifyemail');

  const stayOnVerify = evaluateRouteAccess({
    user: { uid: 'new-user-1' },
    userDocExists: true,
    userData: { role: 'user', status: 'pending' },
    currentSegment: 'verifyemail',
    emailVerified: false,
  });
  assert.equal(stayOnVerify.allowed, true);

  const verifiedPending = evaluateRouteAccess({
    user: { uid: 'new-user-1' },
    userDocExists: true,
    userData: { role: 'user', status: 'pending' },
    currentSegment: 'verifyemail',
    emailVerified: true,
  });
  assert.equal(verifiedPending.allowed, false);
  assert.equal(verifiedPending.redirect, '/pending');
});

test('Security Case 8: Rejected user re-application to pending is allowed while self-escalation to approved is blocked', () => {
  const baseRejected = {
    role: 'user',
    status: 'rejected',
    churchId: 'thuruthy-marth-mariam',
    createdAt: '2026-10-01T00:00:00.000Z',
    emailVerified: false,
  };

  const validReapply = canOwnerUpdateUserDoc(
    'u-1',
    'u-1',
    baseRejected,
    {
      role: 'user',
      status: 'pending',
      churchId: 'thuruthy-marth-mariam',
      createdAt: '2026-10-01T00:00:00.000Z',
      emailVerified: false,
    },
    false
  );
  assert.equal(validReapply, true);

  const selfApproveAttempt = canOwnerUpdateUserDoc(
    'u-1',
    'u-1',
    baseRejected,
    {
      role: 'user',
      status: 'approved',
      churchId: 'thuruthy-marth-mariam',
      createdAt: '2026-10-01T00:00:00.000Z',
    },
    true
  );
  assert.equal(selfApproveAttempt, false);

  const roleEscalationAttempt = canOwnerUpdateUserDoc(
    'u-1',
    'u-1',
    baseRejected,
    {
      role: 'admin',
      status: 'pending',
      churchId: 'thuruthy-marth-mariam',
      createdAt: '2026-10-01T00:00:00.000Z',
    },
    true
  );
  assert.equal(roleEscalationAttempt, false);

  const familyTamperAttempt = canOwnerUpdateUserDoc(
    'u-1',
    'u-1',
    baseRejected,
    {
      role: 'user',
      status: 'pending',
      familyId: 'stolen-family-id',
      churchId: 'thuruthy-marth-mariam',
      createdAt: '2026-10-01T00:00:00.000Z',
    },
    true
  );
  assert.equal(familyTamperAttempt, false);
});
