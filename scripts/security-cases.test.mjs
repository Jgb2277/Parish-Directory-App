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
function evaluateRouteAccess({ user, userDocExists, userData, currentSegment, error = null }) {
  const inLogin = currentSegment === 'login';
  const inRegister = currentSegment === 'register';
  const inForgotPassword = currentSegment === 'forgotpassword';
  const inPending = currentSegment === 'pending';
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
    if (!inLogin && !inRegister && !inForgotPassword) return { allowed: false, redirect: '/login' };
    return { allowed: true };
  }

  const isAdmin = userData.role === 'admin' && userData.status === 'approved';
  const status = userData.status;

  if (status === 'pending') {
    if (!inPending) return { allowed: false, redirect: '/pending' };
    return { allowed: true };
  }

  if (status === 'rejected') {
    if (!inLogin) return { allowed: false, redirect: '/login' };
    return { allowed: true };
  }

  if (status === 'approved') {
    if (isAdminRoute && !isAdmin) {
      return { allowed: false, redirect: '/(tabs)' };
    }
    if (inLogin || inRegister || inPending || inForgotPassword) {
      return { allowed: false, redirect: '/(tabs)' };
    }
    return { allowed: true };
  }

  if (!inLogin && !inRegister && !inForgotPassword) {
    return { allowed: false, redirect: '/login' };
  }
  return { allowed: true };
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
