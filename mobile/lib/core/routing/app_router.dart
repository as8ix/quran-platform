import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import '../database/local_storage.dart';
import '../../features/auth/presentation/login_screen.dart';

class AppRouter {
  final LocalStorage _storage;

  AppRouter(this._storage);

  late final GoRouter router = GoRouter(
    initialLocation: '/login',
    redirect: (BuildContext context, GoRouterState state) {
      final isLoggingIn = state.matchedLocation == '/login';
      final hasToken = _storage.getUserData() != null;

      // Guard checks
      if (!hasToken) {
        return isLoggingIn ? null : '/login';
      }

      if (isLoggingIn) {
        final user = _storage.getUserData();
        final role = user?['role']?.toString().toUpperCase();

        if (role == 'STUDENT') return '/student';
        if (role == 'TEACHER') return '/teacher';
        if (role == 'SUPERVISOR') return '/supervisor';
      }

      return null;
    },
    routes: <RouteBase>[
      GoRoute(
        path: '/login',
        builder: (BuildContext context, GoRouterState state) {
          return const LoginScreen();
        },
      ),
      GoRoute(
        path: '/student',
        builder: (BuildContext context, GoRouterState state) {
          return const Scaffold(body: Center(child: Text('لوحة الطالب')));
        },
      ),
      GoRoute(
        path: '/teacher',
        builder: (BuildContext context, GoRouterState state) {
          return const Scaffold(body: Center(child: Text('لوحة المعلم')));
        },
      ),
      GoRoute(
        path: '/supervisor',
        builder: (BuildContext context, GoRouterState state) {
          return const Scaffold(body: Center(child: Text('لوحة المشرف')));
        },
      ),
    ],
  );
}
